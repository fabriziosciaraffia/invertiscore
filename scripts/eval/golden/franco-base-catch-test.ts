// ─────────────────────────────────────────────────────────────────────────────
// TIER FRANCO-BASE (base de la conversación, parte 1, 03-dic-2026; FASE 0 aprobada por Fabrizio). La capa gratis: el código lleva la
// conversación (estado, clasificar, decidir y las plantillas) y estos guiones lo fijan turno a turno, sin red y sin modelo.
//   §1 El universo sintético está donde dice (distancias a las estaciones, comunas del mapa).
//   §2 Los guiones (scripts/eval/franco-conversa/guiones/*.json): las seis conversaciones de la FASE 0, los casos 1, 3, 4, 5, 7, 10
//      (sin pie), 14 y 20, «con contrato le alcanza justo» (KJ) y todo en una frase (KU). Y los diez de la pasada del 03-dic (P*):
//      el punto muerto real, el barrio conocido y el desconocido, la comuna de al lado y el último recurso, la duda en medio de la
//      propuesta, complementar renta (preguntado y dicho de una), sin pie con «Otro monto», las boletas en una frase larga y el monto suelto sin pregunta abierta.
//      Y los tres detalles del 03-dic (P9–P11b, más un turno en P1): tras una duda se retoma la ÚLTIMA pregunta en corto, sin repetir
//      el mensaje anterior; sin nada en la zona, la alternativa es la más cercana donde sí hay (cualquier línea o comuna a 7 km o menos,
//      la misma línea pesa 0,7), con la distancia dicha simple; el conteo dice los dormitorios y «se pagan solos» si se pidieron.
//      Y R12a/R12b (ronda 12, 06-dic): «¿por qué el 2?» tras cambiar de zona vuelve a los 3 de antes; sin zona, pregunta cuál, sin «undefined». Y R13a/R13b: «¿Seguimos con el 1?» dos veces y después solo los botones; volver al mapa dicho dos veces, con otras palabras.
//   §1b Los dormitorios para afinar: con tope, los tipos que le alcanzan; sin tope, 1 y 2 si existen, y si no, los que haya.
//      Cada turno: las partes exactas, en orden; lo que no puede salir; las opciones, el campo, las acciones, el estado y el texto.
//   §3 Lo que vale en TODOS los turnos: termina con un paso; ninguna decisión sin pregunta ni opciones (o una entrega a la pantalla);
//      la duda nunca cierra el turno; nada en plural con 1; «dónde te alcanzan» trae «Dónde me alcanza»; no pide un dato que ya tiene;
//      no hay «Volvamos» después de mostrar lo pedido; un «no hay», un «fuera» o un barrio siempre trae salida; el modelo solo cuando
//      hay una duda; decidir no toca el estado de entrada.
//   §4 Los cuatro supuestos en un solo lugar (supuestos.ts) y el estimado igual a la regla de master con esos cuatro.
//   §5 Las variantes: estables (misma conversación, mismo texto) y de verdad distintas.
//   §6 La voz de las plantillas: tuteo chileno sin voseo, «rinde» como verbo, «complementar renta», nada «a firme».
//   §7 Cero modelo: nada de la base importa el SDK, la ruta del chat ni hace pedidos a la red.
//   §8 La pantalla y la ruta (parte 2): los mensajes y la tarjeta destacada; lo que entiende el modelo vuelve al código como frase que el
//      clasificador lee; lo que llega de la pantalla se valida; el modelo solo con una duda y tras el interruptor; la UF y los segundos
//      del punto muerto salen de config; la voz de lo fijo.
//   §9 La prueba de Fabrizio en el teléfono (04-dic-2026): el ritmo (puntos, tipeo, tope del turno, todo en ritmo.ts), la barra plegada,
//      los montos guiados, los 3 compactos, el teclado, la franja de autollenado, «Ver este depto» siempre como botón y el chat en previews.
// Verificado en rojo por mutación (ver el acta del 03-dic en el reporte). FRANCO_BASE_TRANSCRIPCION=<archivo> escribe las conversaciones.
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Candidato, PlazoMascara } from "../../../src/lib/asesoria/aporte";
import { distanciaM, M_POR_GRADO } from "../../../src/lib/asesoria/tres";
import { METRO_STATIONS } from "../../../src/lib/metro-stations";
import { creditoPorRentaRegla, topesDeCompra, piePctDe, CAMINO_DE_HOY } from "../../../src/lib/tope/regla";
import { B as TurnoB, sugerenciasDelTurno, decidir, dividendoDe, clavePropuesta, claveDePregunta, OPCION_DE_DEPTO, type Ctx, type Decision } from "../../../src/lib/franco-conversa/base/decidir";
import { estadoInicial, OPC_SEGUIR_GUION, tiene, valorDe, type EstadoConversacion, type Evento } from "../../../src/lib/franco-conversa/base/estado";
import { miles, pct, PLANTILLAS, GUION_TEXTO, REENCAUCE_TEXTO, lineaSupuestos, resumenDeConversacion, textoDe, terminaConPaso, variante, type IdPlantilla } from "../../../src/lib/franco-conversa/base/plantillas";
import { SUPUESTOS, SUPUESTO_TEXTO } from "../../../src/lib/franco-conversa/base/supuestos";
import { palabraProhibida, RIOPLATENSES, VOSEO as VOSEO_DOCTRINA } from "../../../src/lib/franco-conversa/base/voz";
import { calcularTope } from "../../../src/lib/franco-conversa/base/tope";
import { CAPACIDADES, claveSugerencia, esSugerencia, SUGERENCIAS, SUGERENCIAS_ABIERTO, SUGERENCIAS_PLEGADO, sugerenciasDe, type EstadoSugerencias } from "../../../src/lib/franco-conversa/base/sugerencias";
import { alternativa, buscarLugar, cercanas, dondeQueda, dormitoriosParaAfinar, enLugar, etiquetaZona, medirZona, nDe, nombreDistinto, RADIO_ESTACION_M } from "../../../src/lib/franco-conversa/base/zona";
import { capRate, RINDE_MAX_TRES_POR_DEFECTO } from "../../../src/lib/asesoria/tres";
import { metroCercano } from "../../../src/lib/explorar/lugar";
import { cajaDeZona } from "../../../src/app/explorar/mapa-explorar";
import { CRITERIO_MD } from "../../../src/lib/franco-conversa/criterio-md";
import { plazoDeEdad } from "../../../src/lib/asesoria/capacidad";
import { PLUSVALIA_PROYECCION_ANUAL } from "../../../src/lib/plusvalia-proyeccion";
import { armarRespuesta, estadoValido, eventoValido, frasesDe, mensajesDe, MAX_FRASES, MAX_TEXTO_EVENTO, type MensajeFranco } from "../../../src/lib/franco-conversa/base/conversar";
import { controlesDuda, CREDITOS, DUDA_ERROR, ESQUEMA_DUDA, DUDA_SIN_RESPUESTA, DUDA_TOPE, fraseDeEntendido, LARGO, recorteDuda, REGLAS_DUDA, variableDuda, type Entendido } from "../../../src/lib/franco-conversa/base/prompt-duda";
import { clasificar, leerRangoPrecio, TRES_RINDE } from "../../../src/lib/franco-conversa/base/clasificar";
import { clasificacionDeFicha } from "../../../src/lib/franco-conversa/base/lectura";
import { matrizGuion } from "./franco-base-matriz";
import { compararCharla } from "./franco-base-comparar";
import { validarFicha, type Ficha } from "../../../src/lib/franco-conversa/base/ficha";
import { ESQUEMA_FICHA, MODELO_LECTOR, REGLAS_LECTOR, paramsLector } from "../../../src/lib/franco-conversa/base/prompt-lector";
import { lineaMostrar, validarComando, type Comando } from "../../../src/lib/franco-conversa/base/comandos";
import { PUNTO_MUERTO_S_POR_DEFECTO, puntoMuertoS } from "../../../src/lib/franco-conversa/base/supuestos";
import { VOSEO as VOSEO_CHAT } from "../../../src/lib/franco-conversa/prompt";
import { EVENTOS_CON_PUNTOS, RITMO, planTurno, vistaEn, cabeEnBarra, lineasDe, duracionMensaje, type PiezaTurno } from "../../../src/lib/franco-conversa/base/ritmo";
import { accesoDeEntorno } from "../../../src/lib/asesoria/acceso";
import { reintentaConversar, REINTENTOS_503, sinPreguntaPendiente, sinTecladoSinToque, type MensajeHilo } from "../../../src/app/explorar/asesoria/conversacion";
import { filaDeConversacion, PENDIENTES_CONVERSACION, perfilDeConversacion, validarPerfilConversacion } from "../../../src/lib/franco-conversa/base/perfil-guardado";
import { anotarAbrio, anotarFirmo, borrarAbrio, borrarFirmo, CLAVE_ABRIO, CLAVE_CONVERSACION, CLAVE_FIRMO, leerAbrio, leerFirmo } from "../../../src/app/explorar/asesoria/abrio";
import { INVERTIR_CON_FRANCO, NOTA_INVERTIR, VER_ESTE_DEPTO, YA_EN_MIS_DEPTOS, notaVer, sinPuertasRepetidas } from "../../../src/lib/franco-conversa/base/puertas";
import { HOJA_FIRMA_COPY, validarFirmaChat } from "../../../src/lib/invierte-v2/firma-chat";
import { VERSION_ORDEN } from "../../../src/lib/invierte-v2/orden";
import { INVIERTE_COPY } from "../../../src/lib/invierte/invierte";
import { errorDeRegistro, MOTIVOS_REGISTRO, pendienteDeHoja, perfilDelPedido, REGISTRO_COPY } from "../../../src/lib/explorar/abierto";
import { filtrosPerfilDelChat } from "../../../src/lib/asesoria/vista-perfil";
import type { PinMapa } from "../../../src/lib/explorar/portal";

const RAIZ = join(__dirname, "../../..");
const leer = (p: string) => readFileSync(join(RAIZ, p), "utf8");
const DIR_GUIONES = join(RAIZ, "scripts/eval/franco-conversa/guiones");
const DIR_BASE = "src/lib/franco-conversa/base";

export const UF = 39_700;
export const TASA = 4.1;

// ── El universo sintético ────────────────────────────────────────────────────
const est = (n: string) => METRO_STATIONS.find((s) => s.name === n)!;
function depto(id: string, comuna: string, lat: number, lng: number, dorm: number, precioUF: number, cap: number, flujoPos: boolean, score: number): Candidato {
  const m2 = dorm === 0 ? 30 : dorm === 1 ? 40 : dorm === 2 ? 58 : 78;
  const flujo: Record<PlazoMascara, number | null> = { 30: flujoPos ? 25_000 : -160_000, 25: flujoPos ? 5_000 : -190_000, 20: -230_000, 15: -320_000 };
  return { id, comuna, lat, lng, dormitorios: dorm, precioUF, m2, n: 12, score, arriendo: Math.round((cap * precioUF * UF) / 12), flujo, comprar: { 30: true, 25: true, 20: true, 15: true } };
}
export function universo(): Candidato[] {
  const out: Candidato[] = [];
  // Manquehue (Las Condes): 36 que convienen, 14 de 2 dormitorios, todos sobre UF 3.300 (sobre el tope de C1).
  const mq = est("Manquehue");
  for (let i = 0; i < 36; i++) {
    const dorm = i < 14 ? 2 : 1;
    out.push(depto(`mq-${String(i + 1).padStart(2, "0")}`, "Las Condes", mq.lat - 0.0012 + (Math.floor(i / 6) * 0.0024) / 5, mq.lng - 0.0012 + ((i % 6) * 0.0024) / 5, dorm, (dorm === 2 ? 4200 : 3300) + i * 20, 0.046 + (i % 5) * 0.001, false, 60 + (i % 10)));
  }
  // Los Leones (Providencia): 10 de 2 dormitorios, 4 bajo el tope (UF 2.500 a 3.100) y que rinden más que Manquehue.
  const ll = est("Los Leones");
  const cLL = { lat: ll.lat - 0.0015, lng: ll.lng - 0.004 };
  const preciosLL = [2500, 2700, 2900, 3100, 3400, 3500, 3600, 3700, 3800, 3900];
  preciosLL.forEach((p, i) => out.push(depto(`ll-${String(i + 1).padStart(2, "0")}`, "Providencia", cLL.lat - 0.0008 + (Math.floor(i / 4) * 0.0016) / 2, cLL.lng - 0.0008 + ((i % 4) * 0.0016) / 3, 2, p, 0.054 + (i % 3) * 0.001, i < 2, 65 + i)));
  // Ñuñoa, al poniente de Irarrázaval: 15 de 1, 2 y 3 dormitorios entre UF 1.900 y 3.000; los que rinden 6 % o más se pagan solos.
  const ir = est("Irarrázaval");
  for (let i = 0; i < 15; i++) {
    const dorm = [1, 2, 3][i % 3];
    const cap = 0.055 + (i % 5) * 0.002;
    out.push(depto(`nu-${String(i + 1).padStart(2, "0")}`, "Ñuñoa", ir.lat - 0.003 + (Math.floor(i / 5) * 0.006) / 2, ir.lng - 0.0005 - (i % 5) * 0.0008, dorm, 1900 + dorm * 200 + i * 30, cap, cap >= 0.06, 62 + i));
  }
  return out;
}

/** Los nuevos con pie en cuotas del tier: 5 en Ñuñoa (cerca de Irarrázaval), ninguno en Providencia. */
export const nuevos = () => [0, 1, 2, 3, 4].map((i) => ({ lat: est("Irarrázaval").lat + 0.001 * i, lng: est("Irarrázaval").lng - 0.001, comuna: "Ñuñoa" }));

// ── Correr un guion ──────────────────────────────────────────────────────────
interface Espera {
  partes?: string[]; no?: string[]; acciones?: string[]; opciones?: string[]; campo?: string | null; nada?: boolean; modelo?: boolean;
  estado?: Record<string, unknown>; texto?: string[];
  /** Con `texto_alguno`, basta con que esté uno de los textos (las variantes). */
  texto_alguno?: boolean;
  /** Lo que el mensaje NO dice (lo supuesto va en la tarjeta, no en el mensaje). */
  no_texto?: string[];
  /** La línea chica de la tarjeta: lo que supuso, en ese orden. */
  supuestos?: string[];
}
interface Turno { hace: Record<string, unknown>; previo?: boolean; espera?: Espera; /** La persona pidió de nuevo lo ya propuesto («muéstrame el mapa otra vez»): puede volver. */ pidePropuesta?: boolean }
export interface Guion { id: string; titulo: string; turnos: Turno[]; /** El mapa sin nuevos con pie en cuotas (como hoy). */ sinNuevos?: boolean; /** Los análisis que le quedan (la pantalla los manda con cuenta). */ creditos?: number; /** Copias de los de Ñuñoa, para una zona con más de 200 (acotar con los dormitorios). */ clones?: number; /** El tope de rinde de los 3 (con uno muy bajo, Franco no tiene a quién recomendar). */ rindeMaxTres?: number }
/** Copias de los de Ñuñoa casi en el mismo punto, para que la zona pase de 200 (§20 y los guiones con `clones`). */
export function clonesDe(U: readonly Candidato[], n: number): Candidato[] {
  const nu = U.filter((c) => c.id.startsWith("nu-"));
  return Array.from({ length: n }, (_, i) => ({ ...nu[i % nu.length], id: `zz-${i}`, lat: nu[i % nu.length].lat + ((i % 7) - 3) * 0.00002, lng: nu[i % nu.length].lng + ((i % 5) - 2) * 0.00002 }));
}
/** El contexto de un guion: el del tier con lo que el guion pide (sin nuevos, créditos, copias, tope de rinde). */
export const ctxDeGuion = (g: Guion, ctx: Ctx): Ctx => ({
  ...ctx,
  ...(g.sinNuevos ? { nuevos: [] } : {}),
  ...(g.creditos != null ? { creditos: g.creditos } : {}),
  ...(g.clones ? { universo: [...ctx.universo, ...clonesDe(ctx.universo, g.clones)] } : {}),
  ...(g.rindeMaxTres != null ? { rindeMaxTres: g.rindeMaxTres } : {}),
});
export const guiones = (): Guion[] => readdirSync(DIR_GUIONES).filter((f) => f.endsWith(".json")).sort().map((f) => JSON.parse(readFileSync(join(DIR_GUIONES, f), "utf8")) as Guion);

/** «$tres:2» → el id del 2 de sus 3 (los ids los elige el código, el guion no los sabe). */
const conTres = (x: string, e: EstadoConversacion): string => x.replace(/\$tres:(\d)/g, (_, n: string) => e.mirando.tres[Number(n) - 1] ?? `(sin el ${n})`);
function evento(h: Record<string, unknown>, e: EstadoConversacion = estadoInicial()): Evento {
  if (h.empezar) return { tipo: "empezar" };
  if (typeof h.dice === "string") return { tipo: "dice", texto: h.dice };
  if (typeof h.toca === "string") return { tipo: "toca", id: h.toca };
  if (h.mapa) return { tipo: "mapa", ...(h.mapa as object) };
  if (typeof h.abre === "string") return { tipo: "abre", id: h.abre };
  if (typeof h.abrio === "string") return { tipo: "abrio", id: conTres(h.abrio, e) };
  if (typeof h.quieto === "number") return { tipo: "quieto", s: h.quieto };
  if (h.avanzar) return { tipo: "avanzar", depto: h.avanzar as { id: string; nuevo: boolean } };
  if (h.firma) { const f = (typeof h.firma === "object" ? h.firma : {}) as { id?: string; sumado?: Extract<Evento, { tipo: "firma" }>["sumado"] }; return { tipo: "firma", ...(f.id ? { id: conTres(f.id, e) } : {}), ...(f.sumado ? { sumado: f.sumado } : {}) }; }
  if (h.cuenta) return { tipo: "cuenta" };
  throw new Error(`evento desconocido: ${JSON.stringify(h)}`);
}
const ruta = (o: unknown, p: string): unknown => p.split(".").reduce<unknown>((x, k) => (x == null ? undefined : (x as Record<string, unknown>)[k]), o);
const ids = (d: Decision) => d.partes.map((x) => x.p);
export const textoDecision = (d: Decision, turno: number) => d.partes.map((x) => textoDe(x, turno)).join(" ");

export interface PasoCorrido { hace: Record<string, unknown>; antes: EstadoConversacion; despues: EstadoConversacion; decision: Decision; texto: string }
const FICHA_VACIA: Ficha = { intencion: "otra", datos: [], tipo_renta: null, compra: null, corrige: [], lugar: null, dormitorios: null, depto: null, eco: false, al_contado: false, pregunta: null };
export function correr(g: Guion, ctx: Ctx): PasoCorrido[] {
  let e = estadoInicial();
  const out: PasoCorrido[] = [];
  for (const t of g.turnos) {
    // `ficha` (06-dic-2026): lo que el lector del modelo vio en esa frase, para los guiones de lo que en producción entra por la ficha.
    const fichaT = t.hace.ficha ? { ...FICHA_VACIA, ...(t.hace.ficha as Partial<Ficha>) } : null;
    const r = decidir(e, evento(t.hace, e), fichaT ? { ...ctx, ficha: fichaT } : ctx);
    out.push({ hace: t.hace, antes: e, despues: r.estado, decision: r.decision, texto: textoDecision(r.decision, r.estado.turno) });
    e = r.estado;
  }
  return out;
}

/** Los cierres que entregan a la pantalla (los 3, el mapa, la hoja, el depto): no necesitan pregunta. Lista cerrada a propósito. */
// ⚠ ACTA 06-dic-2026 (decisión de Fabrizio): «Solo quiero mirar» (o un no a dar el dato) deja el mapa y Franco no vuelve a preguntar:
// `mapa_libre` y `puerta_datos` entregan el mapa; «¿Cuánto me alcanza?» va como sugerencia.
// ⚠ ACTA 06-dic-2026 (punto 1): sin a quién recomendar, «¿Cuál me recomiendas?» no se ofrece; `toca_punto` y `sin_recomendado` terminan
// en «Toca cualquier punto del mapa…», que entrega el mapa igual que `donde_mapa`.
const ENTREGAS = new Set(["toca_punto", "sin_recomendado", "tres", "tres_sin_tope", "explica_tres", "donde_mapa", "hoja_cuenta", "avanzar_usado", "listo_mis_deptos", "nuevos_mostrados", "unidades", "puerta_propuesta", "seguir_mirando", "despedida", "ninguno_tres", "mapa_libre", "puerta_datos"]);
/** «1» con el verbo en plural (punto 6): «te alcanzan 1», «hay 1 que convienen», «quedan 1», «convienen 1». */
export const PLURAL_CON_UNO = /\b(te alcanzan|convienen|quedan|rinden) 1\b|\b1 que (convienen|te alcanzan|rinden)\b/i;

/** Lo más largo que va después de la respuesta a una duda: una pregunta corta (la del guion de complementar renta mide 88). */
const TRAS_DUDA_MAX = 100;

/** EL NÚMERO DEL MENSAJE ES EL DEL MAPA (05-dic-2026): en el turno que mueve el mapa, la cifra que dice el conteo de la zona es la del
 *  comando (la pastilla y los puntos). Devuelve la cifra dicha que no calza, o null. */
const CONTEOS_ZONA = new Set(["mostrar_zona", "mostrar_zona_precio", "mostrar_alcanzan", "mostrar_filtrado", "mostrar_alcanzan_alt"]);
export function conteoQueNoCalza(d: Decision, turno: number): string | null {
  const m = d.acciones.find((a): a is Extract<typeof a, { tipo: "mostrar" }> => a.tipo === "mostrar");
  if (!m) return null;
  for (const x of d.partes) {
    if (!CONTEOS_ZONA.has(x.p)) continue;
    const t = textoDe(x, turno);
    // ⚠ ACTA (tanda 6, 10-dic-2026, el perfil es un lente): con los que no le alcanzan en gris, «convienen N» dice los de la zona (los del
    // mapa, en color y en gris: `convienen` del comando) y «te alcanzan M» los de color (`n`).
    for (const k of Array.from(t.matchAll(/\b(te alcanzan?|convienen?|hay) (\d[\d.]*)/g))) {
      const v = Number(k[2].replace(/\./g, ""));
      if (v === m.n || (/^convien/.test(k[1]) && m.grises?.length && v === m.convienen)) continue;
      return `«${t}» con ${m.n} en el mapa`;
    }
  }
  return null;
}

/** Lo que vale en todos los turnos (§3). Devuelve las faltas. */
/** Las plantillas que contestan varias preguntas a la vez (una frase por respuesta): se parten en burbujas, no se acortan. */
const VARIAS_RESPUESTAS = new Set<string>(["depto_datos", "dividendo_tres"]);
export function invariantes(p: PasoCorrido): string[] {
  const f: string[] = [];
  const d = p.decision, ps = ids(d);
  const noCalza = conteoQueNoCalza(d, p.despues.turno);
  if (noCalza) f.push(`el conteo no es el del mapa: ${noCalza}`);
  // ⚠ ACTA (10-dic-2026, tanda 3): las sugerencias también son un paso acá, como ya lo eran en la regla de abajo (acta del 06-dic): sin
  // ellas, la respuesta que va sola (vara estricta) no tenía cómo cerrar el turno.
  if (!d.nada && !(terminaConPaso(d.partes[d.partes.length - 1]) || d.opciones.length > 0 || d.campo != null || (d.sugerencias?.length ?? 0) > 0)) f.push(`termina sin paso: ${ps.join(" + ")}`);
  if (d.nada && d.partes.length) f.push("«nada» con partes");
  const PIDE: Record<string, string> = { pedir_renta: "renta", pedir_pie: "pie", pedir_edad: "edad", pedir_deudas: "deudas", pedir_deudas_monto: "deudas", pedir_tipo_renta: "tipoRenta" };
  for (const x of ps) {
    const k = PIDE[x];
    if (k && p.despues.perfil[k as keyof EstadoConversacion["perfil"]] != null) f.push(`pide ${k} que ya tiene`);
  }
  for (const x of d.partes) if (x.p === "guion" && p.despues.perfil[x.d?.clave as keyof EstadoConversacion["perfil"]] != null) f.push(`el guion pide ${x.d?.clave} que ya tiene`);
  if (ps.includes("reencauce") && d.acciones.some((a) => a.tipo === "mostrar")) f.push("«Volvamos» después de mostrar lo pedido");
  if (ps.some((x) => /^(fuera_|no_alcanza(?!_estimado)|zona_vacia|no_conozco|barrio$)/.test(x)) && d.opciones.length === 0) f.push("un «no» sin salida");
  // NINGUNA DECISIÓN SIN PREGUNTA NI OPCIONES (pasada del 03-dic-2026, punto 1): fuera de «nada», el turno termina en opciones, en un campo,
  // en una pregunta o en una entrega a la pantalla (los 3, el mapa, la hoja, el depto). No se apoya en la marca `paso` de las plantillas.
  // ⚠ ACTA 06-dic-2026 (encargo de Fabrizio, sugerencias de preguntas): la frase de lo que Franco puede hacer (`capacidades`, una vez) va
  // después del paso y no lo reemplaza: el paso se mira sin ella. Y las sugerencias son un paso: líneas que se tocan, como opciones.
  const sinCap = ps.filter((x) => x !== "capacidades");
  const ultimo = sinCap[sinCap.length - 1];
  const textoPaso = p.texto.replace(CAPACIDADES, "").trim();
  if (!d.nada && !(d.opciones.length > 0 || d.campo != null || textoPaso.endsWith("?") || ENTREGAS.has(ultimo) || (d.sugerencias?.length ?? 0) > 0)) f.push(`decisión sin pregunta ni opciones: ${ps.join(" + ")} «${p.texto}»`);
  // La duda puede cerrar el turno solo si quedan los botones de una propuesta que ya se hizo (Familia 1: no se repite, quedan sus botones).
  const kPa = p.despues.preguntaAbierta ? claveDePregunta(p.despues.preguntaAbierta, p.despues) : null;
  const yaPropuesta = d.opciones.length > 0 && !!kPa && !!p.antes.ofrecido?.[kPa];
  // ⚠ ACTA (10-dic-2026, decisión 1 de Fabrizio del 09-dic: LA RESPUESTA VA SOLA; reemplaza la retoma tras la duda del 03-dic): a mitad del
  // guion, la respuesta del modelo va sola y el paso es el botón «Seguir con las preguntas», con la pregunta abierta detrás.
  const conSeguir = d.opciones.length === 1 && d.opciones[0].id === OPC_SEGUIR_GUION.id && p.despues.preguntaAbierta?.tipo === "dato";
  // ⚠ ACTA (10-dic-2026, tanda 3, puntos A2 y A3 de Fabrizio): fuera del guion la duda va sola, también con un depto pendiente; el paso son
  // las sugerencias (líneas que se tocan). Antes cerraba con «¿Seguimos con el 1?» o con «Toca cualquier punto del mapa…».
  const conSugerencias = (d.sugerencias?.length ?? 0) > 0 && p.despues.modo !== "guion";
  if (ultimo === "duda" && !yaPropuesta && !conSeguir && !conSugerencias) f.push("la duda cierra el turno (falta el paso del estado)");
  if (ultimo === "duda" && ps.some((x) => ["guion", "guion_corto", "reencauce", "retoma_guion"].includes(x))) f.push("tras la duda vuelve la pregunta del guion en el mismo turno");
  // Tras una duda, solo las opciones o una pregunta corta (detalle 1 del 03-dic-2026): nunca un mensaje anterior entero de nuevo.
  if (ps[0] === "duda" && !ps.includes("reencauce")) {
    const despues = d.partes.slice(1).map((x) => textoDe(x, p.despues.turno)).join(" ").trim();
    if (despues.length > TRAS_DUDA_MAX) f.push(`tras la duda, ${despues.length} caracteres (máximo ${TRAS_DUDA_MAX}): «${despues}»`);
  }
  // UNA IDEA POR MENSAJE (05-dic-2026, segunda pasada de Fabrizio, ajuste 6): ninguna plantilla pasa de dos frases (las que contestan varias
  // preguntas a la vez se parten en burbujas) y ninguna burbuja tampoco, tampoco la respuesta del modelo (aquí, una de tres frases).
  for (const x of d.partes) if (x.p !== "duda" && !VARIAS_RESPUESTAS.has(x.p) && frasesDe(textoDe(x, p.despues.turno)).length > MAX_FRASES) f.push(`§19 · ${x.p} con más de dos frases: «${textoDe(x, p.despues.turno)}»`);
  for (const m of mensajesDe(d.partes, p.despues.turno, () => "Una cosa. Otra cosa. Y una tercera.")) if (m.tipo === "texto" && frasesDe(m.texto).length > MAX_FRASES) f.push(`§19 · una burbuja con más de dos frases: «${m.texto}»`);
  if (PLURAL_CON_UNO.test(p.texto)) f.push(`plural con 1: «${p.texto}»`);
  // Una coma doble o una coma antes del punto (clientes simulados, 04-dic-2026: «entre los que se pagan solos,, yo miraría…»).
  if (/,\s*,|,\s*[.?]/.test(p.texto)) f.push(`puntuación doble: «${p.texto}»`);
  // La opción calza con la pregunta (punto 6): «¿Te muestro dónde te alcanzan…?» se contesta con «Dónde me alcanza».
  if (/dónde te alcanzan/i.test(p.texto) && !d.opciones.some((o) => o.texto === "Dónde me alcanza")) f.push("pregunta «dónde te alcanzan» sin la opción «Dónde me alcanza»");
  if (d.modelo !== ps.includes("duda")) f.push("el modelo sin una duda (o una duda sin el modelo)");
  if (ps.filter((x) => x.startsWith("acuse_")).length > 1) f.push("más de un acuse en el turno");
  if (ps.filter((x) => x.startsWith("proponer_")).length > 1) f.push("dos propuestas en el turno");
  if (JSON.stringify(p.antes) === JSON.stringify(p.despues) && !d.nada) f.push("decidió sin avanzar el turno");
  // Nada se dice dos veces en un turno, ni el mapa se mueve dos veces (el lugar y el tope en la misma frase, 03-dic-2026).
  const dichos = d.partes.map((x) => textoDe(x, p.despues.turno)).filter(Boolean);
  if (new Set(dichos).size !== dichos.length) f.push(`dice lo mismo dos veces: ${ps.join(" + ")}`);
  if (d.acciones.filter((a) => a.tipo === "mostrar").length > 1) f.push("mueve el mapa dos veces en el turno");
  return f;
}

function chequearEspera(g: Guion, i: number, p: PasoCorrido, es: Espera, F: (m: string) => void) {
  const pre = `${g.id} t${i + 1}`;
  const d = p.decision, ps = ids(d);
  if (es.nada != null && d.nada !== es.nada) F(`${pre} · nada ${d.nada}, se esperaba ${es.nada} (${ps.join(" + ")})`);
  if (es.partes && ps.join(" + ") !== es.partes.join(" + ")) F(`${pre} · partes [${ps.join(" + ")}], se esperaba [${es.partes.join(" + ")}]`);
  for (const x of es.no ?? []) if (ps.includes(x as IdPlantilla) || d.acciones.some((a) => a.tipo === x)) F(`${pre} · salió «${x}», que no debía`);
  if (es.acciones && d.acciones.map((a) => a.tipo).join(",") !== es.acciones.join(",")) F(`${pre} · acciones [${d.acciones.map((a) => a.tipo).join(",")}], se esperaba [${es.acciones.join(",")}]`);
  if (es.opciones) {
    const tres = p.despues.mirando.tres;
    const esperadas = es.opciones.map((o) => (o === "ver:$tres" ? `ver:` : conTres(o, p.despues)));
    const reales = d.opciones.map((o) => o.id);
    const ok = reales.length === esperadas.length && esperadas.every((o, k) => (o === "ver:" ? reales[k].startsWith("ver:") && tres.includes(reales[k].slice(4)) : reales[k] === o));
    if (!ok) F(`${pre} · opciones [${reales.join(", ")}], se esperaba [${es.opciones.join(", ")}]`);
  }
  if (es.campo !== undefined && d.campo !== es.campo) F(`${pre} · campo ${d.campo}, se esperaba ${es.campo}`);
  if (es.modelo != null && d.modelo !== es.modelo) F(`${pre} · modelo ${d.modelo}, se esperaba ${es.modelo}`);
  for (const [k, v] of Object.entries(es.estado ?? {})) {
    const real = ruta(p.despues, k);
    if (v === null ? real != null : JSON.stringify(real) !== JSON.stringify(v)) F(`${pre} · estado ${k} = ${JSON.stringify(real)}, se esperaba ${JSON.stringify(v)}`);
  }
  if (es.texto_alguno) { if (!(es.texto ?? []).some((t) => p.texto.includes(t))) F(`${pre} · el texto no dice ninguno de [${(es.texto ?? []).join(" | ")}]: «${p.texto}»`); }
  else for (const t of es.texto ?? []) if (!p.texto.includes(t)) F(`${pre} · el texto no dice «${t}»: «${p.texto}»`);
  for (const t of es.no_texto ?? []) if (p.texto.includes(t)) F(`${pre} · el mensaje dice «${t}», que va en la tarjeta: «${p.texto}»`);
  if (es.supuestos) {
    const tarjeta = d.acciones.find((a) => a.tipo === "tarjeta_tope") as { supuestos: string[] } | undefined;
    if (!tarjeta || tarjeta.supuestos.join(" · ") !== es.supuestos.join(" · ")) F(`${pre} · la tarjeta lleva [${tarjeta?.supuestos.join(" · ") ?? "sin tarjeta"}], se esperaba [${es.supuestos.join(" · ")}]`);
    else if (lineaSupuestos(tarjeta.supuestos) !== `Supuse ${es.supuestos.length > 1 ? `${es.supuestos.slice(0, -1).join(", ")} y ${es.supuestos[es.supuestos.length - 1]}` : es.supuestos[0]}.`) F(`${pre} · la línea chica de la tarjeta no es «Supuse …»: «${lineaSupuestos(tarjeta.supuestos)}»`);
  }
}

// ── La voz ───────────────────────────────────────────────────────────────────
const VOSEO = /\b(ten[ée]s|quer[ée]s|pod[ée]s|sab[é]s|sos|deb[é]s|ven[ií]s|ped[ií]s|mir[áa]te|mir[á]|dec[ií]me|dec[ií]|cont[áa]me|fij[áa]te|and[á]|ven[í]|hac[é]|ten[é]|busc[á]|eleg[í]|toc[á]|escrib[í]|cre[á]|mov[é]|llev[á]|avis[á]|registr[á]|abr[í]|segu[í]|pregunt[á]|dej[á]|esper[á])\b/i;
const VOSEO_AGUDO = /\b[a-záéíóúñ]+(ás|és|ís)\b/gi;
const AGUDAS_OK = new Set(["más", "después", "además", "atrás", "país", "interés", "inglés", "jamás", "detrás", "través", "estás", "quizás"]);
function muestraDatos(): Record<string, unknown> {
  return { uf: 3160, n: 14, donde: "cerca de Manquehue", vecina: "cerca de Los Leones", etiqueta: "de 2 dormitorios cerca de Manquehue", supuestos: ["a 30 años", "sin deudas", "con contrato", "con 80 % de financiamiento"], tipo: "con contrato", monto: "$2.500.000", dato: "renta", valor: "$2.500.000", primera: true, precio: 3100, rinde: 6.1, que: "estacionamiento", nombre: "Irarrázaval", ref: "el 2", tipologia: "2 dormitorios", m2: 52, razon: "es el que más rinde por arriendo de los 3", arriendo: 520000, flujo: -85000, lead: "De tus 3, el 2 es el más barato.", creditos: 3, razones: ["es el más barato", "se paga solo con su arriendo"], lugar: "Ñuñoa", otra: "en Ñuñoa", a: "$300.000.000", b: "UF 300", clave: "renta" };
}
/** Los datos que leen las plantillas (`d.x`), para dibujar cada rama y no solo la de la muestra. */
const RAMAS_PLANTILLAS = [...new Set([...leer(`${DIR_BASE}/plantillas.ts`).matchAll(/\bd\.(\w+)/g)].map((m) => m[1]))];
export function todosLosTextos(): Array<{ id: string; v: number; texto: string }> {
  const out: Array<{ id: string; v: number; texto: string }> = [];
  for (const [id, pl] of Object.entries(PLANTILLAS)) {
    if (id === "guion" || id === "reencauce") continue;
    pl.variantes.forEach((fn: (d: Record<string, unknown>) => string, v: number) => {
      out.push({ id, v, texto: fn(muestraDatos()) });
      // Y cada rama: un dato prendido o apagado a la vez (06-dic-2026: «Dale, mira tranquilo.» vivía en la rama `yaOfrecido` de
      // `mapa_libre`, que la muestra no prende, y el chequeo de voz nunca la vio).
      for (const k of RAMAS_PLANTILLAS) {
        const base = muestraDatos();
        let t: string;
        try { t = fn({ ...base, [k]: base[k] ? undefined : true }); } catch { continue; }
        if (typeof t === "string" && t) out.push({ id, v, texto: t });
      }
    });
  }
  for (const [k, t] of Object.entries(GUION_TEXTO)) out.push({ id: `guion:${k}`, v: 0, texto: t });
  for (const [k, t] of Object.entries(REENCAUCE_TEXTO)) out.push({ id: `reencauce:${k}`, v: 0, texto: t });
  return out;
}

/** El cuerpo de una función (de su firma a la llave que la cierra), para que un chequeo de cableado no lo satisfaga otra parte del archivo. */
/** La única frase con «gestionar» que dicen las plantillas: el texto de Fabrizio para la oferta de invertir (06-dic-2026). */
const GESTIONO_OK = "Yo gestiono la compra para que cierres en las mejores condiciones.";
function cuerpoDe(fuente: string, firma: string): string {
  const i = fuente.indexOf(firma);
  if (i < 0) return "";
  const j = fuente.indexOf("{", i + firma.length);
  let n = 0;
  for (let k = j; k < fuente.length; k++) { if (fuente[k] === "{") n++; else if (fuente[k] === "}" && --n === 0) return fuente.slice(j, k + 1); }
  return "";
}
const sinComentarios = (t: string) => t.replace(/\/\*[^]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");

/** Los textos de CONVERSA_COPY, leídos del archivo de la pantalla (es "use client": el tier no lo importa). */
function CONVERSA_COPY_TEXTOS(): Record<string, string> {
  const bloque = cuerpoDe(leer("src/app/explorar/asesoria/conversacion.tsx"), "export const CONVERSA_COPY =");
  const out: Record<string, string> = {};
  let i = 0;
  for (const m of bloque.matchAll(/"([^"]{4,})"/g)) out[`CONVERSA_COPY#${i++}`] = m[1];
  return out;
}

export async function runFrancoBase(): Promise<{ hard: number }> {
  console.log("\n─── TIER FRANCO-BASE (la conversación la lleva el código: 87 guiones, invariantes, supuestos, variantes y voz · 0 tokens) ───");
  const fallas: string[] = [];
  const F = (m: string) => fallas.push(m);
  try {
    const U = universo();
    const ctx: Ctx = { universo: U, uf: UF, tasaPct: TASA, puntoMuertoS: 40, nuevos: nuevos() };
    const ctxDe = (g: Guion): Ctx => ctxDeGuion(g, ctx);

    // ── §1 · el universo está donde dice ──
    const a = (id: string) => U.find((c) => c.id === id)!;
    const lejos = (pre: string, est0: string) => U.filter((c) => c.id.startsWith(pre)).every((c) => distanciaM(c, est(est0)) > RADIO_ESTACION_M);
    const cerca = (pre: string, est0: string) => U.filter((c) => c.id.startsWith(pre)).every((c) => distanciaM(c, est(est0)) <= RADIO_ESTACION_M);
    if (!cerca("mq-", "Manquehue") || !lejos("mq-", "Escuela Militar") || !lejos("mq-", "Hernando de Magallanes")) F("§1 · los de Manquehue no están solo cerca de Manquehue");
    if (!cerca("ll-", "Los Leones") || !lejos("ll-", "Tobalaba") || !lejos("ll-", "El Golf") || !lejos("ll-", "Alcántara")) F("§1 · los de Los Leones no están solo cerca de Los Leones (entre Manquehue y Los Leones no puede haber otra vecina con deptos)");
    if (!cerca("nu-", "Irarrázaval") || !lejos("nu-", "Monseñor Eyzaguirre") || !lejos("nu-", "Ñuñoa") || !U.filter((c) => c.id.startsWith("nu-")).every((c) => distanciaM(c, est("Plaza Egaña")) > RADIO_ESTACION_M)) F("§1 · los de Ñuñoa no están solo cerca de Irarrázaval");
    for (const n of ["Las Condes", "Providencia", "Ñuñoa"]) if (buscarLugar(n)?.lugar?.tipo !== "comuna") F(`§1 · «${n}» no es una comuna del mapa`);
    if (buscarLugar("Iquique")?.motivo !== "otra_ciudad") F("§1 · Iquique no sale como otra ciudad");
    if (!a("ll-01") || !a("nu-01")) F("§1 · faltan los deptos que usan los guiones");
    // §1b · los dormitorios que se ofrecen (decisión del 03-dic-2026): con tope, los tipos que le alcanzan; sin tope, 1 y 2 cuando
    // existen, si no, los que haya. Nunca los más numerosos. Sobre la función pura (la de Providencia real: 3 y 4+ eran los más).
    {
      const zz = (por: Record<number, number>, alc: number | null) => ({ porDormitorios: por, leAlcanzan: alc }) as unknown as Parameters<typeof dormitoriosParaAfinar>[0];
      const casos: Array<[Record<number, number>, number | null, number[]]> = [
        [{ 0: 2, 1: 8, 2: 12, 3: 33, 4: 26 }, null, [1, 2]],
        [{ 1: 5, 3: 30, 4: 26 }, null, [1, 3, 4]],
        [{ 3: 30 }, null, []],
        [{ 2: 2, 3: 1 }, 3, [2, 3]],
        [{ 1: 1, 2: 4, 3: 9 }, 14, [1, 2, 3]],
        [{ 2: 4 }, 4, []],
      ];
      for (const [por, alc, esp] of casos) { const r = dormitoriosParaAfinar(zz(por, alc)); if (r.join(",") !== esp.join(",")) F(`§1b · dormitorios con ${JSON.stringify(por)} y tope ${alc != null ? "sí" : "no"}: [${r}], se esperaba [${esp}]`); }
    }

    // ── §2 y §3 · los guiones, con lo que vale en todos los turnos ──
    const gs = guiones();
    // Los pocos con la zona entera (filtro de los que se pagan solos y tope de precio) sin una coma doble (clientes simulados, 04-dic-2026:
    // «entre los que se pagan solos,, yo miraría…»). La rama sin el conteo antes no la pisa ningún guion: se prueba la plantilla.
    for (const k of ["pocos", "pocos_mapa"] as const) for (const v of PLANTILLAS[k].variantes) for (const donde of ["en Ñuñoa que se pagan solos", "en Ñuñoa bajo UF 3.000", "en Ñuñoa que se pagan solos bajo UF 3.000"]) for (const n of [1, 2, 4]) {
      const t = v({ n, donde, dicho: false });
      if (/,\s*,|,\s*[.?]/.test(t)) F(`§2 · ${k} con puntuación doble: «${t}»`);
    }
    // ACTA (tanda 7): 87 con T7a (comparar a secas, «Dos comunas» y «los N» con otra cifra).
    if (gs.length !== 87) F(`§2 · hay ${gs.length} guiones; son 87 (si sumas uno, súmalo acá y en el encabezado)`);
    const esperados = ["C1", "C2", "C3", "C4", "C5", "C5b", "C6", "K01", "K03", "K04", "K05", "K07", "K10", "K10b", "K10c", "K14", "K20", "KJ", "KJb", "P1", "P2", "P2b", "P3", "P3b", "P4", "P5", "P5b", "P6", "P7", "P8", "P9", "P10", "P11", "P11b", "K30", "K31", "K32", "K33", "K34", "K35", "P41", "P42", "P43", "P44", "P45", "P46"];
    const hay = gs.map((g) => g.id).sort();
    for (const id of esperados) if (!hay.includes(id)) F(`§2 · falta el guion ${id}`);
    const transcripcion: string[] = [];
    let turnosChequeados = 0;
    for (const g of gs) {
      // LA MISMA PROPUESTA NO SALE DOS VECES (Familia 1, 04-dic-2026): un conjunto propio por guion, que no lee `ofrecido` del estado.
      const propuestas = new Set<string>();
      let pasos: PasoCorrido[];
      try { pasos = correr(g, ctxDe(g)); } catch (err) { F(`${g.id} · revienta: ${(err as Error).message}`); continue; }
      transcripcion.push(`\n## ${g.id} — ${g.titulo}`);
      pasos.forEach((p, i) => {
        const t = g.turnos[i];
        const hace = Object.entries(p.hace).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join(" ");
        transcripcion.push(`${t.previo ? "(previo) " : ""}PERSONA ${hace}\nFRANCO  [${ids(p.decision).join(" + ") || "—"}] ${p.texto || "(nada)"}${p.decision.opciones.length ? `\n        opciones: ${p.decision.opciones.map((o) => o.texto).join(" · ")}` : ""}${p.decision.campo ? `\n        campo: ${p.decision.campo}` : ""}`);
        for (const m of invariantes(p)) F(`${g.id} t${i + 1} · ${m}`);
        // (pocos_abrir y dos_puertas del mismo turno son UNA propuesta: se cuentan por turno.)
        const delTurno = new Set(p.decision.partes.map((x) => clavePropuesta(x, p.despues.preguntaAbierta, p.despues)).filter((k): k is string => !!k));
        for (const k of Array.from(delTurno)) if (propuestas.has(k) && !t.pidePropuesta) F(`${g.id} t${i + 1} · vuelve a proponer «${k}», que ya se propuso en esta conversación`);
        for (const k of Array.from(delTurno)) propuestas.add(k);
        if (JSON.stringify(p.antes) !== JSON.stringify(i === 0 ? estadoInicial() : pasos[i - 1].despues)) F(`${g.id} t${i + 1} · decidir tocó el estado de entrada`);
        if (t.espera) { chequearEspera(g, i, p, t.espera, F); turnosChequeados++; }
        else if (!t.previo) F(`${g.id} t${i + 1} · turno sin «espera» ni «previo»`);
        // LO PROPIO SE EXPLICA (segunda prueba de Fabrizio, 04-dic-2026, punto 2): en todo turno donde Franco dejó algo propuesto (los 3,
        // un depto, el que abrió), «¿por qué ese?» y «¿por qué esos?» los contesta el código con la razón de la propuesta: nunca el modelo,
        // nunca «dejé tu pregunta anotada para el equipo», y la pregunta abierta y sus opciones quedan como estaban.
        const d0 = p.despues, pa0 = d0.preguntaAbierta;
        const propuso = (pa0?.tipo === "propuesta" && pa0.peldano >= 3) || d0.mirando.tres.length > 0 || !!d0.mirando.deptoAbierto;
        if (propuso) for (const q of ["¿por qué ese?", "¿y por qué esos?", "por qué lo eliges"]) {
          const { decision: r, estado: e1 } = decidir(d0, { tipo: "dice", texto: q }, ctxDe(g));
          const ps = ids(r);
          if (r.modelo || ps.includes("duda") || !ps.some((x) => x.startsWith("explica_"))) F(`${g.id} t${i + 1} · «${q}» sobre lo que Franco acaba de proponer no lo explica el código: [${ps.join(" + ")}]`);
          else if (/anotad|no tengo una respuesta firme/i.test(textoDecision(r, d0.turno + 1))) F(`${g.id} t${i + 1} · «${q}»: Franco no sabe explicar lo que propuso`);
          else {
            // Explicar UN depto es recomendarlo (las dos puertas, 04-dic-2026, lámina 07c): termina en «¿Quieres verlo primero, o lo
            // gestiono yo por ti?» con las dos puertas de ESE depto. Si no, todo queda como estaba.
            const mismo = JSON.stringify(r.opciones) === JSON.stringify(d0.opciones) && JSON.stringify(e1.preguntaAbierta) === JSON.stringify(pa0);
            const pa1 = e1.preguntaAbierta;
            const idP = pa1?.tipo === "propuesta" && pa1.peldano === 4 ? pa1.id : undefined;
            // Si las dos puertas de ese depto ya se habían ofrecido, no se repiten (Familia 1): la explicación cierra y quedan sus botones.
            const yaOfrecidas = !!idP && !!d0.ofrecido?.[`puertas:${idP}`];
            const dosPuertas = !!idP && ps.includes("explica_uno") && ps[ps.length - 1] === (yaOfrecidas ? "explica_uno" : "dos_puertas") && r.opciones.map((o) => o.id).join(",") === `ver:${idP},avanzar:${idP}`;
            if (!mismo && !dosPuertas) F(`${g.id} t${i + 1} · explicar «${q}» cambió la pregunta abierta o sus opciones (y no son las dos puertas del depto explicado)`);
          }
        }
      });
      // El modelo, solo donde hay una duda: una llamada en C2 y una en K20 (las dudas), cero en el resto.
      const llamadas = pasos.filter((p) => p.decision.modelo).length;
      if (llamadas !== (({ C2: 1, K20: 1, P1: 1, P4: 1, P9: 1, P21: 2, P24: 2, R13a: 3 } as Record<string, number>)[g.id] ?? 0)) F(`${g.id} · ${llamadas} llamadas al modelo`);
    }
    if (turnosChequeados < 60) F(`§2 · solo ${turnosChequeados} turnos con espera`);
    // C1 y C6: el tope afinado es el estimado con los mismos supuestos (34 años = 30 años de plazo, sin deudas).
    if (process.env.FRANCO_BASE_TRANSCRIPCION) writeFileSync(process.env.FRANCO_BASE_TRANSCRIPCION, transcripcion.join("\n") + "\n", "utf8");

    // ── §4 · los cuatro supuestos, en un solo lugar ──
    if (SUPUESTOS.plazoAnios !== 30 || SUPUESTOS.deudasCLP !== 0 || SUPUESTOS.tipoRenta !== "contrato" || SUPUESTOS.financiamiento !== 80) F("§4 · los supuestos no son 30 años, sin deudas, con contrato y 80 %");
    if (SUPUESTO_TEXTO.edad !== "a 30 años" || SUPUESTO_TEXTO.deudas !== "sin deudas" || SUPUESTO_TEXTO.tipoRenta !== "con contrato" || SUPUESTO_TEXTO.financiamiento !== "con 80 % de financiamiento") F("§4 · la tarjeta no dice los cuatro supuestos como se acordó");
    const topeTs = leer(`${DIR_BASE}/tope.ts`);
    for (const k of ["plazoAnios", "deudasCLP", "tipoRenta", "financiamiento"]) if (!new RegExp(`SUPUESTOS\\.${k}`).test(topeTs)) F(`§4 · tope.ts no toma ${k} de SUPUESTOS`);
    for (const f of readdirSync(join(RAIZ, DIR_BASE)).filter((x) => x.endsWith(".ts") && x !== "supuestos.ts")) {
      const s = leer(`${DIR_BASE}/${f}`).split("\n").filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join("\n");
      if (/plazoAnios:\s*30\b|(?<![:\w])financiamiento:\s*80\b|(?<!datos: \{ )deudasCLP:\s*0\b|tipoRenta:\s*"contrato"/.test(s)) F(`§4 · ${f} repite un supuesto en vez de leerlo de supuestos.ts`);
    }
    for (const [renta, pie] of [[3_000_000, 756], [2_500_000, 1008], [1_800_000, 600], [5_000_000, 400]] as const) {
      const t = calcularTope({ rentaCLP: renta, pieUF: pie }, { tasaPct: TASA, uf: UF });
      const cr = creditoPorRentaRegla({ rentaCLP: renta, tipoRenta: "contrato", otrasCuotasCLP: 0, plazoAnios: 30, tasaPct: TASA, uf: UF });
      const r = topesDeCompra({ pieUF: pie, creditoUF: cr.creditoUF, camino: CAMINO_DE_HOY, piePct: piePctDe(80) });
      const esperado = Math.floor(r.topeUF / 10) * 10;
      if (!t || t.tipo !== "estimado" || t.uf !== esperado || t.supuestos.join(",") !== "edad,deudas,tipoRenta,financiamiento") F(`§4 · el estimado con renta ${renta} y pie UF ${pie} da ${JSON.stringify(t)}; la regla de master con los cuatro supuestos da UF ${esperado}`);
    }
    if (calcularTope({ rentaCLP: 3_000_000 }, { tasaPct: TASA, uf: UF }) !== null || calcularTope({ pieUF: 700 }, { tasaPct: TASA, uf: UF }) !== null) F("§4 · hay tope sin renta o sin pie");
    const af = calcularTope({ rentaCLP: 3_000_000, pieUF: 756, edad: 34, deudasCLP: 0 }, { tasaPct: TASA, uf: UF });
    if (af?.tipo !== "afinado" || af.supuestos.join(",") !== "tipoRenta,financiamiento") F("§4 · con edad y deudas el tope no es «afinado» con contrato y 80 % todavía supuestos");

    // ── §5 · las variantes ──
    const otra = gs.map((g) => correr(g, ctxDe(g)).map((p) => p.texto).join("|")).join("\n");
    const una = gs.map((g) => correr(g, ctxDe(g)).map((p) => p.texto).join("|")).join("\n");
    if (otra !== una) F("§5 · la misma conversación no dice lo mismo dos veces");
    for (const [id, pl] of Object.entries(PLANTILLAS)) {
      if (pl.variantes.length < 2) continue;
      const vistas = new Set(Array.from({ length: 40 }, (_, t) => variante(id, t + 1, pl.variantes.length)));
      if (vistas.size !== pl.variantes.length) F(`§5 · ${id}: en 40 turnos salen ${vistas.size} de sus ${pl.variantes.length} variantes`);
      const textos = new Set(pl.variantes.map((fn: (d: Record<string, unknown>) => string) => fn(muestraDatos())));
      if (textos.size !== pl.variantes.length) F(`§5 · ${id}: dos variantes dicen lo mismo`);
    }
    for (const id of ["acuse_anotado", "acuse_corrige", "pedir_renta", "pedir_pie", "pedir_edad", "pedir_deudas", "proponer_2", "proponer_3", "proponer_4", "proponer_5"]) if ((PLANTILLAS as Record<string, { variantes: readonly unknown[] }>)[id].variantes.length < 2) F(`§5 · ${id} se repite mucho y tiene una sola variante`);

    // ── §6 · la voz ──
    // Con 1 (punto 6): toda plantilla dibujada con n = 1 va en singular. Y las dos listas de pasos (decidir y plantillas) son la misma.
    for (const [id, pl] of Object.entries(PLANTILLAS)) {
      // «Los 3» y su porqué solo existen desde UMBRAL_TRES (6) que le alcanzan: nunca se dibujan con 1.
      if (id === "guion" || id === "reencauce" || id === "proponer_3" || id === "explica_tres_antes") continue;
      pl.variantes.forEach((fn: (d: Record<string, unknown>) => string, v: number) => { const t = fn({ ...muestraDatos(), n: 1 }); if (PLURAL_CON_UNO.test(t)) F(`§6 · ${id} (variante ${v + 1}) con 1 va en plural: «${t}»`); });
    }
    {
      const lista = leer(`${DIR_BASE}/decidir.ts`).match(/const PASO = new Set<string>\(\[([^\]]*)\]/);
      const enDecidir = new Set([...(lista?.[1] ?? "").matchAll(/"([^"]+)"/g)].map((m) => m[1]));
      const enPlantillas = new Set(Object.entries(PLANTILLAS).filter(([, v]) => v.paso).map(([k]) => k));
      if (!lista || enDecidir.size < 10) F("§6 · no encuentro la lista PASO de decidir.ts");
      else for (const k of new Set([...enDecidir, ...enPlantillas])) if (enDecidir.has(k) !== enPlantillas.has(k)) F(`§6 · «${k}» es paso en ${enDecidir.has(k) ? "decidir.ts" : "plantillas.ts"} y no en ${enDecidir.has(k) ? "plantillas.ts" : "decidir.ts"}`);
    }
    for (const { id, v, texto } of todosLosTextos()) {
      const tag = `§6 · ${id}${v ? ` (variante ${v + 1})` : ""}`;
      if (VOSEO.test(texto)) F(`${tag} tiene voseo: «${texto}»`);
      const prohibida = palabraProhibida(texto);
      if (prohibida) F(`${tag} dice «${prohibida.palabra}» (${prohibida.grupo}, prohibida por la doctrina): «${texto}»`);
      for (const m of texto.match(VOSEO_AGUDO) ?? []) if (!AGUDAS_OK.has(m.toLowerCase())) F(`${tag} tiene una forma aguda sospechosa («${m}»): «${texto}»`);
      if (/a firme/i.test(texto)) F(`${tag} dice «a firme»`);
      if (/\b(el|un|su|del|al|buen|mal)\s+rinde\b/i.test(texto) || /\brinde\s+(de|del|es|anual)\b/i.test(texto)) F(`${tag} usa «rinde» como sustantivo: «${texto}»`);
      if (/\\u[0-9a-f]{4}/i.test(texto)) F(`${tag} trae un escape \\u`);
      // «Dividendo» sí, cuando Franco da el de un depto (Familia 2, decisión de Fabrizio, 04-dic-2026: «Dividendo de un depto: sí, lo dice»).
      // Acta 18-dic-2026 (paso 6, el aporte en el chat): la otra excepción es la pregunta del aporte, con el texto de Fabrizio tal como lo
      // aprobó («Si el arriendo no cubre el dividendo y los gastos, ¿cuánto pondrías al mes como máximo?»). Solo esa pregunta: ninguna otra.
      if (/rentabilidad|cap rate|ltv/i.test(texto) || (/dividendo/i.test(texto) && id !== "depto_datos" && !(id === "guion:aporte" && texto === GUION_TEXTO.aporte))) F(`${tag} usa lenguaje interno: «${texto}»`);
      // «Gestionar» sin explicar no se entendía (04 y 05-dic-2026, Fabrizio): ninguna plantilla lo dice.
      // Acta 06-dic-2026: la excepción es el texto de Fabrizio para la oferta, que lo explica («Yo gestiono la compra para que cierres en
      // las mejores condiciones»); cualquier otro «gestionar» sigue prohibido.
      if (/gestion/i.test(texto.replace(GESTIONO_OK, ""))) F(`${tag} dice «gestionar»: «${texto}»`);
    }
    // Y en el código de las plantillas, no solo en lo que dibuja la muestra (una rama sin dato de muestra no se dibuja).
    if (/gestion/i.test(sinComentarios(leer(`${DIR_BASE}/plantillas.ts`)).replace(GESTIONO_OK, ""))) F("§6 · plantillas.ts dice «gestionar» en algún texto");
    // La lista de la doctrina está completa y el detector la caza (también sin tildes y con mayúscula).
    for (const w of ["dale", "che", "ponele", "barbaro"]) if (!(RIOPLATENSES as readonly string[]).includes(w)) F(`§6 · falta «${w}» en la lista de la doctrina`);
    for (const w of ["vos", "tenes", "queres", "podes"]) if (!(VOSEO_DOCTRINA as readonly string[]).includes(w)) F(`§6 · falta «${w}» en el voseo de la doctrina`);
    for (const [t, debe] of [["Dale, te dejo el mapa.", true], ["Che, mira esto", true], ["¿Tenés pie?", true], ["Vos sabés", true], ["Mirá este depto", true], ["Cachai, po", true], ["Hermano, compra", true], ["Vamos al grano", true],
      // «Sumar renta» no: es «complementar renta» (punto 9 del 04-dic-2026), en las plantillas y en lo que escribe el modelo.
      ["¿Quieres sumar renta con tu pareja?", true], ["Si sumas renta con tu pareja, te prestan más.", true], ["Puedes sumar la renta de tu pareja.", true], ["Sumar rentas sube el tope.", true], ["Complementar renta sube lo que te prestan.", false], ["Suma tu pie al ahorro", false],
      ["Mira este depto", false], ["¿Sabes cuánto tienes?", false], ["Toca uno para verlo", false], ["Avísame cuando quieras", false], ["Bueno, te dejo el mapa", false], ["por ahora", false], ["Dalet", false]] as const) {
      if (!!palabraProhibida(t) !== debe) F(`§6 · el detector de la doctrina ${debe ? "no caza" : "caza de más"} «${t}»`);
    }
    if (!/Complementar renta/.test(GUION_TEXTO.compra) || !/complementa/.test(GUION_TEXTO.renta2)) F("§6 · el guion no dice «complementar renta»");

    // ── §7 · cero modelo, y nada invisible en el código ──
    // Un `\b` escrito desde Python sin escapar queda como un retroceso (U+0008): la regex deja de pedir el borde EN SILENCIO
    // (03-dic-2026: «no tengo pie» se leía como un «no»). Ningún archivo de la base lleva caracteres de control.
    for (const f of readdirSync(join(RAIZ, DIR_BASE)).filter((x) => x.endsWith(".ts"))) if (/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(leer(`${DIR_BASE}/${f}`))) F(`§7 · ${f} trae un carácter de control (¿un \\b que se escribió como retroceso?)`);
    for (const f of readdirSync(join(RAIZ, DIR_BASE)).filter((x) => x.endsWith(".ts"))) {
      const s = leer(`${DIR_BASE}/${f}`);
      if (/@anthropic-ai|from "\.\.\/turno"|from "@\/lib\/franco-conversa\/turno"|\bfetch\(|createClient|supabase/i.test(s)) F(`§7 · ${f} llama al modelo, a la red o a la base`);
    }

    // ── §8 · la pantalla y la ruta (parte 2) ──
    // 8a · los mensajes: la tarjeta del estimado va aparte, dice «Es un estimado.» y los supuestos en su línea chica, no en el texto.
    const c1 = gs.find((g) => g.id === "C1")!;
    const pasosC1 = correr(c1, ctxDe(c1));
    const conTarjeta = pasosC1.find((x) => x.decision.partes.some((y) => y.p === "tarjeta_estimado"));
    if (!conTarjeta) F("§8 · C1 no llega a la tarjeta del estimado");
    else {
      const ms = mensajesDe(conTarjeta.decision.partes, conTarjeta.despues.turno, () => "");
      const t = ms.find((m) => m.tipo === "tarjeta");
      if (!t || t.tipo !== "tarjeta") F("§8 · la tarjeta del estimado no sale como tarjeta destacada");
      else {
        if (!/Es un estimado\.$/.test(t.texto) || /Supuse|30 años|contrato/.test(t.texto)) F(`§8 · el texto de la tarjeta no es solo «… Es un estimado.»: «${t.texto}»`);
        if (t.supuestos !== "Supuse a 30 años, sin deudas, con contrato y con 80 % de financiamiento.") F(`§8 · la línea chica de la tarjeta no dice los cuatro supuestos: «${t.supuestos}»`);
        if (!t.texto.includes(`UF ${t.uf.toLocaleString("es-CL")}`)) F("§8 · la cifra de la tarjeta no está en su texto (la pantalla la destaca desde ahí)");
        const i = ms.indexOf(t);
        if (ms.slice(0, i).some((m) => m.tipo === "texto" && /UF/.test(m.texto) && /alcanza/.test(m.texto))) F("§8 · el tope se dice dos veces: antes y en la tarjeta");
      }
    }
    for (const p of ["tarjeta_guion", "tarjeta_afinado"] as const) {
      const [m] = mensajesDe([{ p, d: { uf: 2830, supuestos: [] } }], 3, () => "");
      if (!m || m.tipo !== "tarjeta" || m.tope !== "afinado" || m.uf !== 2830 || m.supuestos !== "") F(`§8 · «${p}» no sale como la tarjeta destacada del afinado, sin línea de supuestos: ${JSON.stringify(m)}`);
    }
    const c2 = gs.find((g) => g.id === "C2")!;
    const conDuda = correr(c2, ctxDe(c2)).find((x) => x.decision.modelo);
    if (!conDuda) F("§8 · C2 no tiene la duda");
    else {
      const ms = mensajesDe(conDuda.decision.partes, conDuda.despues.turno, (q) => `RESPUESTA A ${q}`);
      const iDuda = ms.findIndex((m) => m.tipo === "texto" && m.duda);
      // ⚠ ACTA (10-dic-2026, decisión 1 de Fabrizio): la respuesta del modelo va sola, en su burbuja; la pregunta vuelve con el botón.
      if (iDuda !== 0 || ms.length !== 1 || conDuda.decision.opciones.map((o) => o.id).join() !== OPC_SEGUIR_GUION.id) F(`§8 · la respuesta del modelo no va sola, en su burbuja, con «Seguir con las preguntas»: ${JSON.stringify(ms)} · ${conDuda.decision.opciones.map((o) => o.texto).join(", ")}`);
      if (mensajesDe(conDuda.decision.partes, conDuda.despues.turno, () => "").some((m) => m.tipo === "texto" && m.duda)) F("§8 · una duda sin respuesta deja una burbuja vacía");
    }
    const sinModelo = pasosC1.every((x) => !x.decision.modelo);
    if (!sinModelo) F("§8 · C1 llama al modelo (son cero llamadas)");
    const conMapa = decidir(estadoInicial(), { tipo: "toca", id: "elegir_mapa" }, ctx);
    if (!armarRespuesta({ estado: conMapa.estado, decision: conMapa.decision, duda: () => "", puntoMuertoS: 40 }).esperaMapa) F("§8 · «Elegir en el mapa» no deja la pantalla esperando el toque en el mapa");
    if (armarRespuesta({ estado: pasosC1[0].despues, decision: pasosC1[0].decision, duda: () => "", puntoMuertoS: 40 }).esperaMapa) F("§8 · la pantalla espera el mapa sin que Franco lo pida");

    // 8b · lo que el modelo entiende vuelve al código como frase, y el clasificador la lee igual.
    const e0 = estadoInicial();
    const casos: Array<[Entendido, (c: ReturnType<typeof clasificar>) => boolean]> = [
      [{ rentaCLP: 1_500_000 }, (c) => c.datos.renta === 1_500_000],
      [{ pieUF: 300 }, (c) => c.datos.pieUF === 300],
      [{ pieUF: 0 }, (c) => c.datos.pieUF === 0],
      [{ edad: 34 }, (c) => c.datos.edad === 34],
      [{ deudasCLP: 0 }, (c) => c.datos.deudasCLP === 0],
      [{ deudasCLP: 250_000 }, (c) => c.datos.deudasCLP === 250_000],
      [{ tipoRenta: "boletas" }, (c) => c.datos.tipoRenta === "boletas"],
      [{ tipoRenta: "ambas" }, (c) => c.datos.tipoRenta === "ambas"],
      [{ lugar: "Ñuñoa" }, (c) => c.lugar?.nombre === "Ñuñoa"],
      [{ rentaCLP: 2_000_000, pieUF: 800, edad: 40, deudasCLP: 0, tipoRenta: "contrato", lugar: "Providencia" },
        (c) => c.datos.renta === 2_000_000 && c.datos.pieUF === 800 && c.datos.edad === 40 && c.datos.deudasCLP === 0 && c.datos.tipoRenta === "contrato" && c.lugar?.nombre === "Providencia"],
    ];
    for (const [ent, ok] of casos) {
      const frase = fraseDeEntendido(ent);
      const c = frase ? clasificar(frase, e0, UF) : null;
      if (!frase || !c || !ok(c) || c.duda) F(`§8 · lo que entendió el modelo ${JSON.stringify(ent)} → «${frase}» no lo lee igual el clasificador: ${JSON.stringify(c)}`);
    }
    const ePropuesta: EstadoConversacion = { ...estadoInicial(), preguntaAbierta: { tipo: "propuesta", peldano: 2 } };
    if (!clasificar(fraseDeEntendido({ siNo: "si" }) ?? "", ePropuesta, UF).si || !clasificar(fraseDeEntendido({ siNo: "no" }) ?? "", ePropuesta, UF).no) F("§8 · el sí o el no que entendió el modelo no llega como sí o no");
    if (fraseDeEntendido({ rentaCLP: 50, edad: 7, pieUF: -3 }) !== null || fraseDeEntendido(null) !== null || fraseDeEntendido({}) !== null) F("§8 · un dato fuera de rango (o nada) se vuelve frase");

    // 8c · lo que llega de la pantalla se valida; la cuenta la pone el servidor.
    if (eventoValido({ tipo: "borrar" }) || eventoValido(null) || eventoValido({ tipo: "dice", texto: "  " })) F("§8 · se acepta un evento que no existe o vacío");
    const largo = eventoValido({ tipo: "dice", texto: "x".repeat(900) });
    if (!largo || largo.tipo !== "dice" || largo.texto.length !== MAX_TEXTO_EVENTO) F("§8 · el texto del evento no se corta");
    if (estadoValido({ v: 2 }, false).turno !== 0 || estadoValido("basura", false).turno !== 0) F("§8 · un estado que no se puede leer no vuelve al inicio");
    const valido = pasosC1[2].despues;
    if (estadoValido({ ...valido, cuenta: true }, false).cuenta !== false || estadoValido({ ...valido, cuenta: false }, true).cuenta !== true) F("§8 · la cuenta la decide la pantalla, no el servidor");
    if (estadoValido(valido, false).turno !== valido.turno) F("§8 · un estado válido no pasa entero");
    if (estadoValido({ ...valido, perfil: { renta: { valor: { malo: 1 }, fuente: "dicho", turno: 1 } } }, false).turno !== 0) F("§8 · pasa un dato del perfil que no es número ni texto");
    if (!validarComando({ tipo: "mostrar_nuevos", lugar: null, n: 3 }) || validarComando({ tipo: "mostrar_nuevos", n: "3" })) F("§8 · la pantalla no valida «mostrar_nuevos»");

    // 8c' · el esquema de la salida: la API rechaza un enum con tipo anulable (400 en cada duda); el enum va en su rama de anyOf.
    const props = ESQUEMA_DUDA.properties.entendido.properties as Record<string, { type?: unknown; enum?: unknown; anyOf?: unknown }>;
    for (const [k, v] of Object.entries(props)) if (v.enum && Array.isArray(v.type)) F(`§8 · el esquema de la duda tiene un enum con tipo anulable en «${k}»: la API lo rechaza`);
    for (const k of ESQUEMA_DUDA.properties.entendido.required) if (!(k in props)) F(`§8 · el esquema pide «${k}» y no lo declara`);

    // 8d · los segundos del punto muerto: de config, 40 si no está o si es raro.
    if (puntoMuertoS(undefined) !== 40 || PUNTO_MUERTO_S_POR_DEFECTO !== 40 || puntoMuertoS("25") !== 25 || puntoMuertoS("abc") !== 40 || puntoMuertoS("5") !== 40) F("§8 · el punto muerto no lee config con 40 por defecto");

    // 8e · la voz de lo fijo y los controles sobre lo que escribe el modelo.
    for (const [id, t] of [["DUDA_SIN_RESPUESTA", DUDA_SIN_RESPUESTA], ["DUDA_ERROR", DUDA_ERROR], ["DUDA_TOPE", DUDA_TOPE], ...Object.entries(CONVERSA_COPY_TEXTOS())] as Array<[string, string]>) {
      const x = palabraProhibida(t);
      if (x) F(`§8 · ${id} dice «${x.palabra}»: «${t}»`);
    }
    const reglasSinCitas = REGLAS_DUDA.replace(/«[^»]*»/g, "");
    if (palabraProhibida(reglasSinCitas) || VOSEO_CHAT.test(reglasSinCitas)) F(`§8 · el prompt de la duda tiene voseo o palabras de la doctrina: ${JSON.stringify(palabraProhibida(reglasSinCitas))}`);
    for (const [t, debe] of [["Dale, en Ñuñoa rinde 6,1 % al año.", true], ["¿Con boletas cuenta igual?", true], ["Te muestro los de Ñuñoa en el mapa.", true], ["Si quieres, vemos los de Ñuñoa.", true], ["Si tenés contrato, el banco te presta más.", true], ["Para ver un análisis usas créditos.", true], ["Si sumas renta con tu pareja, el banco te presta más.", true],
      [Array(70).fill("palabra").join(" "), true], ["Con boletas, el banco cuenta el 70 % de lo que recibes.", false], ["Lo habitual es que el banco financie el 80 %.", false]] as const) {
      if ((controlesDuda(t).length > 0) !== debe) F(`§8 · los controles de la duda ${debe ? "dejan pasar" : "frenan"} «${t.slice(0, 60)}»`);
    }
    // Segunda prueba de Fabrizio (04-dic-2026, puntos 3 y 5): nunca «tirarte una lista», lo que Franco muestra conviene (nunca «los que más se
    // acercan a convenir»), y los créditos solo si la persona pregunta por ellos.
    for (const [t, q, debe] of [["Prefiero no tirarte una lista larga.", "muéstrame todos", true], ["Son los que más se acercan a convenir en Ñuñoa.", "y en Ñuñoa?", true],
      ["Ver cada depto usa un crédito y te quedan 2.", "¿es buen momento para comprar?", true], ["Ver cada depto usa un crédito y te quedan 2.", "¿cuánto cuesta ver uno?", false],
      ["En Ñuñoa el depto típico rinde 6,1 % al año.", "¿y Ñuñoa rinde bien?", false]] as const) {
      if ((controlesDuda(t, q).length > 0) !== debe) F(`§8 · los controles de la duda ${debe ? "dejan pasar" : "frenan"} «${t.slice(0, 60)}» (a «${q}»)`);
    }
    if (!/nunca para algo que Franco acaba de decir o proponer/.test(REGLAS_DUDA) || !/Hablar de créditos[^\n]*salvo que la persona pregunte/.test(REGLAS_DUDA)) F("§8 · el prompt de la duda no dice que lo propio se explica ni que los créditos solo si los pregunta");
    // Parte 3 de Franco en el depto (06-dic-2026): los controles se pueden cambiar (los del depto), pero los del mapa siguen por defecto y
    // siempre reciben la pregunta.
    const tdCtl = leer("src/lib/franco-conversa/turno-duda.ts");
    // ACTA tanda 3b (10-dic-2026, punto 1 de Fabrizio): los del mapa reciben además la variable y el criterio, para frenar una cifra de plata
    // que no viene de ellos y una nota del criterio copiada como frase. La guarda exige esa forma, no la de antes (`?? controlesDuda`).
    if (!/controles = p\.controles \?\? \(\(t: string, q: string\) => controlesDuda\(t, q, \{ variable: p\.variable, md: p\.md \}\)\)/.test(tdCtl) || !/controles\(json\.respuesta, p\.pregunta\)/.test(tdCtl)) F("§8 · la duda no le pasa la pregunta, la variable y el criterio a sus controles (los créditos sin preguntar o una cifra calculada por el modelo no se frenan)");
    const v = variableDuda({ e: pasosC1[4].despues, despues: "¿Qué edad tienes?", pregunta: "¿da lo mismo?" });
    if (!/LO QUE FRANCO DICE DESPUÉS DE TI[^\n]*¿Qué edad tienes\?/.test(v) || !/Le alcanza para deptos de hasta UF/.test(v)) F("§8 · el modelo no sabe lo que Franco dice después ni el tope que ya dio");
    // 8e3 · varias preguntas en una frase van juntas a la duda (clientes simulados, 04-dic-2026: «¿Ñuñoa vs Providencia? ¿y por qué necesitas el
    // sueldo?» contestaba solo la última).
    const dosDudas = clasificar("cuánto cuestan las contribuciones? y por qué necesitas el sueldo, para qué lo usas?", estadoInicial(), UF).duda?.texto ?? "";
    if (!/contribuciones/.test(dosDudas) || !/sueldo/.test(dosDudas)) F(`§8 · de dos preguntas en una frase, a la duda llega una sola: «${dosDudas}»`);
    // 8e4 · lo que la persona ya dio no lo pisa el modelo, y el marcador del criterio no sale (clientes simulados, 04-dic-2026).
    if (fraseDeEntendido({ pieUF: 0 }, { pie: 2015 }) !== null || fraseDeEntendido({ pieUF: 0 }, {}) !== "no tengo pie" || fraseDeEntendido({ rentaCLP: 2_000_000, pieUF: 300 }, { renta: 1_500_000 }) !== "tengo UF 300 de pie") F("§8 · lo que entiende el modelo pisa un dato que la persona ya dio (o deja de anotar uno nuevo)");
    if (!/fraseDeEntendido\(res\.entendido, perfilSabido\(estado\)\)/.test(leer("src/app/api/asesoria/conversar/route.ts"))) F("§8 · la ruta no le pasa a fraseDeEntendido lo que la persona ya dio");
    if (controlesDuda("La mitad rinde sobre [cifra del motor] al año por arriendo.", "¿qué rinde?").length === 0) F("§8 · los controles de la duda dejan pasar «[cifra del motor]»");
    // 8e6 · la duda no promete avisos ni guardar nada (clientes simulados, 04-dic-2026: «dejé guardada tu situación para avisarte cuando
    // haya alguno», «guardo tu cuota y te aviso»): el aviso lo ofrece la pantalla, con sus botones. «Dejé tu pregunta anotada» sí vale.
    const avisa = (t: string) => controlesDuda(t, "¿puedo invertir sin pie?").some((x) => /avis/i.test(x));
    if (!avisa("En un nuevo el pie va en cuotas, y dejé guardada tu situación para avisarte cuando haya alguno.") || !avisa("Hay camino; guardo tu cuota y te aviso cuando tenga proyectos.") || avisa("Para eso no tengo una respuesta firme; dejé tu pregunta anotada para el equipo.")) F("§8 · los controles de la duda dejan pasar una promesa de aviso (o frenan «dejé tu pregunta anotada»)");
    // 8e5 · sin cuenta, la duda sabe qué pide cuenta y qué no (clientes simulados, 04-dic-2026: «¿sin cuenta no se puede ver?» recibía «no
    // tengo una respuesta firme» o «no hace falta registrarte», con el botón pidiendo la cuenta).
    const vCuenta = variableDuda({ e: estadoInicial({ cuenta: false }), despues: "", pregunta: "¿sin cuenta no se puede ver el depto?" });
    const vConCuenta = variableDuda({ e: estadoInicial({ cuenta: true }), despues: "", pregunta: "¿sin cuenta no se puede ver el depto?" });
    if (!/- Ver los detalles de un depto pide una cuenta gratis \(el primero va de regalo\); mirar el mapa y conversar conmigo, no\./.test(vCuenta) || /pide una cuenta/.test(vConCuenta) || /pide una cuenta/.test(variableDuda({ e: estadoInicial({ cuenta: false }), despues: "", pregunta: "¿qué es el pie?" }))) F("§8 · la duda no sabe qué pide cuenta (o lo dice sin que se lo pregunten)");
    // 8e2 · el crédito (clientes simulados, 04-dic-2026): con tope y pie, la duda sabe cuánto le presta el banco —el tope menos el pie, del
    // código—, para contestar «¿cuánto me prestan?» con el número y no con «no tengo una respuesta firme».
    // Acta 06-dic-2026 (ronda 12, apurado): la cifra es el crédito de la tarjeta (`creditoUF`) cuando está; el tope menos el pie, si no.
    // Con el tope limitado por la renta, la resta daba 1.817 contra el 1.920 de la tarjeta, y la persona se fue con dos cifras.
    const eCred = pasosC1[4].despues;
    const pieCred = Number(eCred.perfil.pie?.valor), topeCred = eCred.tope?.creditoUF != null ? eCred.tope.creditoUF + pieCred : eCred.tope?.uf;
    const vCred = variableDuda({ e: eCred, despues: "", pregunta: "¿cuánto me presta el banco?" });
    const lineaCred = vCred.split("\n").find((l) => l.includes("el banco le prestaría"));
    if (topeCred == null || !Number.isFinite(pieCred) || !lineaCred || !lineaCred.includes(`UF ${miles(topeCred - pieCred)}`) || !lineaCred.includes(`a ${eCred.tope!.plazo} años`)) F(`§8 · la duda no sabe cuánto le presta el banco (el crédito de la tarjeta): «${lineaCred ?? "sin línea"}»`);

    // 8f · el cableado: el interruptor antes de todo, el modelo solo con una duda, la UF y los segundos de config.
    const ruta = sinComentarios(leer("src/app/api/asesoria/conversar/route.ts"));
    const post = cuerpoDe(ruta, "export async function POST(");
    const i404 = post.search(/if \(!acceso\.habilitada \|\| !acceso\.prueba\) return NextResponse\.json\([^)]*\{ status: 404 \}\)/);
    const iDecidir = post.indexOf("decidir(estado, ev, ctx)");
    const iSinModelo = post.search(/if \(!r\.decision\.modelo\) (return |\{)/);
    const llamadas = post.split("contestarDuda(").length - 1;
    // Parte 3 de Franco en el depto (06-dic-2026): dos llamadas, la del depto dentro de su bloque con una duda y la del mapa detrás de
    // `!r.decision.modelo`.
    const iBloqueDepto = post.search(/if \(r\.duda && depto\.tipo === "abierto"\) \{/);
    const iLlamada1 = post.indexOf("contestarDuda("), iLlamada2 = post.indexOf("contestarDuda(", iLlamada1 + 1);
    if (i404 < 0 || iDecidir < 0 || i404 > iDecidir) F("§8 · la ruta no responde 404 a los dispositivos sin habilitar antes de decidir");
    if (iSinModelo < 0 || iBloqueDepto < 0 || llamadas !== 2 || !(iBloqueDepto < iLlamada1 && iLlamada1 < iSinModelo && iSinModelo < iLlamada2)) F("§8 · la ruta llama al modelo sin una duda (o más de una vez)");
    if (!/topePreguntas\(/.test(post) || !/topeCosto\(/.test(post) || post.indexOf("topeCosto(") > post.indexOf("contestarDuda(")) F("§8 · el modelo se llama sin los topes de preguntas y de gasto");
    // Acta 06-dic-2026 (ronda 12): la segunda decisión va marcada `trasDuda`, para que la pregunta abierta no se borre como «recién hecha».
    if (!/decidir\(estado, \{ tipo: "dice", texto: frase \}, \{ \.\.\.ctxSinFicha, trasDuda: true \}\)/.test(post) || !/const ctxSinFicha = \{ \.\.\.ctx, ficha: null \};/.test(post)) F("§8 · lo que entendió el modelo no vuelve a pasar por decidir (sin la ficha de la otra frase)");
    const td = sinComentarios(leer("src/lib/franco-conversa/turno-duda.ts"));
    if (!/max_tokens: 500, thinking: \{ type: "between_tools" \}/.test(td)) F("§8 · la duda llama al modelo pensando: con 500 tokens el JSON queda cortado");
    if (!/let rota = fin\.stop_reason === "max_tokens";/.test(td) || !/catch \{ rota = true;/.test(td) || !/fallas = rota \? \[JSON_CORTADO\]/.test(td)) F("§8 · un JSON cortado sale como respuesta vacía en vez de reintentarse");
    const srv = sinComentarios(leer("src/lib/franco-conversa/conversar-servidor.ts"));
    const ctxFn = cuerpoDe(srv, "export async function ctxConversacion(");
    if (!/leerConfigGuia\(admin\)/.test(ctxFn) || !/uf: cfg\.uf/.test(ctxFn) || /uf:\s*\d/.test(ctxFn) || !/tasaPct: cfg\.tasa/.test(ctxFn)) F("§8 · el contexto no usa la UF y la tasa del día (config)");
    if (!/puntoMuertoS: s\b/.test(ctxFn) || !/\.eq\("key", CLAVE_PUNTO_MUERTO\)/.test(cuerpoDe(srv, "export async function leerPuntoMuerto(")) || !/return puntoMuertoS\(/.test(cuerpoDe(srv, "export async function leerPuntoMuerto("))) F("§8 · los segundos del punto muerto no salen de config");
    const cli = sinComentarios(leer("src/app/explorar/asesoria/conversacion.tsx"));
    if (!/puntoMuertoS: d\.puntoMuertoS/.test(cli) || !/const s = g\.puntoMuertoS;/.test(cli) || !/let restante = s \* 1000/.test(cli)) F("§8 · la pantalla no cuenta los segundos que manda el servidor");
    if (!/document\.hidden \? pausar\(\) : correr\(\)/.test(cli)) F("§8 · la pestaña oculta no pausa el punto muerto");
    const as = sinComentarios(leer("src/app/explorar/asesoria/asesoria.tsx"));
    const aplicar = cuerpoDe(as, "const aplicarAcciones = (");
    if (!/const conTarjeta = acciones\.some\(\(c\) => c\.tipo === "tarjeta_tope"\);/.test(aplicar) || !/pliega = conTarjeta \|\| abrirParaLeer \? null : "mapa"/.test(aplicar) || !/else if \(abrirParaLeer \|\| conTarjeta\) cambiar\(\(x\) => \(\{ \.\.\.x, vista: "chat" \}\)\)/.test(aplicar)) F("§8 · en el teléfono, la tarjeta del tope queda escondida detrás del mapa");
    if (!/else if \(c\.tipo === "tres"\) \{ setTres\(c\.ids\); setActivo\(0\); setFueraTres\(false\); pliega = "tres"; if \(esPC\) cambiar\(\(x\) => \(\{ \.\.\.x, vista: "tres" \}\)\); \}/.test(aplicar) || !/if \(pliega\) \{ cerrarTeclado\(\); cambiar\(\(x\) => \(\{ \.\.\.x, vista: pliega! \}\)\); \}/.test(aplicar)) F("§8 · los 3 que pide Franco no pasan a la vista «tres» (en el computador no se ven en el panel)");
    if (!/\{x\.id === idConTres && panelTres\}/.test(as) || !/\{!\(conversa && idConTres != null\) && panelTres\}/.test(as)) F("§8 · en el computador, los 3 no van después del mensaje que los trajo (lo que Franco dice después queda escondido arriba)");
    // ⚠ ACTA (09-dic-2026, el recorrido de la página, tanda 0): el modo de elegir otro en el mapa salió (lo reemplazan los tres parecidos de la lámina 15b); `enviar` ya no lleva `comparar`.
    const cliConv = cuerpoDe(cli, "const enviar = useCallback(async (ev: Evento, extra?: { creditos?: number | null; comparando?: ComparandoChat | null }): Promise<boolean> =>");
    if (!/const conTres = d\.acciones\.some\(\(a\) => a\.tipo === "tres"\);/.test(cliConv)) F("§8 · la pantalla no marca el mensaje que trajo los 3");
    if (!/const conCharla = prueba;\s*\n[^]*?const conversa = conCharla;/.test(as) || !/activa: conversa && e != null/.test(as)) F("§8 · la conversación no queda tras el interruptor de los dispositivos");
    // ── §8b · la hoja de cuenta tras «Sí, avísame» (pasada del 03-dic-2026, punto 5) ──
    const ramaCuenta = aplicar.slice(aplicar.indexOf('c.hoja === "cuenta"'), aplicar.indexOf("if (esPC) return;"));
    if (!/p\.alVerDepto\(\{[^}]*resumen: resumenDeConversacion\(estado\), motivo: "aviso" \}\)/.test(ramaCuenta)) F("§8b · la hoja que abre «Sí, avísame» no lleva el perfil de la conversación ni el motivo «aviso»");
    const hoja = sinComentarios(leer("src/app/explorar/asesoria/hoja-cuenta.tsx"));
    if (!/\{p\.motivo === "aviso" \? K\.tituloAviso : p\.motivo === "invertir" \? K\.tituloInvertir : K\.titulo\}/.test(hoja)) F("§8b · la hoja no cambia el título cuando avisa");
    if (!/\{p\.resumen\.trim\(\) && \(\s*<div className="as-cuenta-perfil">/.test(hoja)) F("§8b · la hoja dibuja el bloque del perfil vacío");
    if (!/resumen=\{cuentaDepto\.resumen\} motivo=\{cuentaDepto\.motivo\}/.test(sinComentarios(leer("src/app/explorar/explorar-cliente.tsx")))) F("§8b · el mapa no le pasa el motivo a la hoja");
    if (!/tituloAviso: "Guardo tu perfil y te aviso"/.test(leer("src/lib/asesoria/recorrido.ts"))) F("§8b · el título de la hoja de aviso no es «Guardo tu perfil y te aviso»");
    const rs = resumenDeConversacion({ tope: { uf: 2630 }, mirando: { lugar: { tipo: "comuna", nombre: "Providencia" }, filtro: { solos: true, dormitorios: [1] } } });
    if (rs !== "Hasta UF 2.630 · Providencia · 1 dormitorio · Que se paguen solos") F(`§8b · el perfil de la conversación sale «${rs}»`);
    if (resumenDeConversacion({ tope: null, mirando: { lugar: null, filtro: {} } }) !== "") F("§8b · sin datos, el perfil de la conversación no queda vacío (la hoja dibujaría el bloque)");
    {
      const p1 = correr(gs.find((g) => g.id === "P1")!, ctx);
      if (resumenDeConversacion(p1[p1.length - 1].despues) !== "Hasta UF 2.630 · Providencia") F(`§8b · tras P1 el perfil sale «${resumenDeConversacion(p1[p1.length - 1].despues)}»`);
    }

    // ── §9 · la prueba de Fabrizio en el teléfono (04-dic-2026) ──
    // 9a · EL RITMO (punto 2): los números acordados, en un solo lugar.
    if (RITMO.puntosMinMs !== 300 || RITMO.puntosMaxMs !== 600 || RITMO.mensajeMaxMs !== 1200 || RITMO.entreMensajesMs < 200 || RITMO.entreMensajesMs > 300 || RITMO.entreMensajesMinMs < 200 || RITMO.tarjetaMs !== 200 || RITMO.turnoMaxMs !== 1500) F(`§9 · el ritmo no es el acordado: ${JSON.stringify(RITMO)}`);
    const dosLineas = "Con lo que me cuentas, te alcanza para un depto de dos dormitorios cerca del metro.";
    if (Math.abs(duracionMensaje(dosLineas) - 500) > 150) F(`§9 · dos líneas no se escriben en ~500 ms (${duracionMensaje(dosLineas)} ms)`);
    if (duracionMensaje(Array(200).fill("palabra").join(" ")) !== RITMO.mensajeMaxMs) F("§9 · un mensaje largo pasa de 1.200 ms");
    const tx = (t: string): PiezaTurno => ({ tipo: "texto", texto: t });
    const largo3 = [tx(Array(40).fill("palabra").join(" ")), { tipo: "tarjeta", texto: "Te alcanza para deptos de hasta UF 2.630." } as PiezaTurno, tx(Array(40).fill("otra").join(" ")), tx("¿Te muestro dónde te alcanza?")];
    for (const espera of [0, 150, 400, 700]) {
      const pl = planTurno(largo3, { esperaMs: espera, modelo: false });
      if (pl.finMs >= RITMO.turnoMaxMs) F(`§9 · un paso de plantilla tarda ${pl.finMs} ms del toque a verlo todo (esperando ${espera} ms)`);
      if (pl.puntosHastaMs < Math.max(espera, RITMO.puntosMinMs) || pl.puntosHastaMs > Math.max(espera, RITMO.puntosMaxMs)) F(`§9 · los puntos duran ${pl.puntosHastaMs} ms con ${espera} ms de espera`);
      for (let i = 1; i < pl.pasos.length; i++) { const hueco = pl.pasos[i].inicioMs - (pl.pasos[i - 1].inicioMs + pl.pasos[i - 1].duracionMs); if (hueco < 200 || hueco > 300) F(`§9 · entre dos mensajes hay ${hueco} ms`); }
      if (pl.pasos.some((p) => p.duracionMs > RITMO.mensajeMaxMs) || pl.pasos[1].duracionMs > RITMO.tarjetaMs) F("§9 · un mensaje pasa de su tope o la tarjeta se tipea");
    }
    const corto = planTurno([tx("¿Cuánto ganas al mes?")], { esperaMs: 40, modelo: false });
    if (corto.puntosHastaMs < 300 || corto.puntosHastaMs > 600) F(`§9 · los puntos de un paso corto duran ${corto.puntosHastaMs} ms`);
    const conModelo = planTurno([tx(Array(60).fill("palabra").join(" "))], { esperaMs: 2400, modelo: true });
    if (conModelo.puntosHastaMs !== 2400) F("§9 · en la respuesta del modelo los puntos no duran hasta que llega");
    const quieto = planTurno(largo3, { esperaMs: 90, modelo: false, quieto: true });
    if (quieto.finMs !== 90 || vistaEn(quieto, 90).piezas.some((p) => !p.visible || p.palabras != null)) F("§9 · con «reducir movimiento» el texto no aparece completo");
    const pl0 = planTurno(largo3, { esperaMs: 0, modelo: false });
    const medio = pl0.pasos[0].inicioMs + Math.floor(pl0.pasos[0].duracionMs / 2);
    const v1 = vistaEn(pl0, medio);
    if (!v1.piezas[0].visible || v1.piezas[0].palabras == null || v1.piezas[1].visible || v1.puntos) F("§9 · a mitad del primer mensaje no se ve solo él, a medio escribir");
    if (vistaEn(pl0, pl0.puntosHastaMs - 1).piezas.some((p) => p.visible) || !vistaEn(pl0, 10).puntos) F("§9 · el texto aparece antes que los puntos terminen");
    if (vistaEn(pl0, medio, new Set([0])).piezas[0].palabras !== null) F("§9 · tocar un mensaje a medio escribir no lo completa");
    if (!vistaEn(pl0, pl0.finMs).terminado) F("§9 · el turno no termina");
    const asT = sinComentarios(leer("src/app/explorar/asesoria/asesoria.tsx"));
    const cvT = sinComentarios(leer("src/app/explorar/asesoria/conversacion.tsx"));
    for (const [f, s] of [["asesoria.tsx", asT], ["conversacion.tsx", cvT]] as const) if (/setTimeout\([^)]*,\s*(?:[2-9]\d\d|1[0-4]\d\d)\s*\)/.test(s)) F(`§9 · ${f} tiene un tiempo de ritmo suelto (va en ritmo.ts)`);
    if (!/const plan = planTurno\(d\.mensajes\.map\(piezaDe\), \{ esperaMs: performance\.now\(\) - t0, modelo: d\.mensajes\.some\(\(m\) => m\.tipo === "texto" && m\.duda\), quieto: sinMovimiento\(\) \}\)/.test(cvT)) F("§9 · la conversación no arma el turno con planTurno (o sin «reducir movimiento»)");
    const css = sinComentarios(leer("src/app/explorar/asesoria/asesoria.css"));
    // NINGUNA CIFRA CORTADA (06-dic-2026, Fabrizio: «Arriendo $486… · Flujo +$113.232» se cortaba a 390 y 360 con sesión): la línea del
    // arriendo y el flujo se parte en dos antes de cortar una cifra. La regla se lee del CSS: la línea envuelve, cada cifra va entera, y nada
    // de la línea lleva puntos suspensivos.
    const reglasL3 = Array.from(css.matchAll(/([^{}]*\.as-tc-l3[^{}]*)\{([^}]*)\}/g)).map((m) => ({ sel: m[1].trim(), cuerpo: m[2] }));
    const l3 = reglasL3.filter((r) => r.sel === ".as-tc-l3").map((r) => r.cuerpo).join(";");
    const cifras = reglasL3.find((r) => /\.as-tc-l3 span/.test(r.sel) && /\.as-tc-l3 b\b/.test(r.sel))?.cuerpo ?? "";
    if (!/flex-wrap:\s*wrap/.test(l3) || /white-space:\s*nowrap/.test(l3) || !/white-space:\s*nowrap/.test(cifras) || reglasL3.some((r) => /text-overflow:\s*ellipsis/.test(r.cuerpo))) F("§9 · la línea del arriendo y el flujo de la tarjeta corta una cifra en vez de pasar el flujo a la segunda línea");
    if (!new RegExp(`\\.as-entra \\{ animation: as-entra ${RITMO.tarjetaMs}ms`).test(css) || !/@media \(prefers-reduced-motion: reduce\) \{\s*\.as-puntos i, \.as-entra \{ animation: none; \}/.test(css)) F("§9 · la tarjeta no entra en los 200 ms del ritmo o se mueve con «reducir movimiento»");
    // Las opciones y el campo aparecen cuando termina el texto; el último mensaje de la persona queda a la vista.
    if (!/const opsVisibles = cv\.revelando \? \[\] : sinPuertasRepetidas\(opsConversa, \{/.test(asT) || !/const campoVisible = cv\.revelando \? null : cv\.campo;/.test(asT)) F("§9 · las opciones aparecen antes de que termine el texto");
    if (!/<FilaOpciones ops=\{opsVisibles\}/.test(asT) || /<FilaOpciones ops=\{opsConversa\}/.test(asT)) F("§9 · alguna fila de opciones de la conversación no espera el texto");
    if (!/let tope = yo \? arribaDe\(yo, 8\) : respuesta \? arribaDe\(respuesta, 8\) : Infinity;/.test(asT) || !/h\.scrollTop = Math\.max\(0, Math\.min\(fondo, tope\)\);/.test(asT)) F("§9 · mientras Franco contesta, el hilo baja tanto que el mensaje de la persona sale de la vista");
    // Terminado el turno (segunda prueba, punto 6): el hilo baja hasta el PRINCIPIO de la respuesta (el primer mensaje después del de la
    // persona), no hasta el final: con dos mensajes seguidos y las opciones abajo, se lee entera.
    if (!/const respuesta = !cv\.revelando && iYo >= 0 \? burbujas\[iYo \+ 1\] : undefined;/.test(asT) || !/\.lastIndexOf\("conversa-yo"\)/.test(asT) || !/data-asesoria="conversa-tarjeta"/.test(cvT)) F("§9 · terminado el turno, el hilo baja al final de la respuesta y su comienzo queda tapado");
    // Al volver de abrir un depto (punto 7): la pregunta pendiente sobre otra cosa se retira; la tarjeta y el mensaje de los 3 se quedan.
    {
      const fr = (id: number, texto: string, extra: Partial<{ conTres: boolean }> = {}): MensajeHilo => ({ id, quien: "franco", m: { tipo: "texto", texto }, ...extra });
      const yo: MensajeHilo = { id: 1, quien: "yo", texto: "Ñuñoa" };
      const tarjeta: MensajeHilo = { id: 3, quien: "franco", m: { tipo: "tarjeta", tope: "estimado", uf: 3000, texto: "x", supuestos: "" } };
      if (sinPreguntaPendiente([yo, fr(2, "¿Quieres ver el que yo miraría primero?")]).length !== 1) F("§9 · al volver de abrir un depto, la pregunta pendiente sigue en el hilo");
      if (sinPreguntaPendiente([yo, fr(2, "Estos son…", { conTres: true })]).length !== 2 || sinPreguntaPendiente([yo, tarjeta]).length !== 2 || sinPreguntaPendiente([yo]).length !== 1) F("§9 · al volver de abrir un depto se borra algo que no era la pregunta pendiente");
      // ⚠ ACTA (09-dic-2026, cuarta prueba del recorrido, punto 3): entre los dos pasos, el bloque viejo de la comparación sale del hilo.
      if (!/const base0 = ev\.tipo === "abrio" && nuevos\.length > 0 && \(antes\.estado\?\.preguntaAbierta != null \|\| antes\.opciones\.length > 0\) \? sinPreguntaPendiente\(conMio\.hilo\) : conMio\.hilo;\s*const base = sinBloquesViejos\(base0, nuevos\);\s*guardar\(\{ estado: d\.estado, hilo: \[\.\.\.base, \.\.\.nuevos\]/.test(cvT)) F("§9 · el mensaje del depto abierto se apila bajo la pregunta pendiente");
    }
    if (!/const panel = esPC && ultimoConTres \? h\.querySelector<HTMLElement>\('\[data-asesoria="tres-panel"\]'\) : null;\s*if \(panel\) tope = Math\.min\(tope, arribaDe\(panel, 12\)\);/.test(asT)) F("§9 · en el computador, al aparecer los 3 el hilo baja al final y el primero queda fuera de la vista");
    if (!/\{cv\.puntos && <Puntos \/>\}/.test(asT) || !/<MensajeConversa x=\{x\} palabras=\{v\.palabras\} alCompletar=\{\(\) => cv\.completar\(x\.id\)\}\s/.test(asT)) F("§9 · el hilo no muestra los puntos ni el tipeo");

    // 9b · LA BARRA PLEGADA (punto 3): la respuesta corta se queda en la barra; la larga, o de varios mensajes, abre el chat.
    const ancho8 = (t: string) => t.length * 8;
    if (!cabeEnBarra([tx("Listo, te muestro los de Ñuñoa.")], 340, ancho8)) F("§9 · una respuesta corta no cabe en la barra");
    if (cabeEnBarra([tx(Array(30).fill("palabra").join(" "))], 340, ancho8)) F("§9 · una respuesta de más de dos líneas cabe en la barra");
    if (cabeEnBarra([tx("Listo."), tx("¿Algo más?")], 340, ancho8) || cabeEnBarra([{ tipo: "tarjeta", texto: "UF 2.630" }], 340, ancho8)) F("§9 · dos mensajes (o una tarjeta) caben en la barra");
    if (lineasDe("uno dos tres", 1000, ancho8) !== 1 || lineasDe("aaaa bbbb cccc", 40, ancho8) !== 3 || lineasDe("", 100, ancho8) !== 0) F("§9 · el corte por líneas no cuenta bien");
    const aplicar9 = cuerpoDe(asT, "const aplicarAcciones = (");
    if (!/const abrirParaLeer = desdeBarra && mensajes\.length > 0 && !cabeLaRespuesta\(mensajes\);/.test(aplicar9) || !/const desdeBarra = !esPC && desdeBarraRef\.current;/.test(aplicar9)) F("§9 · la respuesta larga a lo escrito desde la barra no abre el chat");
    if (!/desdeBarraRef\.current = !esPC && vista !== "chat";/.test(asT)) F("§9 · la pantalla no anota que se escribió desde la barra plegada");
    // ⚠ ACTA (09-dic-2026, corrección de la tanda 1 a mediodía, lámina 14: Franco es el círculo). La barra de la conversación salió: plegada, la última respuesta de Franco
    // es la frase del círculo (mientras escribe, ninguna) y la respuesta completa se lee al abrir el chat.
    if (!/: conversa \? \(cv\.puntos \? null : ultimoB && \(ultimoB\.m\.tipo === "texto" \|\| ultimoB\.m\.tipo === "comparacion_mapa"\) \? ultimoB\.m\.texto :/.test(asT) || /lineaConversa|barra-conversa/.test(asT)) F("§9 · plegada, el círculo no dice la respuesta de Franco (o sigue la barra)");

    // 9c · LOS MONTOS GUIADOS (punto 1): teclado numérico, miles al escribir, «abc», y el código lee lo que manda el campo.
    for (const [k, pref] of [["renta", "$"], ["renta2", "$"], ["pie", "$"], ["deudas", "$"]] as const) if (!new RegExp(`\\b${k}: \\{ prefijo: "\\${pref}"[^}]*miles: true \\}`).test(cvT)) F(`§9 · ${k} no es un monto guiado con $ y miles`);
    if (!/pie: \{[^}]*cambiaUF: true/.test(cvT)) F("§9 · el pie no deja pasar a UF");
    if (!/inputMode=\{modo === "num" \? "numeric" : "text"\}/.test(cvT) || !/formatearMiles\(ev\.target\.value/.test(cvT) || !/data-asesoria="abc"/.test(cvT)) F("§9 · el campo del monto no tiene teclado numérico, miles o «abc»");
    if (!/if \(campo && MONTO_GUIADO\[campo\]\) return <CampoMontoConversa/.test(cvT)) F("§9 · una pregunta de monto no usa el campo guiado");
    const conDato = (clave: string): EstadoConversacion => ({ ...estadoInicial(), preguntaAbierta: { tipo: "dato", clave } as EstadoConversacion["preguntaAbierta"] });
    if (clasificar("$1.500.000", conDato("renta"), UF).datos.renta !== 1_500_000) F("§9 · «$1.500.000» del campo guiado no se lee como renta");
    if (clasificar("$1.200.000", conDato("renta2"), UF).datos.renta2 !== 1_200_000) F("§9 · «$1.200.000» del campo guiado no se lee como segunda renta");
    if (clasificar("UF 850", conDato("pie"), UF).datos.pieUF !== 850) F("§9 · «UF 850» del campo guiado no se lee como pie");
    if (clasificar("$30.000.000", conDato("pie"), UF).datos.pieUF == null) F("§9 · «$30.000.000» del campo guiado no se lee como pie");
    if (clasificar("$150.000", conDato("deudas"), UF).datos.deudasCLP !== 150_000) F("§9 · «$150.000» del campo guiado no se lee como deudas");
    // 9c-bis · LOS MONTOS DE LA RONDA 4 (clientes simulados, 04-dic-2026): sin crédito no hay preaprobación, la cifra que Franco dijo no es
    // una preaprobación nueva (la tarjeta crecía turno a turno), un monto negado no es dato, y «ella gana» con la compra complementada es la
    // segunda renta.
    {
      const sinCred = clasificar("tengo 80 palos para invertir, no voy a pedir credito por ahora", estadoInicial(), UF);
      if (sinCred.datos.preaprobadoUF != null || sinCred.datos.pieUF == null || !sinCred.temas?.includes("contado")) F("§9 · «no voy a pedir crédito» se lee como preaprobación, o pierde el monto como pie, o no dice que calcula con crédito");
      if (clasificar("no voy a pedir un credito de 3.000 UF", estadoInicial(), UF).datos.preaprobadoUF != null) F("§9 · un crédito negado con su monto se lee como preaprobación");
      if (clasificar("la preaprobacion de UF 3.710 que me dices", { ...estadoInicial(), cifras: [3710] }, UF).datos.preaprobadoUF != null) F("§9 · la cifra de la tarjeta que Franco acaba de mostrar vuelve como preaprobación nueva");
      if (clasificar("me preaprobaron un crédito por UF 4.000", estadoInicial(), UF).datos.preaprobadoUF !== 4000) F("§9 · una preaprobación de verdad ya no se lee");
      const e2 = estadoInicial(); (e2.perfil as Record<string, unknown>).compra = { valor: "dos", fuente: "dicho" };
      if (clasificar("ella gana 1,2 millones", e2, UF).datos.renta2 !== 1_200_000) F("§9 · «ella gana 1,2 millones» con la compra complementada no es la segunda renta");
      if (clasificar("no tengo 40 millones de pie", estadoInicial(), UF).datos.pieUF != null) F("§9 · un monto negado se lee como dato");
      // Ronda 5: un porcentaje no es un monto; una cláusula sin palabra no pisa el dato que el mismo mensaje ya dio; «no entiendo» no
      // corrige; «hasta 4.540» con «deptos» es el tope y no el pie; un depto de ejemplo no es la renta.
      const conR = (clave: string, extra: Partial<EstadoConversacion> = {}): EstadoConversacion => ({ ...conDato(clave), ...extra });
      if (clasificar("filtrame por cap rate sobre 5%", conR("deudas"), UF).datos.deudasCLP != null) F("§9 · «sobre 5%» se lee como un monto de deudas");
      if (clasificar("80 millones para el pie. pero filtra por cap rate sobre 5%", conR("pie"), UF).datos.pieUF !== Math.round(80_000_000 / UF)) F("§9 · «5%» pisa el pie de 80 millones");
      const r679 = clasificar("4.500.000 liquido. pero contesta lo del cap rate de esos 679", conR("renta"), UF);
      if (r679.datos.renta !== 4_500_000 || !r679.duda) F("§9 · un número sin palabra en otra cláusula pisa la renta del mismo mensaje, o se pierde la pregunta");
      const ePie = conR("pie"); (ePie.perfil as Record<string, unknown>).pie = { valor: 603, fuente: "dicho" };
      const noEnt = clasificar("no entiendo, antes me dijiste 2.740 y ahora 1.917", { ...ePie, ultimoDato: "pie" } as EstadoConversacion, UF);
      if (noEnt.datos.pieUF != null || noEnt.corrige?.length) F("§9 · «no entiendo, antes me dijiste…» se lee como una corrección del pie");
      const hasta = clasificar("muestrame los deptos hasta 4.540 nomas", estadoInicial(), UF);
      if (hasta.filtro?.maxUF !== 4540 || hasta.datos.pieUF != null) F("§9 · «los deptos hasta 4.540» no es el tope de precio, o queda como pie");
      if (clasificar("el 2% del precio es harto no? en un depto de 100 palos serian 2 palos", conR("renta"), UF).datos.renta != null) F("§9 · un depto de ejemplo se lee como la renta");
      const eUlt = { ...estadoInicial(), ultimoDato: "pie" } as EstadoConversacion; (eUlt.perfil as Record<string, unknown>).pie = { valor: 603, fuente: "dicho" };
      if (clasificar("no entiendo, 2.740", eUlt, UF).datos.pieUF != null) F("§9 · «no entiendo, 2.740» se lee como una corrección del pie");
      // Ronda 6: «2 deptos arrendados y 80 palos para el 3ro» da el pie, y «ya ok, me convenciste jaja» no es una duda.
      const r6a = clasificar("4.500.000 liquido. ya tengo 2 deptos arrendados y 80 palos para el 3ro", conR("renta"), UF);
      if (r6a.datos.renta !== 4_500_000 || r6a.datos.pieUF !== Math.round(80_000_000 / UF)) F("§9 · «2 deptos … y 80 palos» no deja la renta y el pie");
      if (clasificar("tengo 2 deptos arrendados con 80 palos de pie", conR("pie"), UF).datos.pieUF !== Math.round(80_000_000 / UF)) F("§9 · «2 deptos» se lee como un monto");
      if (clasificar("ya ok, me convenciste jaja. unos 2.800.000 liquidos al mes", conR("renta"), UF).duda) F("§9 · «ya ok, me convenciste jaja» se va a la duda");
      if (!clasificar("¿la firma de la orden cuesta algo?", estadoInicial(), UF).temas?.includes("firma_costo")) F("§9 · «¿la firma cuesta algo?» no lo contesta el código");
      // La tarjeta: con el pie como límite, el préstamo es el precio menos el pie (la tarjeta decía UF 2.740 para deptos de hasta UF 2.520).
      const tPie = calcularTope({ rentaCLP: 3_000_000, pieUF: 603, tipoRenta: "contrato" }, { tasaPct: 4.1, uf: UF });
      if (!tPie || tPie.limita !== "pie" || tPie.creditoUF == null || tPie.creditoUF > tPie.uf - 603 + 10) F(`§9 · la tarjeta dice un préstamo mayor que el precio menos el pie (${tPie?.creditoUF} para deptos de hasta UF ${tPie?.uf})`);
    }
    if (!/export const textoDelMonto = \(valor: string, unidad: "\$" \| "UF" \| null\): string => \(unidad === "UF" \? `UF \$\{valor\}` : unidad === "\$" \? `\$\$\{valor\}` : valor\);/.test(cvT)) F("§9 · el campo guiado no manda «$1.500.000» / «UF 850»");

    // 9d · EL TECLADO (punto 10) y LA FRANJA DE CHROME (punto 11).
    if (!/const enfocarMonto = !cv\.revelando && opsVisibles\.length === 0 && !!campoVisible && !!MONTO_GUIADO\[campoVisible\];/.test(asT) || !/enfocar=\{enfocarMonto && chatAbierto\}/.test(asT)) F("§9 · el teclado se abre solo fuera de una pregunta de monto, o con opciones");
    if (/autoFocus/.test(cvT) || (cvT.match(/\.focus\(/g) ?? []).length !== 3) F("§9 · el campo de la conversación se enfoca solo donde no debe");
    if (!/onTouchMove=\{conversa \? cerrarTeclado : undefined\}/.test(asT)) F("§9 · arrastrar la conversación no cierra el teclado");
    if (!/document\.addEventListener\("pointerdown", alTocar, true\)/.test(asT) || !/t\.closest\("input, textarea, button, a, label, \[role=button\], \.as-compositor"\)/.test(asT)) F("§9 · tocar fuera del campo no cierra el teclado");
    if (!/if \(a && a\.tagName === "INPUT" && !a\.value\) a\.blur\(\);/.test(asT) || !/const hayOpciones = conversa && !cv\.revelando && \(cv\.opciones\.length > 0\);/.test(asT)) F("§9 · el teclado no se cierra cuando Franco muestra opciones");
    if (!/useEffect\(\(\) => \{ if \(!esPC && vista !== "chat"\) cerrarTeclado\(\); \}, \[esPC, vista\]\);/.test(asT)) F("§9 · el teclado no se cierra cuando el chat se pliega al mapa");
    const tocar = cuerpoDe(asT, "const tocarConversa = (o: Opcion) =>");
    if (!/cerrarTeclado\(\);/.test(tocar)) F("§9 · tocar una opción no cierra el teclado");
    const efTeclado = asT.slice(asT.indexOf("const vv = typeof window !== \"undefined\" ? window.visualViewport : null;"), asT.indexOf("}, [chatAbierto]);"));
    if (!/hilo\.scrollTop = Math\.max\(0, hilo\.scrollHeight - hilo\.clientHeight - desdeAbajo\);/.test(efTeclado) || /scrollTop = hilo\.scrollHeight;/.test(efTeclado)) F("§9 · al abrir o cerrar el teclado la conversación salta");
    // ⚠ ACTA 19-dic-2026 (paso 6, parte F): las marcas se mudaron a autollenado.ts, compartidas con Mi perfil; se leen de ahí.
    const autoT = sinComentarios(leer("src/lib/asesoria/autollenado.ts"));
    if (!/export const SIN_AUTOLLENADO = \{ autoComplete: "off",/.test(autoT) || !/"aria-autocomplete": "none"/.test(autoT) || !/"data-form-type": "other"/.test(autoT) || !/import \{ SIN_AUTOLLENADO \} from "@\/lib\/asesoria\/autollenado";/.test(cvT) || (cvT.match(/\{\.\.\.SIN_AUTOLLENADO\}/g) ?? []).length !== 2 || /<form/.test(cvT)) F("§9 · los campos de la conversación invitan al autollenado (o van en un <form>)");

    // 9e · «VER ESTE DEPTO» ES UN BOTÓN (punto 7) y los 3 COMPACTOS (punto 8).
    if (!/if \(o\.id\.startsWith\("ver:"\)\) \{ const pin = p\.comprar\.find\(\(x\) => x\.avisoId === o\.id\.slice\(4\)\); if \(pin\) \{ verDepto\(pin\); return; \} \}/.test(tocar)) F("§9 · «Ver este depto» en la conversación no lo abre la pantalla (gasta un análisis)");
    if (!/else if \(c\.tipo === "activo"\) \{ const i = estado\.mirando\.tres\.indexOf\(c\.id\); if \(i >= 0\) mostrarTarjeta\(i\); \}/.test(aplicar9) || !/else if \(c\.tipo === "volver"\) \{ setVistaFranco\(null\);/.test(aplicar9)) F("§9 · la pantalla no aplica «activo» o «volver»");
    if (!validarComando({ tipo: "volver" }) || !validarComando({ tipo: "activo", id: "nu-05" }) || validarComando({ tipo: "activo", id: 5 }) || validarComando({ tipo: "activo", id: "x".repeat(81) })) F("§9 · la pantalla no valida «volver» o «activo»");
    for (const [id, pl] of Object.entries(PLANTILLAS)) (pl as { variantes: ReadonlyArray<(d: Record<string, unknown>) => string> }).variantes.forEach((fn) => { const t = fn({ ...muestraDatos(), n: 2 }); if (/te lo abro|lo abro\b|te abro/i.test(t)) F(`§9 · ${id} dice que Franco abre el depto: «${t}»`); });
    if (!/conversa\s*\? <TarjetaTresCompacta key=\{pin\.avisoId\}/.test(asT)) F("§9 · en el teléfono, los 3 de la conversación no usan la tarjeta compacta");
    if (!/\.as-tc-foto \{[^}]*width: 76px; height: 76px;/.test(css) || !/\.as-tc-ver \{ min-height: 44px; height: 44px; \}/.test(css) || !/\.as-tc \{[^}]*width: 318px;/.test(css)) F("§9 · la tarjeta compacta no es la de la lámina 07b (foto de 76 px, botón de 44 px)");

    // 9f · EL CHAT EN LOS PREVIEWS (punto 12): todos en Preview con la variable; producción por la lista, aunque la carguen ahí.
    const prueba = { habilitada: true, prueba: true };
    if (JSON.stringify(accesoDeEntorno({ NODE_ENV: "production", VERCEL_ENV: "preview", ASESORIA_PREVIEW: "todos" })) !== JSON.stringify(prueba)) F("§9 · el preview con ASESORIA_PREVIEW=todos no muestra el chat");
    if (accesoDeEntorno({ NODE_ENV: "production", VERCEL_ENV: "production", ASESORIA_PREVIEW: "todos" }) !== null) F("§9 · producción abre el chat a todos con la variable del preview");
    if (accesoDeEntorno({ NODE_ENV: "production", VERCEL_ENV: "preview" }) !== null || accesoDeEntorno({ NODE_ENV: "production", VERCEL_ENV: "preview", ASESORIA_PREVIEW: "si" }) !== null) F("§9 · el preview abre el chat sin la variable");
    if (accesoDeEntorno({ NODE_ENV: "production", ASESORIA_LOCAL: "todos" }) !== null) F("§9 · ASESORIA_LOCAL vale fuera de next dev");
    const srvAcceso = sinComentarios(leer("src/lib/asesoria/acceso-servidor.ts"));
    const fnAcceso = srvAcceso.slice(srvAcceso.indexOf("export async function accesoAsesoriaDe("));
    // 9g · ABRIR UN DEPTO (revisión del preview, 04-dic, punto 3): el análisis que sale bien en el mapa (desde la tarjeta o desde los 3) se
    // anota y la conversación recibe «abrio» (lo que Franco dice lo fija P15). Solo con el análisis hecho: sin cuenta o sin análisis, el
    // camino de siempre. El aviso se borra recién con la respuesta guardada y sobrevive a la ida al informe.
    const mem = new Map<string, string>();
    const alm = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
    if (anotarAbrio(alm, "nu-01") || mem.has(CLAVE_ABRIO)) F("§9 · se anota un depto abierto sin conversación empezada");
    mem.set(CLAVE_CONVERSACION, JSON.stringify({ estado: estadoInicial(), hilo: [] }));
    if (!anotarAbrio(alm, "nu-01") || leerAbrio(alm) !== "nu-01") F("§9 · con la conversación empezada, el depto abierto no se anota");
    borrarAbrio(alm, "nu-02");
    if (leerAbrio(alm) !== "nu-01") F("§9 · borrar el aviso de otro depto se lleva el del abierto");
    borrarAbrio(alm, "nu-01");
    if (leerAbrio(alm) != null) F("§9 · el aviso del depto abierto no se borra tras la respuesta");
    const exT = sinComentarios(leer("src/app/explorar/explorar-cliente.tsx"));
    const exito = exT.slice(exT.indexOf("if (res.ok && d.id) {"), exT.indexOf("return;", exT.indexOf("if (res.ok && d.id) {")));
    if (!/if \(anotarAbrio\(typeof window === "undefined" \? null : window\.sessionStorage, it\.avisoId\)\) setAbrioAsesoria\(\{ id: it\.avisoId, t: Date\.now\(\) \}\);/.test(exito)) F("§9 · abrir un depto (el análisis que salió) no le avisa a la conversación");
    if ((exT.match(/anotarAbrio\(/g) ?? []).length !== 1) F("§9 · se avisa «abrió» fuera del análisis que salió (sin cuenta o sin análisis Franco no debe enterarse de nada)");
    const tagAsesoria = exT.slice(exT.indexOf("<Asesoria"), exT.indexOf("/>", exT.indexOf("<Asesoria")));
    if (!/\n\s*abrio=\{abrioAsesoria\}\r?\n/.test(tagAsesoria)) F("§9 · el mapa no le pasa a la asesoría el depto abierto");
    if (!/const id = leerAbrio\(almacen\(\)\);[^]*?void cv\.enviar\(\{ tipo: "abrio", id \}, \{ creditos: p\.sinCuenta \? null : p\.creditos \?\? null \}\)\.then\(\(ok\) => \{ if \(ok\) borrarAbrio\(almacen\(\), id\);/.test(asT)) F("§9 · la conversación no recibe el depto abierto o borra el aviso sin la respuesta");
    if (!/\}, \[conversa, cv\.estado, cv\.enviando, p\.abrio, p\.firmo\]\);/.test(asT)) F("§9 · el aviso del depto abierto no se revisa cuando llega o al volver");
    if (!/return true;\s*\} catch \{[^]*?return false;\s*\} finally/.test(cvT)) F("§9 · enviar no dice si la respuesta quedó guardada");

    // 9h · EL MONTO EN IPHONE (revisión del preview, 04-dic, punto 4): iOS no abre el teclado sin un toque; en iPhone y iPad (Safari y Chrome)
    // el campo no se enfoca solo, para que no quede un cursor sin teclado. En Android y en el computador, sí.
    const UA = {
      safariIphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
      chromeIphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1",
      ipad: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
      android: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
    };
    if (!sinTecladoSinToque({ userAgent: UA.safariIphone, maxTouchPoints: 5 }) || !sinTecladoSinToque({ userAgent: UA.chromeIphone, maxTouchPoints: 5 }) || !sinTecladoSinToque({ userAgent: UA.ipad, maxTouchPoints: 5 })) F("§9 · en iPhone o iPad el monto se enfoca solo y queda un cursor sin teclado");
    if (sinTecladoSinToque({ userAgent: UA.android, maxTouchPoints: 5 }) || sinTecladoSinToque({ userAgent: UA.ipad, maxTouchPoints: 0 })) F("§9 · en Android o en el computador el monto ya no se enfoca solo");
    if (!/useEffect\(\(\) => \{ if \(enfocar && !sinTecladoSinToque\(navigator\)\) el\.current\?\.focus\(\{ preventScroll: true \}\); \}, \[enfocar, campo\]\);/.test(cvT) || (cvT.match(/\.focus\(\{ preventScroll: true \}\)/g) ?? []).length !== 1) F("§9 · el campo del monto se enfoca solo sin mirar si es iPhone");

    if (!/const deEntorno = accesoDeEntorno\(\{[^}]*VERCEL_ENV: process\.env\.VERCEL_ENV[^}]*ASESORIA_PREVIEW: process\.env\.ASESORIA_PREVIEW \}\);\s*if \(deEntorno\) return deEntorno;/.test(fnAcceso) || fnAcceso.indexOf("accesoDeEntorno(") > fnAcceso.indexOf("estadoAsesoria()")) F("§9 · el servidor no consulta el entorno antes de la lista");

    // ── §10 · LAS DOS PUERTAS DE UN DEPTO (04-dic-2026, láminas 07c y B; encargo de Fabrizio) ──
    // 10a · los nombres y las notas: «Ver este depto» dice lo que cuesta con lo que le queda; «Invertir con Franco», que no tiene costo.
    if (INVERTIR_CON_FRANCO !== "Invertir con Franco" || VER_ESTE_DEPTO !== "Ver este depto" || NOTA_INVERTIR !== "Sin costo · firmas la orden") F("§10 · las puertas no se llaman como en la lámina 07c");
    const notas: Array<[Parameters<typeof notaVer>[0], string]> = [
      [{ cuenta: false, creditos: null }, "1 crédito · el primero es gratis"], [{ cuenta: true, creditos: 3 }, "1 crédito · te quedan 3"],
      [{ cuenta: true, creditos: 1 }, "1 crédito · te queda 1"], [{ cuenta: true, creditos: 0 }, "1 crédito · lo compras al verlo"], [{ cuenta: true, creditos: null }, "1 crédito"],
    ];
    for (const [q, t] of notas) if (notaVer(q) !== t) F(`§10 · la nota de «Ver este depto» con ${JSON.stringify(q)} dice «${notaVer(q)}», no «${t}»`);
    // 10b · un solo nombre: la tarjeta del mapa y la franja dicen «Invertir con Franco», y nada que vea la persona dice lo de antes.
    if (INVIERTE_COPY.boton !== INVERTIR_CON_FRANCO) F("§10 · el botón de la tarjeta y de la franja no dice «Invertir con Franco»");
    for (const pl of ["avanzar_usado", "ofrece_invertir", "listo_mis_deptos", "dos_puertas", "proponer_5"] as const) {
      const vs = (PLANTILLAS[pl] as { variantes: ReadonlyArray<(d: Record<string, unknown>) => string> }).variantes;
      for (const fn of vs) for (const s of ["si", "ya", "fuera", "maximo", "otro"]) { const t = fn({ ...muestraDatos(), n: 2, ref: "el 2", sumado: s, cuenta: true }); if (/quiero avanzar|sumarlo a|sumar a mis/i.test(t)) F(`§10 · ${pl} usa el nombre viejo de la puerta: «${t}»`); }
    }
    // 10c · la firma llega a la conversación por la pestaña, como el depto abierto: sin conversación no se anota; se borra con la respuesta.
    const mf = new Map<string, string>();
    const almF = { getItem: (k: string) => mf.get(k) ?? null, setItem: (k: string, v: string) => void mf.set(k, v), removeItem: (k: string) => void mf.delete(k) };
    if (anotarFirmo(almF, "nu-02", "si") || mf.has(CLAVE_FIRMO)) F("§10 · se anota una firma sin conversación empezada");
    mf.set(CLAVE_CONVERSACION, JSON.stringify({ estado: estadoInicial(), hilo: [] }));
    if (!anotarFirmo(almF, "nu-02", "maximo") || JSON.stringify(leerFirmo(almF)) !== JSON.stringify({ id: "nu-02", sumado: "maximo" })) F("§10 · con la conversación empezada, la firma no se anota con lo que pasó con Mis deptos");
    borrarFirmo(almF, "nu-03");
    if (leerFirmo(almF)?.id !== "nu-02") F("§10 · borrar la firma de otro depto se lleva la del firmado");
    borrarFirmo(almF, "nu-02");
    if (leerFirmo(almF) != null) F("§10 · la firma no se borra tras la respuesta");
    const iFirmo = asT.indexOf("const f = leerFirmo(almacen());");
    if (iFirmo < 0 || iFirmo > asT.indexOf("const id = leerAbrio(almacen());") || !/void cv\.enviar\(\{ tipo: "firma", id: f\.id, sumado: f\.sumado \}, \{ creditos: p\.sinCuenta \? null : p\.creditos \?\? null \}\)\.then\(\(ok\) => \{ if \(ok\) borrarFirmo\(almacen\(\), f\.id\);[^]*?\}\);\s*return;/.test(asT)) F("§10 · la conversación no recibe la firma antes del depto abierto, o la borra sin la respuesta");
    // 10d · ya firmó ese depto: al abrirse sus detalles Franco no vuelve a ofrecer invertir (ya lo dijo en una línea).
    const eF = estadoInicial();
    eF.mirando.firmados = ["nu-01"];
    const rF = decidir(eF, { tipo: "abrio", id: "nu-01" }, ctx);
    if (rF.decision.partes.length > 0 || rF.estado.propuestas[5] !== "si" || rF.estado.mirando.deptoAbierto !== "nu-01") F("§10 · abrir un depto ya firmado vuelve a ofrecer «Invertir con Franco»");
    // 10e · la pantalla: «Invertir con Franco» tocado abre la hoja (la cuenta primero si no hay), y las dos puertas van lado a lado con su nota.
    const ramaFirma = aplicar.slice(aplicar.indexOf('c.hoja === "firma"'), aplicar.indexOf('c.hoja === "cuenta"'));
    if (!/else if \(c\.tipo === "hoja" && c\.hoja === "firma" && c\.id\) \{\s*const pin = p\.comprar\.find\(\(x\) => x\.avisoId === c\.id\);\s*if \(pin\) p\.alInvertir\(\{ pin,/.test(aplicar) || !ramaFirma) F("§10 · «Invertir con Franco» tocado en la conversación no abre la hoja de ese depto");
    const fila = asT.slice(asT.indexOf("function FilaOpciones("), asT.indexOf("function", asT.indexOf("function FilaOpciones(") + 10));
    if (!/const conNota = ops\.filter\(\(o\) => o\.nota\);\s*if \(conNota\.length >= 2\)/.test(fila) || !/data-asesoria="puertas"/.test(fila) || !/<span className="as-puerta-nota">\{o\.nota\}<\/span>/.test(fila) || !/data-negra=\{i === 0 \? "1" : undefined\}/.test(fila)) F("§10 · las dos puertas no van lado a lado con su nota (la primera negra)");
    // ⚠ ACTA 06-dic-2026 (encargo de Fabrizio, punto 2): las dos puertas, una vez. Lo que la tarjeta ya muestra no se repite bajo el
    // mensaje: en el computador la tarjeta de los 3 trae las dos; en el teléfono la compacta trae «Ver este depto», y la fila deja
    // «Invertir con Franco». Reemplaza la guarda que exigía las dos puertas en la fila de los 3 compactos.
    // 23 · la regla, en la función pura y en su cableado.
    {
      const ops = [{ id: "ver:a", texto: VER_ESTE_DEPTO, nota: "x" }, { id: "avanzar:a", texto: INVERTIR_CON_FRANCO, nota: NOTA_INVERTIR }, { id: "ver:b", texto: VER_ESTE_DEPTO }, { id: "no", texto: "Seguir mirando" }];
      const ids = (o: ReadonlyArray<{ id: string }>) => o.map((x) => x.id).join();
      if (ids(sinPuertasRepetidas(ops, { conPuertas: ["a"], conVer: [] })) !== "ver:b,no") F("§23 · con la tarjeta y sus dos puertas a la vista, las puertas se repiten bajo el mensaje");
      if (ids(sinPuertasRepetidas(ops, { conPuertas: [], conVer: ["a"] })) !== "avanzar:a,ver:b,no") F("§23 · con la tarjeta compacta («Ver este depto») a la vista, la fila repite «Ver este depto» o pierde «Invertir con Franco»");
      if (ids(sinPuertasRepetidas(ops, { conPuertas: [], conVer: [] })) !== "ver:a,avanzar:a,ver:b,no") F("§23 · sin tarjeta a la vista, se pierden puertas");
      const calc = asT.slice(asT.indexOf("const opsVisibles ="), asT.indexOf("const campoVisible ="));
      // ⚠ ACTA 06-dic-2026 (lámina 11b, sugerencias de preguntas): en el teléfono la tarjeta compacta también lleva las dos puertas, así que
      // las dos salen de la fila en el computador y en el teléfono.
      if (!/conPuertas: verTres && conversa \? pinesTres\.map\(\(x\) => x\.avisoId\) : \[\],\s*conVer: \[\],/.test(calc)) F("§23 · la pantalla no le dice a sinPuertasRepetidas qué tarjetas están a la vista (los 3 con sus dos puertas, en el computador y en el teléfono)");
      const compacta = asT.slice(asT.indexOf("? <TarjetaTresCompacta"), asT.indexOf("/>", asT.indexOf("? <TarjetaTresCompacta")));
      if (!/alInvertir=\{\(\) => tocarConversa\(\{ id: `avanzar:\$\{pin\.avisoId\}`, texto: INVERTIR_CON_FRANCO \}\)\}/.test(compacta)) F("§23 · en el teléfono, la tarjeta compacta de la conversación no lleva «Invertir con Franco» (lámina 11b)");
      const barraTres = asT.slice(asT.indexOf('className="as-barra as-barra-tres"'), asT.indexOf("</div>", asT.indexOf('className="as-barra as-barra-tres"') + 200) + 400);
      // ⚠ ACTA (09-dic-2026, corrección de la tanda 1 a mediodía, lámina 14: Franco es el círculo). La barra de los 3 salió (la fila de opciones que llevaba
      // también): las opciones de la conversación viven solo en el chat abierto, y siguen pasando por sinPuertasRepetidas.
      if (asT.includes("as-barra-tres") || !/<FilaOpciones ops=\{opsVisibles\} primeraNegra alElegir=\{tocarConversa\} oculta=\{ocultarOpciones\} \/>/.test(asT) || /FilaOpciones ops=\{opsConversa/.test(asT)) F("§23 · una fila de opciones de la conversación no pasa por sinPuertasRepetidas");
    }
    if (!/\.as-puerta \+ \.as-puerta \{ flex: 1\.25; \}/.test(css) || !/\.as-puerta-b \{ min-height: 48px;/.test(css) || !/\.as-puerta-b\[data-negra="1"\] \{[^}]*background: var\(--as-tinta\);/.test(css)) F("§10 · las puertas no son las de la lámina 07c (1 : 1,25, 48 px, la primera llena)");
    // 10f · la hoja de la firma (lámina B): los cuatro campos obligatorios, la orden leída hasta el final antes de firmar, y cabe entera.
    const okFirma = { avisoId: "nu-01", nombres: "Ana", apellidos: "Pérez", rut: "12.345.678-5", whatsapp: "+56 9 1234 5678", acepto: true, leyoHastaElFinal: true, version: VERSION_ORDEN };
    if (!validarFirmaChat(okFirma).ok) F("§10 · la hoja no acepta una firma completa");
    for (const k of ["nombres", "apellidos", "rut", "whatsapp"] as const) if (validarFirmaChat({ ...okFirma, [k]: "" }).ok) F(`§10 · la hoja firma sin ${k}`);
    const hf = sinComentarios(leer("src/app/explorar/asesoria/hoja-firma.tsx"));
    const cuerpoFirmar = hf.slice(hf.indexOf("async function firmar("), hf.indexOf("const cargando ="));
    const iLeyo = cuerpoFirmar.indexOf("if (!leyo) {");
    if (iLeyo < 0 || iLeyo > cuerpoFirmar.indexOf("await fetch(URL_FIRMAR_DEPTO") || !/if \(!leyo\) \{\s*setVerOrden\(true\);\s*setError\(H\.leeHastaElFinal\);/.test(cuerpoFirmar) || cuerpoFirmar.indexOf("validarFirmaChat(pedido)") > iLeyo) F("§10 · la hoja firma sin la orden leída hasta el final (o antes de validar los cuatro campos)");
    if (!/el\.scrollTop \+ el\.clientHeight >= el\.scrollHeight - 4\) setLeyo\(true\)/.test(hf)) F("§10 · «leída hasta el final» no mira el final de la orden");
    if (HOJA_FIRMA_COPY.firmar !== "Firmar y seguir" || HOJA_FIRMA_COPY.ahoraNo !== "Ahora no" || HOJA_FIRMA_COPY.rutPlaceholder !== "Ejemplo: 12.345.678-9" || HOJA_FIRMA_COPY.whatsappPlaceholder !== "Ejemplo: +56 9 1234 5678") F("§10 · la hoja no dice lo de la lámina B");
    if (/gestion/i.test(Object.values(HOJA_FIRMA_COPY).join(" ")) || !/Para invertir en este depto con Franco me faltan tu firma/.test(HOJA_FIRMA_COPY.franco)) F("§10 · la hoja de la firma dice «gestionar» en vez de las palabras de la lámina B");
    if (!/Se abre una hoja: «\$\{HOJA_FIRMA_COPY\.franco\}»/.test(leer("scripts/eval/franco-conversa/simulados.ts"))) F("§10 · el simulador no muestra la hoja de la firma con su texto real");
    if (!/\.as-firma-hoja \{[^}]*flex-direction: column;[^}]*max-height: calc\(100dvh - 24px\);/.test(css) || !/\.as-firma-scroll \{[^}]*min-height: 0; overflow-y: auto;/.test(css) || !/\.as-firma-campo input \{[^}]*height: 48px;/.test(css) || !/\.as-firma-no \{ min-height: 44px;/.test(css)) F("§10 · la hoja no cabe entera (scroll adentro, botón a la vista) o sus campos no miden 48 px");
    // 10g · la ruta: sin acceso, 404; ya firmado, solo suma; sin el perfil de la asesoría, el otro camino.
    const rutaFirma = sinComentarios(leer("src/app/api/invierte-v2/firmar-depto/route.ts"));
    if (!/if \(b\?\.soloSumar === true\) \{\s*if \(!\(await ordenVigenteDe\(admin, user\.id\)\)\) return NextResponse\.json\(\{ error: "sin-orden" \}, \{ status: 409 \}\);/.test(rutaFirma) || !/if \(!perfil\) return NextResponse\.json\(\{ error: "sin-perfil" \}, \{ status: 409 \}\);/.test(rutaFirma) || rutaFirma.indexOf("validarFirmaChat(") > rutaFirma.indexOf("firmar(")) F("§10 · la ruta de la firma suma sin orden, firma sin el perfil o sin validar");
    // 10h · el mapa: un solo camino (`invertirCon`) desde la tarjeta, la conversación y la vuelta de la cuenta; al firmar, la conversación se
    // entera y los detalles se abren (analizar, sin costo con la orden), salvo el máximo; sin cuenta, la cuenta con el motivo «invertir».
    const tagAs = exT.slice(exT.indexOf("<Asesoria"), exT.indexOf("/>", exT.indexOf("<Asesoria")));
    if (!/alInvertir=\{\(r\) => \{ if \(sinCuenta\) \{ void import\("\.\/asesoria\/hoja-cuenta"\); setCuentaDepto\(\{ \.\.\.r, motivo: "invertir" \}\); \} else invertirCon\(r\.pin\); \}\}/.test(tagAs) || !/\n\s*firmo=\{firmoAsesoria\}\r?\n/.test(tagAs)) F("§10 · la conversación no abre «Invertir con Franco» (sin cuenta, la cuenta primero) o no se entera de la firma");
    if ((exT.match(/setFirmaDepto\(it\)/g) ?? []).length !== 1 || !/if \(it && v\.motivo === "invertir"\) invertirCon\(it\);/.test(exT) || !MOTIVOS_REGISTRO.includes("invertir")) F("§10 · la vuelta de la cuenta no sigue con la hoja de la firma de ese depto");
    const fnFirmo = exT.slice(exT.indexOf("function firmoDepto("), exT.indexOf("function pedirAnalisis("));
    if (!/setFirmaDepto\(null\);\s*if \(anotarFirmo\(typeof window === "undefined" \? null : window\.sessionStorage, it\.avisoId, sumado\)\) setFirmoAsesoria\(\{ id: it\.avisoId, t: Date\.now\(\) \}\);/.test(fnFirmo) || !/if \(sumado === "maximo"\) return;\s*void analizar\(it\);/.test(fnFirmo)) F("§10 · al firmar, la conversación no se entera o los detalles del depto no se abren");
    const hc = sinComentarios(leer("src/app/explorar/asesoria/hoja-cuenta.tsx"));
    if (!/pedido: \{ motivo: p\.motivo === "invertir" \? "invertir" : "ver", pin: p\.pin \}/.test(hc)) F("§10 · la cuenta nueva desde «Invertir con Franco» vuelve a «Ver este depto»");
    // 10i · la puerta 1 sin créditos: al volver pagado, el mismo depto se abre aunque sea uno de los 3 (no solo los del mapa filtrado).
    if (!/const it = universo\.find\(\(p\) => p\.avisoId === autoAnalizar\) \?\? porId\.get\(autoAnalizar\);/.test(exT) || !/if \(it && v\.motivo === "ver"\) \{ if \(cuenta\.saldo\.tipo === "sin"\) pedirAnalisis\(it\); else void analizar\(it\); \}/.test(exT)) F("§10 · al volver (pagado o con la cuenta nueva) no se abre el mismo depto");
    // 11 · EL LECTOR (05-dic-2026, encargo de Fabrizio «el modelo lee cada frase escrita, el código decide»). La ficha del modelo pasa por
    // el código: manda en lo que la persona dijo, las reglas siguen contestando lo que saben, y lo que contradice un dato se confirma.
    {
      const F0: Ficha = { intencion: "otra", datos: [], tipo_renta: null, compra: null, corrige: [], lugar: null, dormitorios: null, depto: null, eco: false, al_contado: false, pregunta: null };
      const fi = (x: Partial<Ficha>): Ficha => ({ ...F0, ...x });
      const conPerfil = (perfil: Record<string, number>, extra: Partial<EstadoConversacion> = {}): EstadoConversacion => ({ ...estadoInicial(), modo: "libre", perfil: Object.fromEntries(Object.entries(perfil).map(([k, v]) => [k, { valor: v, fuente: "dicho", turno: 1 }])) as EstadoConversacion["perfil"], ...extra });
      const lee = (texto: string, f: Ficha, e: EstadoConversacion) => clasificacionDeFicha(f, clasificar(texto, e, UF), e, UF, texto);
      // 11a · la ficha manda en los datos: «me tienes con 5 años y 679 mil» no es la renta; los valores buenos, con la corrección, sí.
      const e11a = conPerfil({ renta: 679_000, edad: 5, pie: 1929 });
      const t11a = "ya po, me tienes con 5 años y 679 mil de renta. muestrame el calculo con 36 años y 4.500.000";
      const c11a = lee(t11a, fi({ intencion: "corrige", datos: [{ clave: "renta", valor: 4_500_000, unidad: "pesos" }, { clave: "edad", valor: 36, unidad: "años" }], corrige: ["renta", "edad"] }), e11a);
      if (c11a.datos.renta !== 4_500_000 || c11a.datos.edad !== 36 || !c11a.corrige?.includes("renta") || c11a.confirmar) F("§11 · la ficha no manda en los datos (o no corrige lo que la persona dice que corrige)");
      if (Object.keys(lee("ya po, me tienes con 5 años y 679 mil de renta", fi({ intencion: "pregunta", pregunta: "¿por qué tengo esos datos?" }), e11a).datos).length) F("§11 · un monto que la ficha no da como dato sigue entrando por las reglas");
      // 11a-bis · MÍNIMO Y MÁXIMO (06-dic-2026, pasada de Fabrizio): «solo los de más de UF 1.980» se leía como tope. Las reglas leen el piso,
      // el techo y el rango, y mandan sobre el «tope_precio» de la ficha (el lector no conoce el piso).
      const rango = (t: string) => JSON.stringify(leerRangoPrecio(t, t.toLowerCase()));
      const casosRango: Array<[string, string]> = [
        ["solo los de más de UF 1.980", '{"minUF":1980}'], ["sobre 2.500 UF", '{"minUF":2500}'], ["desde UF 3.000", '{"minUF":3000}'], ["mínimo UF 2.000", '{"minUF":2000}'],
        ["hasta UF 4.000", '{"maxUF":4000}'], ["bajo 2.300 UF", '{"maxUF":2300}'], ["menos de 3.000 uf", '{"maxUF":3000}'], ["máximo UF 5.000", '{"maxUF":5000}'],
        ["entre UF 1.980 y UF 2.000", '{"minUF":1980,"maxUF":2000}'], ["que rindan más de 5%", "null"], ["más de 2 dormitorios", "null"],
      ];
      for (const [t, esp] of casosRango) if (rango(t) !== esp) F(`§11 · «${t}» se lee como ${rango(t)}, no ${esp}`);
      const cPiso = lee("solo los de más de UF 1.980", fi({ intencion: "pide_ver", datos: [{ clave: "tope_precio", valor: 1980, unidad: "uf" }] }), conPerfil({ renta: 2_000_000 }));
      if (cPiso.filtro?.minUF !== 1980 || cPiso.filtro?.maxUF != null) F("§11 · «más de UF 1.980» con la ficha que lo llama tope queda como máximo");
      if (clasificar("entre 2.000 y 3.000 UF", estadoInicial(), UF).filtro?.maxUF !== 3000) F("§11 · «entre 2.000 y 3.000 UF» se parte en dos y el segundo monto se pierde");
      // 11a-ter · COMUNA O ESTACIÓN (06-dic-2026, pasada de Fabrizio): con un nombre que es las dos cosas, «en X» y «en X cerca del metro»
      // son la comuna (la segunda, con el filtro de cerca de cualquier metro); la estación, solo con «metro X» o «estación X».
      for (const n of ["Ñuñoa", "La Cisterna", "San Miguel", "Quinta Normal", "Macul", "San Joaquín", "Pudahuel", "Cerrillos", "Conchalí"]) {
        const lc = buscarLugar(`en ${n}`)?.lugar, lm = buscarLugar(`en ${n} cerca del metro`)?.lugar, le = buscarLugar(`metro ${n}`)?.lugar, ls = buscarLugar(`la estación ${n}`)?.lugar;
        if (lc?.tipo !== "comuna" || lm?.tipo !== "comuna" || le?.tipo !== "estacion" || ls?.tipo !== "estacion") F(`§11 · «${n}» no distingue la comuna de la estación (en: ${lc?.tipo}, cerca del metro: ${lm?.tipo}, metro: ${le?.tipo}, estación: ${ls?.tipo})`);
      }
      if (!clasificar("en ñuñoa, cerca del metro", estadoInicial(), UF).filtro?.cercaMetro || clasificar("en ñuñoa", estadoInicial(), UF).filtro?.cercaMetro) F("§11 · «en Ñuñoa cerca del metro» no suma el filtro de metro (o «en Ñuñoa» lo suma)");
      const uMetro = [ctx.universo[0], { ...ctx.universo[0], id: "lejos-del-metro", lat: -33.70, lng: -70.95 }];
      const zTodos = medirZona(uMetro, null, null, {}, UF), zMetro = medirZona(uMetro, null, null, { cercaMetro: true }, UF);
      if (!(zMetro.convienen > 0 && zMetro.convienen < zTodos.convienen) || zMetro.mostrados.some((c) => metroCercano(c.lat, c.lng) == null)) F(`§11 · el filtro de cerca del metro no filtra (${zMetro.convienen} de ${zTodos.convienen})`);
      // 11b · un dato que contradice uno ya dado, sin decir que corrige: se confirma antes de cambiarlo (también la edad y las deudas).
      const c11b = lee("gano 2.500.000", fi({ intencion: "da_datos", datos: [{ clave: "renta", valor: 2_500_000, unidad: "pesos" }] }), conPerfil({ renta: 2_200_000, pie: 700 }, { ultimoDato: "pie" }));
      if (c11b.confirmar?.clave !== "renta" || c11b.confirmar.valor !== 2_500_000 || c11b.datos.renta != null) F("§11 · un dato que contradice otro ya dado cambia sin confirmar");
      if (lee("tengo 40", fi({ intencion: "da_datos", datos: [{ clave: "edad", valor: 40, unidad: "años" }] }), conPerfil({ edad: 34 }, { ultimoDato: "pie" })).confirmar?.clave !== "edad") F("§11 · la edad que contradice la anotada no se confirma");
      if (lee("2,4", fi({ intencion: "da_datos", datos: [{ clave: "renta", valor: 2_400_000, unidad: "pesos" }] }), conPerfil({ renta: 2_000_000 }, { ultimoDato: "renta" })).confirmar) F("§11 · la respuesta al dato que se acaba de dar se confirma como contradicción");
      // 11c · el lugar: sin lugar en la ficha el mapa no se mueve («el de Baquedano» es un depto); uno fuera de cobertura sale como fuera.
      if (lee("te pregunte por el de baquedano, cuanto me saldria al mes ese?", fi({ intencion: "pregunta", pregunta: "cuánto me saldría al mes" }), conPerfil({ renta: 2_000_000 })).lugar) F("§11 · el mapa se mueve con un lugar que la ficha no ve");
      if (!lee("y en Viña hay algo?", fi({ intencion: "pide_ver", lugar: "Viña del Mar", pregunta: "¿hay algo en Viña?" }), conPerfil({})).lugarFuera) F("§11 · un lugar fuera de cobertura de la ficha no sale como fuera");
      // 11d · lo que ya está en pantalla no se vuelve a aplicar (el modelo a veces copia los dormitorios filtrados).
      const e11d = conPerfil({ renta: 3_000_000 }); e11d.mirando = { ...e11d.mirando, filtro: { dormitorios: [2] } };
      if (lee("ehh tengo 34, pero el mapa me sale con 0", fi({ intencion: "da_datos", datos: [{ clave: "edad", valor: 34, unidad: "años" }], dormitorios: [2] }), e11d).filtro?.dormitorios) F("§11 · los dormitorios que ya están filtrados se vuelven a aplicar");
      // 11e · la pregunta: sin pregunta en la ficha no hay duda (el eco del préstamo); con una que el código no sabe, va a la duda.
      const c11e = lee("ya ok, 1.917 UF entonces. gracias", fi({ intencion: "acusa_recibo", eco: true }), conPerfil({ renta: 2_200_000, pie: 603 }, { cifras: [1917, 2520] }));
      if (c11e.duda || !c11e.eco || Object.keys(c11e.datos).length) F("§11 · el eco de la cifra de Franco va a la duda o queda como dato");
      // 11e-ter · la preaprobación la afirma la persona (ronda 12, apurado): una pregunta por el préstamo o la cifra que Franco dijo no lo son.
      const tope12 = { tipo: "estimado" as const, uf: 2520, limita: "renta" as const, plazo: 30 as const, supuestos: [], creditoUF: 1920 };
      const e12 = conPerfil({ renta: 2_200_000, pie: 603 }, { tope: tope12 as EstadoConversacion["tope"], ufDichas: [603, 1920, 2520] });
      const pre12 = (t: string, x: Partial<Ficha>) => lee(t, fi(x), e12).datos.preaprobadoUF;
      if (pre12("ya, y el banco presta 79 millones entonces? ok gracias", { intencion: "pregunta", pregunta: "¿el banco presta 79 millones?", datos: [{ clave: "preaprobacion", valor: 79_000_000, unidad: "pesos" }] }) != null) F("§11 · una pregunta por lo que presta el banco queda anotada como preaprobación");
      if (pre12("ya ok, 1.920 entonces", { intencion: "acusa_recibo", datos: [{ clave: "preaprobacion", valor: 1920, unidad: "uf" }] }) != null) F("§11 · repetir el crédito que Franco dijo queda anotado como preaprobación");
      if (pre12("me preaprobaron UF 1.500, cuanto me alcanza?", { intencion: "da_datos", pregunta: "¿cuánto me alcanza?", datos: [{ clave: "preaprobacion", valor: 1500, unidad: "uf" }] }) !== 1500) F("§11 · una preaprobación afirmada con una pregunta al lado no se anota");
      // 11e-quater · el crédito que la duda conoce es el de la tarjeta (ronda 12: decía 1.817, el tope menos el pie, contra 1.920 de la tarjeta).
      if (!variableDuda({ e: e12, despues: "", pregunta: "¿cuánto me prestan?" }).includes("le prestaría cerca de UF 1.920")) F("§11 · la duda calcula el crédito en vez de usar el de la tarjeta");
      // 11e-quinquies · lo largo se recorta por frases y no se pierde (ronda 12: una respuesta buena de más salía como «dejé tu pregunta
      // anotada»); dos frases por pregunta, hasta cuatro; y la duda no dice que anotó o corrigió un dato (lo anota el código).
      const largo3 = "El pie es la parte del precio que pones tú, cerca de UF 1.920 en este caso. El resto lo presta el banco. Al final vale lo que te apruebe.";
      if (frasesDe("Con UF 1.920 son $75.400.000. Bien.").length !== 2) F("§11 · frasesDe corta en los puntos de miles");
      if (!controlesDuda(largo3, "¿qué es el pie?").some((x) => x.startsWith(LARGO))) F("§11 · tres frases para una sola pregunta pasan los controles de la duda");
      if (controlesDuda(largo3, "¿qué es el pie? ¿y el dividendo? ¿y los gastos?").some((x) => x.startsWith(LARGO))) F("§11 · tres preguntas no admiten tres frases");
      if (recorteDuda(largo3, "¿qué es el pie?") !== "El pie es la parte del precio que pones tú, cerca de UF 1.920 en este caso. El resto lo presta el banco.") F("§11 · la respuesta larga no se recorta a sus dos primeras frases");
      if (!controlesDuda("Tu pie, que Franco ya tiene anotado, es de UF 1.085.", "¿cuánto es el pie?").length || !controlesDuda("Listo, corregí tu renta.", "¿y mi renta?").length) F("§11 · la duda puede decir que anotó o corrigió un dato");
      if (!controlesDuda("La renta es para saber cuánto te presta el banco. Volvamos a tu renta.", "¿para qué el sueldo?").length) F("§11 · la duda puede decir «Volvamos»");
      const tdS = sinComentarios(leer("src/lib/franco-conversa/turno-duda.ts"));
      // ACTA tanda 3b: el recorte corre con los mismos controles de la variable (un trozo recortado tampoco sale con una cifra calculada).
      if (!/fallas\.length && fallas\.every\(\(f\) => f\.startsWith\(LARGO\)\) \? recorteDuda\(json\.respuesta, p\.pregunta, p\.controles \? \{\} : \{ variable: p\.variable, md: p\.md \}\)/.test(tdS) || !/fija = p\.sinRespuesta \?\? DUDA_SIN_RESPUESTA/.test(tdS) || !/const respuesta = fallas\.length \? fija : recorte \|\| json\.respuesta;/.test(tdS)) F("§11 · la duda que solo falla por largo no se recorta antes de perderse");
      // 11e-sexies · la segunda decisión, la del dato que entendió la duda, no borra la pregunta del guion (ronda 12: «q es el pie
      // exactamente?» y después «tengo UF 964 de pie» quedaban sin la pregunta siguiente). Sin la marca, se borra como «recién hecha».
      const e12d: EstadoConversacion = { ...conPerfil({ renta: 2_200_000 }), modo: "guion", preguntaAbierta: { tipo: "dato", clave: "pie" }, turno: 3, preguntoEn: { clave: "pie", turno: 3 } };
      e12d.perfil = { ...e12d.perfil, compra: { valor: "solo", fuente: "dicho", turno: 1 }, experiencia: { valor: "primera", fuente: "dicho", turno: 1 }, tipoRenta: { valor: "contrato", fuente: "dicho", turno: 1 } } as EstadoConversacion["perfil"];
      const trasD = decidir(e12d, { tipo: "dice", texto: "tengo 34 años" }, { ...ctx, trasDuda: true }).decision.partes;
      if (!trasD.some((x) => x.p === "guion")) F("§11 · tras la respuesta de la duda, la pregunta del guion se pierde");
      // 11e-septies · la cuenta creada desde «Avísame» se dice, con una salida, y sin los botones viejos (ronda 12, sin-pie).
      const eAv: EstadoConversacion = { ...conPerfil({ renta: 900_000, pie: 0 }), preguntaAbierta: { tipo: "aviso" }, opciones: [{ id: "cuenta:aviso", texto: "Crear mi cuenta" }, { id: "seguir", texto: "Seguir mirando" }] };
      const rAv = decidir(eAv, { tipo: "cuenta" }, ctx);
      if (!rAv.decision.partes.some((x) => x.p === "cuenta_lista") || rAv.decision.opciones.some((o) => o.id === "cuenta:aviso")) F("§11 · crear la cuenta desde «Avísame» no se dice o deja «Crear mi cuenta» a la vista");
      // 11e-octies · quien no quiere dar datos queda en modo libre (con sus sugerencias), y el reloj sin tope ni zona ofrece dónde mirar.
      const eNo: EstadoConversacion = { ...conPerfil({}), modo: "guion", preguntaAbierta: { tipo: "dato", clave: "renta" }, opciones: [{ id: "si", texto: "Sí" }, { id: "no", texto: "No" }] };
      const rNo = decidir(eNo, { tipo: "toca", id: "no" }, ctx);
      if (!rNo.decision.partes.some((x) => x.p === "puerta_datos") || rNo.estado.modo !== "libre") F("§11 · tras «no» al dato, la conversación no queda en modo libre");
      const rQ = decidir({ ...rNo.estado, preguntaAbierta: null }, { tipo: "quieto", s: 60 }, ctx).decision;
      if (!rQ.partes.some((x) => x.p === "donde_mapa") || !rQ.opciones.length) F("§11 · el reloj, sin tope ni zona, no ofrece dónde mirar");
      // 11e-nonies · «¿por qué el 2?» con la zona vacía pregunta dónde, con dos salidas; sin número, la plantilla no dice «el undefined» (R12b).
      const rN0 = decidir({ ...conPerfil({}), peldano: 2 }, { tipo: "dice", texto: "por que el 2?" }, { ...ctx, universo: [] }).decision;
      if (!rN0.partes.some((x) => x.p === "cual_depto") || !rN0.opciones.some((o) => o.id === "elegir_mapa")) F("§11 · «¿por qué el 2?» sin deptos en la zona no pregunta dónde buscar");
      if (/undefined/.test(textoDe({ p: "cual_depto", d: { tipo: "n", total: 3 } }, 1))) F("§11 · «cuál depto» sin número dice «undefined»");
      // (Con las reglas en blanco: que la duda salga de la ficha y no de que las reglas ya la veían.)
      if (!clasificacionDeFicha(fi({ intencion: "pregunta", pregunta: "¿el cap rate es neto o bruto?" }), { datos: {} }, conPerfil({}), UF, "pero sigues sin decirme si el cap rate es neto o bruto").duda) F("§11 · la pregunta que ve la ficha no llega a la duda");
      // 11e-bis · `decidir` usa la ficha cuando la ruta la pone: «me tienes con 679 mil» no abre la confirmación de la renta ni la cambia.
      const e11x = conPerfil({ renta: 4_500_000, edad: 36, pie: 1929 });
      const r11x = decidir(e11x, { tipo: "dice", texto: "ya po, me tienes con 5 años y 679 mil de renta" }, { ...ctx, ficha: fi({ intencion: "pregunta", pregunta: "¿por qué me tienes con esos datos?" }) });
      if (r11x.estado.perfil.renta?.valor !== 4_500_000 || r11x.decision.partes.some((x) => x.p === "confirmar_dato") || r11x.estado.preguntaAbierta?.tipo === "confirmar") F("§11 · decidir no usa la ficha que le pasa la ruta");
      // 11f · escribir tal cual una opción en pantalla es un toque: lo resuelven las reglas.
      const e11f = conPerfil({}, { opciones: [{ id: "tope", texto: "Decirme cuáles me alcanzan" }] });
      if (lee("Decirme cuáles me alcanzan", fi({ intencion: "pregunta", pregunta: "¿cuáles me alcanzan?" }), e11f).opcion?.id !== "tope") F("§11 · una opción escrita tal cual no se toma como toque");
      // 11g · la ficha se valida entera: lo que no calza con el esquema no entra (y leen las reglas).
      if (validarFicha({ ...F0, intencion: "otra cosa" }) || validarFicha({ ...F0, datos: [{ clave: "renta", valor: -5, unidad: "pesos" }] }) || !validarFicha(F0)) F("§11 · validarFicha deja pasar una ficha que no calza con el esquema");
      if (JSON.stringify([...ESQUEMA_FICHA.required].sort()) !== JSON.stringify(Object.keys(F0).sort())) F("§11 · el esquema del lector no pide todos los campos de la ficha");
      // 11h · el modelo y su llamada: Haiku sin pensar, el prompt en caché, en tuteo y sin voseo.
      const pl = paramsLector(MODELO_LECTOR, "x") as { model: string; thinking: { type: string }; system: Array<{ cache_control?: unknown }> };
      if (MODELO_LECTOR !== "claude-haiku-5-5" || pl.thinking.type !== "disabled" || !pl.system[0].cache_control) F("§11 · el lector no es Haiku 5.5 sin pensar con el prompt en caché");
      if (VOSEO_CHAT.test(REGLAS_LECTOR)) F("§11 · el prompt del lector tiene voseo");
      // 11i · la ruta: solo la frase escrita (no el monto del campo guiado), con el tope de gasto, antes de decidir; su fila no es una pregunta.
      const rutaL = sinComentarios(leer("src/app/api/asesoria/conversar/route.ts"));
      const postL = cuerpoDe(rutaL, "export async function POST(");
      const iLee = postL.indexOf("leerFrase(");
      if (!/const escrita = ev\.tipo === "dice" && !ev\.guiado && /.test(postL) || !/escrita \? topeCosto\(admin, sesion\)/.test(postL) || iLee < 0 || iLee > postL.indexOf("decidir(estado, ev, ctx)") || !/if \(lectura\.ficha\) ctx = \{ \.\.\.ctx, ficha: lectura\.ficha \};/.test(postL) || (postL.match(/leerFrase\(/g) ?? []).length !== 1) F("§11 · la ruta no lee la frase escrita con el modelo antes de decidir (o la lee sin el tope, o lee el monto guiado)");
      if (!/paso: "lector"/.test(postL) || !/\.or\("paso\.is\.null,paso\.neq\.lector"\)/.test(sinComentarios(leer("src/lib/franco-conversa/topes-servidor.ts")))) F("§11 · el costo del lector no se anota o cuenta como pregunta");
      const evG = eventoValido({ tipo: "dice", texto: "2500000", guiado: "si" });
      if (!evG || (evG.tipo === "dice" && evG.guiado) || !/alEnviar\(modo === "num" \? textoDelMonto\(valor, unidad\) : valor\.trim\(\), modo === "num"\);/.test(leer("src/app/explorar/asesoria/conversacion.tsx"))) F("§11 · el campo guiado no marca su monto (o la ruta acepta cualquier valor como guiado)");
      // 11k · la guarda de «créditos» de la duda caza los de Franco, no el crédito del banco (ronda 7: «¿qué es el pie?» salía anotada).
      for (const [t, debe] of [["el resto lo presta el banco con el crédito hipotecario.", false], ["los créditos hipotecarios duran hasta 30 años", false], ["pides un crédito al banco", false], ["los siguientes usan créditos, desde $9.990", true], ["cada depto usa un crédito", true], ["te queda 1 crédito", true]] as const) if (CREDITOS.test(t) !== debe) F(`§11 · la guarda de créditos ${debe ? "no caza" : "caza"} «${t}»`);
      if (controlesDuda("El pie es la parte del precio que pones tú; el resto lo presta el banco con el crédito hipotecario.", "¿qué es el pie?").length) F("§11 · explicar el pie con «crédito hipotecario» no pasa los controles de la duda");
      // 11j · el simulador conversa como la ruta: la frase escrita pasa por el lector (por el contador) antes de decidir, y la duda vuelve a decidir sin la ficha.
      //       Acta 06-dic-2026: como en la ruta, la sugerencia tocada no pasa por el lector (§25).
      const simS = sinComentarios(leer("scripts/eval/franco-conversa/simulados.ts"));
      const tf = simS.slice(simS.indexOf("async function turnoFranco("), simS.indexOf("export async function conversar("));
      const iLs = tf.indexOf("await leerFrase(");
      if (!/if \(p\.ev\.tipo === "dice" && !p\.ev\.guiado && !esSugerencia\(p\.ev\.texto\)\)/.test(tf) || iLs < 0 || iLs > tf.indexOf("decidir(p.estado, p.ev, ctx)") || !/if \(l\.ficha\) ctx = \{ \.\.\.ctx, ficha: l\.ficha \};/.test(tf) || !/etiqueta: `lector:\$\{p\.id\}`/.test(tf) || !/decidir\(p\.estado, \{ tipo: "dice", texto: frase \}, \{ \.\.\.p\.ctx, ficha: null \}\)/.test(tf)) F("§11 · el simulador no lee la frase escrita con el lector (por el contador) como la ruta");
    }
    // 12 · CERRAR LA HOJA DE LA CUENTA (05-dic-2026, «el evento que falta»): la conversación se entera y ofrece crearla o seguir mirando.
    {
      const e12: EstadoConversacion = { ...estadoInicial(), modo: "libre" };
      const ids = (ev: Evento, e: EstadoConversacion = e12) => decidir(e, ev, ctx).estado.opciones.map((o) => o.id).join(",");
      const r12 = decidir(e12, { tipo: "cerro", hoja: "cuenta", id: "A1", motivo: "ver" }, ctx);
      if (!r12.decision.partes.some((x) => x.p === "cerro_cuenta") || r12.estado.opciones.map((o) => o.id).join(",") !== "cuenta:ver:A1,seguir") F("§12 · cerrar la hoja de la cuenta no ofrece «Crear mi cuenta» (del mismo depto) y «Seguir mirando»");
      if (ids({ tipo: "cerro", hoja: "cuenta", id: "A1", motivo: "invertir" }) !== "cuenta:firma:A1,seguir" || ids({ tipo: "cerro", hoja: "cuenta", id: "A1", motivo: "aviso" }) !== "cuenta:aviso,seguir") F("§12 · «Crear mi cuenta» no vuelve a la hoja que se cerró (invertir o aviso)");
      const conCuenta = decidir({ ...e12, cuenta: true }, { tipo: "cerro", hoja: "cuenta", id: "A1" }, ctx);
      if (conCuenta.decision.partes.length) F("§12 · con la cuenta ya creada, cerrar la hoja igual dice algo");
      const evC = eventoValido({ tipo: "cerro", hoja: "cuenta", id: "A1", motivo: "otro" });
      if (!evC || evC.tipo !== "cerro" || "motivo" in evC || eventoValido({ tipo: "cerro", hoja: "firma" })) F("§12 · eventoValido acepta un motivo o una hoja que no existen");
      const cli = sinComentarios(leer("src/app/explorar/explorar-cliente.tsx"));
      const ase = sinComentarios(leer("src/app/explorar/asesoria/asesoria.tsx"));
      const sim = sinComentarios(leer("scripts/eval/franco-conversa/simulados.ts"));
      if (!/<HojaCuenta[^>]*alCerrar=\{\(\) => \{ setCerroCuentaAsesoria\(\{ id: cuentaDepto\.pin\.avisoId/.test(cli) || !/cerroCuenta=\{cerroCuentaAsesoria\}/.test(cli)) F("§12 · cerrar la hoja de la cuenta no le avisa a la conversación (explorar-cliente)");
      if (!/cv\.enviar\(\{ tipo: "cerro", hoja: "cuenta", id: c\.id, motivo: c\.motivo \}/.test(ase) || !/const c = p\.cerroCuenta;/.test(ase)) F("§12 · la conversación no manda el evento «cerro» (asesoria)");
      if (!/if \(h\?\.tipo === "cuenta" && estado\) \{\r?\n[^\n]*\r?\n\s*await enviar\(\{ tipo: "cerro", hoja: "cuenta"/.test(sim)) F("§12 · el simulador no manda el evento «cerro» al cerrar la hoja de la cuenta");
    }
    // 13 · UF A PESOS con la UF del día (05-dic-2026): las frases de la ronda 6 que recibían «no tengo el valor de la UF de hoy».
    {
      const e13: EstadoConversacion = { ...estadoInicial(), modo: "libre", ufDichas: [2520, 1917] };
      const dice13 = (texto: string, e: EstadoConversacion = e13) => decidir(e, { tipo: "dice", texto }, ctx);
      const txt = (r: ReturnType<typeof decidir>) => r.decision.partes.filter((x) => x.p !== "duda").map((x) => textoDe(x, r.estado.turno)).join(" ");
      const clp = (n: number) => `$${Math.round(Math.round(n * UF) / 100_000) * 100_000}`.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
      const r13a = dice13("ya, y eso en pesos cuanto seria? el prestamo");
      if (!txt(r13a).includes(`UF 1.917, unos ${clp(1917)}`) || !txt(r13a).includes(`UF 2.520 son unos ${clp(2520)}`) || r13a.decision.modelo) F("§13 · «¿y eso en pesos?» no pasa a pesos las UF que Franco acaba de decir (o lo manda al modelo)");
      const r13b = dice13("ya, y UF 200 son como cuanto en pesos?");
      if (!txt(r13b).includes(`UF 200 son unos $${(Math.round(200 * UF / 10_000) * 10_000).toLocaleString("es-CL")}`) || /2\.520/.test(txt(r13b))) F("§13 · «UF 200 en pesos» no pasa a pesos las UF de la frase");
      if (!txt(dice13("cuanto es en pesos?", { ...e13, ufDichas: undefined })).includes(`Hoy la UF está en $${Math.round(UF).toLocaleString("es-CL")}`)) F("§13 · sin UF que pasar, Franco no dice la UF de hoy");
      if (clasificar("tengo 30 millones en pesos para el pie", e13, UF).temas?.includes("pesos") || clasificar("gano 2 millones de pesos", e13, UF).temas?.includes("pesos")) F("§13 · un monto dicho en pesos se toma como pedir pasar UF a pesos");
      // Con el lector: la ficha ve la pregunta, el código la contesta (no va a la duda).
      const r13c = decidir(e13, { tipo: "dice", texto: "ok y en pesos cuanto seria eso?" }, { ...ctx, ficha: { intencion: "pregunta", datos: [], tipo_renta: null, compra: null, corrige: [], lugar: null, dormitorios: null, depto: null, eco: false, al_contado: false, pregunta: "¿cuánto es eso en pesos?" } });
      if (r13c.decision.modelo || !r13c.decision.partes.some((x) => x.p === "tema_pesos")) F("§13 · con el lector, pasar UF a pesos va a la duda en vez de contestarlo el código");
      // Lo que Franco dijo en UF queda para el turno siguiente; la duda conoce la UF de hoy.
      const r13d = decidir({ ...estadoInicial(), modo: "libre" }, { tipo: "dice", texto: "ya, y UF 450 son como cuanto en pesos?" }, ctx);
      if (!r13d.estado.ufDichas?.includes(450)) F("§13 · las UF que Franco dijo no quedan en el estado para «¿y eso en pesos?»");
      // ACTA tanda 3b (punto 1): la UF va sin «se multiplica por ella»; el modelo no hace cuentas (las UF en pesos las da el código, arriba).
      const v13 = variableDuda({ e: e13, despues: "", pregunta: "x", uf: UF });
      if (!/- La UF de hoy: \$[\d.]+\./.test(v13)) F("§13 · la duda no recibe la UF de hoy");
      if (/se multiplica/.test(v13)) F("§13 · la variable de la duda le pide al modelo pasar UF a pesos (no hace cuentas: tanda 3b)");
      // Acta (tanda 3, 10-dic-2026): la ruta y el simulador pasan también la tasa del motor (tasaPct) entre la UF y lo de antes; el guard
      // la admite en ese lugar y sigue exigiendo la UF.
      // Acta (tanda 3b, 10-dic-2026, punto 5 de Fabrizio): las dos pasan además lo que rinde cada comuna (rindeComunas sobre el universo
      // de la conversación), que la duda usa para «¿qué comuna me recomiendas?»; el guard lo EXIGE, no lo admite.
      if (!/variableDuda\(\{.*, uf: ctx\.uf(?:, tasaPct: ctx\.tasaPct)?, rinde: rindeComunas\(ctx\.universo, ctx\.uf\)(?:, antes: francoDe\(b\.franco\))?(?:, escrito: ev\.tipo === "dice" \? ev\.texto : undefined)?(?:, comparacion)? \}\)/.test(sinComentarios(leer("src/app/api/asesoria/conversar/route.ts"))) || !/variableDuda\(\{.*, uf: p\.ctx\.uf(?:, tasaPct: p\.ctx\.tasaPct)?, rinde: rindeComunas\(p\.ctx\.universo, p\.ctx\.uf\)(?:, antes: ultimoFranco)?(?:, escrito: p\.ev\.tipo === "dice" \? p\.ev\.texto : undefined)? \}\)/.test(sinComentarios(leer("scripts/eval/franco-conversa/simulados.ts")))) F("§13 · la ruta o el simulador no le pasan la UF de hoy y lo que rinde cada comuna a la duda");
    }
    // 14 · EL CONTEO CERCA DE UN METRO ES EL DEL MAPA (05-dic-2026; rondas 4 y 5: «cerca de Tobalaba convienen 4» con 3 en el mapa y
    // «convienen 12» con 0). Con tope, preguntar por una zona decía los que convienen sin tope. Barrido: lugares × topes × dormitorios.
    {
      let conTope = 0, conCero = 0;
      for (const lugar of ["Manquehue", "Los Leones", "Irarrázaval", "Las Condes", "Providencia", "Ñuñoa"]) {
        for (const topeUF of [null, 2500, 3400, 4300, 5000]) {
          for (const filtro of [{}, { dormitorios: [1] }, { dormitorios: [2] }] as Array<EstadoConversacion["mirando"]["filtro"]>) {
            const e0 = estadoInicial();
            const e14: EstadoConversacion = { ...e0, modo: "libre", tope: topeUF ? { tipo: "estimado", uf: topeUF, limita: "renta", plazo: 30, supuestos: [] } as EstadoConversacion["tope"] : null, mirando: { ...e0.mirando, filtro } };
            const esEst = buscarLugar(lugar)?.lugar?.tipo === "estacion";
            const r = decidir(e14, { tipo: "dice", texto: `y ${esEst ? "cerca de" : "en"} ${lugar} cuanto cuestan?` }, ctx);
            const malo = conteoQueNoCalza(r.decision, r.estado.turno);
            if (malo) F(`§14 · ${lugar}, tope ${topeUF ?? "no"}, ${JSON.stringify(filtro)}: el conteo no es el del mapa (${malo})`);
            const pz = r.decision.partes.find((x) => x.p === "mostrar_zona_precio");
            const pd = (pz && "d" in pz ? pz.d : undefined) as Record<string, unknown> | undefined;
            // Acta (tanda 6b, 11-dic-2026, punto 4 de Fabrizio): sin ninguno que le alcance, la respuesta a la zona ya no repite «no te alcanza
            // ninguno» cuando el paso de después lo dice (decidir › unConteo la quita: no hay típico de esos que decir). El caso «con ninguno» se
            // cuenta por el paso que lo dice, no solo por la parte de la zona.
            const cero = (!!pd?.alcanzan && Number(pd.n) === 0) || (!!topeUF && r.decision.partes.some((x) => x.p === "no_alcanza_alternativa" || x.p === "no_alcanza" || x.p === "no_alcanza_estimado"));
            if (pd?.alcanzan && Number(pd.n) > 0) conTope++;
            if (cero) conCero++;
            const todo = r.decision.partes.filter((x) => x.p !== "duda").map((x) => textoDe(x, r.estado.turno)).join(" ");
            // El depto típico es el de los que le alcanzan (punto 4): nunca sobre el tope, y sin ninguno que le alcance, no se dice.
            const tip = /t[ií]pico cuesta UF (\d[\d.]*)/.exec(todo);
            if (topeUF && tip && Number(tip[1].replace(/\./g, "")) > topeUF) F(`§14 · ${lugar}, tope ${topeUF}: el típico (UF ${tip[1]}) es el de los que convienen, no el de los que le alcanzan`);
            if (cero && tip) F(`§14 · ${lugar}, tope ${topeUF}: sin ninguno que le alcance, dice el depto típico («${todo}»)`);
            if (pd?.alcanzan && (todo.match(/\b(?:te )?alcanzan? \d[\d.]* de los que convienen/gi) ?? []).length > 1) F(`§14 · ${lugar}, tope ${topeUF}: el conteo sale dos veces en el mismo turno («${todo}»)`);
            if (cero && !/no te alcanza|ninguno que te alcance|ninguno te alcanza/.test(todo)) F(`§14 · ${lugar}, tope ${topeUF}: el mapa muestra 0 y Franco no dice que no le alcanza ninguno`);
            if (pz && pd?.alcanzan && Number(pd.n) === 0 && /\b(convienen?|te alcanzan?) \d/.test(textoDe(pz, r.estado.turno))) F(`§14 · ${lugar}: sin ninguno que le alcance, Franco igual dice un conteo`);
          }
        }
      }
      // Piso de cobertura: el barrido pasa de verdad por la rama con tope (con alguno y con ninguno).
      if (conTope < 3 || conCero < 1) F(`§14 · el barrido no ejercita la pregunta por la zona con tope (con alguno: ${conTope}, con ninguno: ${conCero})`);
    }
    // 15 · RINDE EN BRUTO, LOS GASTOS DEL MOTOR Y EL PISO DE RINDE (05-dic-2026, decisiones de Fabrizio).
    {
      const e15: EstadoConversacion = { ...estadoInicial(), modo: "libre" };
      const txt15 = (r: ReturnType<typeof decidir>) => r.decision.partes.filter((x) => x.p !== "duda").map((x) => textoDe(x, r.estado.turno)).join(" ");
      // 15a · el piso de rinde es un filtro del mapa: el mapa muestra solo los que rinden más, y Franco dice qué es «rinde».
      if (clasificar("muestrame los que rindan mas de 5 %", e15, UF).filtro?.rindeMin !== 5 || clasificar("y que tengan una rentabilidad sobre 5,5%?", e15, UF).filtro?.rindeMin !== 5.5) F("§15 · «que rindan más de 5 %» no se lee como piso de rinde");
      if (clasificar("tengo 5 % de pie", e15, UF).filtro?.rindeMin != null || clasificar("tengo 35 años y gano 5 millones", e15, UF).filtro?.rindeMin != null || clasificar("puedo poner mas de 5 % de mi sueldo", e15, UF).filtro?.rindeMin != null) F("§15 · un porcentaje o una cifra que no habla de rinde se toma como piso de rinde");
      const r15 = decidir(e15, { tipo: "dice", texto: "muestrame los que rindan mas de 5 %" }, ctx);
      const m15 = r15.decision.acciones.find((a): a is Extract<typeof a, { tipo: "mostrar" }> => a.tipo === "mostrar");
      const todos = U.filter((c) => (capRate(c, UF) ?? 0) * 100 > 5).length;
      if (!m15 || m15.n !== todos || m15.n === 0 || m15.n === U.length || !m15.ids.every((id) => (capRate(U.find((c) => c.id === id)!, UF) ?? 0) * 100 > 5)) F(`§15 · el piso de rinde no filtra el mapa (mapa ${m15?.n ?? "sin comando"}, rinden más de 5 %: ${todos} de ${U.length})`);
      if (!/rinden más de 5 %/.test(txt15(r15)) || !r15.decision.partes.some((x) => x.p === "tema_rinde") || r15.decision.modelo) F(`§15 · con el piso de rinde, Franco no lo dice o no explica que es en bruto («${txt15(r15)}»)`);
      // 15b · lo que rinde se dice en bruto, «antes de gastos», en la zona y en un depto.
      const rz = decidir({ ...e15, mirando: { ...e15.mirando } }, { tipo: "dice", texto: "y cerca de Los Leones cuanto cuestan?" }, ctx);
      if (!/rinde [\d,]+ % al año por arriendo, antes de gastos/.test(txt15(rz))) F(`§15 · el rinde de la zona no dice «antes de gastos» («${txt15(rz)}»)`);
      const d15 = U.find((c) => c.arriendo != null)!;
      const eD = (cuenta: boolean): EstadoConversacion => ({ ...e15, cuenta, mirando: { ...e15.mirando, deptoAbierto: d15.id, tarjetasAbiertas: [d15.id] } });
      const rd = decidir(eD(true), { tipo: "dice", texto: "y cuanto rinde este depto?" }, ctx);
      const capD = Math.round((capRate(d15, UF) ?? 0) * 1000) / 10;
      if (!txt15(rd).includes(`rinde ${String(capD).replace(".", ",")} % al año por arriendo, antes de gastos`)) F(`§15 · con cuenta, lo que rinde un depto no se dice en bruto («${txt15(rd)}»)`);
      const rdS = decidir(eD(false), { tipo: "dice", texto: "y cuanto rinde este depto?" }, ctx);
      if (!/Lo que rinde y lo que te queda al mes los ves al crear tu cuenta/.test(txt15(rdS)) || !rdS.decision.opciones.some((o) => o.id === `cuenta:ver:${d15.id}`)) F("§15 · sin cuenta, lo que rinde un depto se dice (o no ofrece crear la cuenta)");
      // 15c · neto o bruto y qué gastos descuenta: lo contesta el código; «¿cuánto cuestan las contribuciones?» sigue a la duda.
      const rn = decidir(e15, { tipo: "dice", texto: "pero el cap rate es neto o bruto?" }, ctx);
      if (!rn.decision.partes.some((x) => x.p === "tema_rinde") || rn.decision.modelo) F("§15 · «¿neto o bruto?» no lo contesta el código");
      const rg = decidir(e15, { tipo: "dice", texto: "y que gastos considera el calculo?" }, ctx);
      if (!rg.decision.partes.some((x) => x.p === "tema_gastos") || rg.decision.modelo) F("§15 · «¿qué gastos considera?» no lo contesta el código");
      if (clasificar("cuanto cuestan las contribuciones?", e15, UF).temas?.includes("gastos")) F("§15 · «¿cuánto cuestan las contribuciones?» se contesta con la lista de gastos");
      // 15d · lo que dicen los textos es lo que hace el motor: si el motor cambia lo que descuenta, esto se pone rojo y el texto se revisa.
      const an = sinComentarios(leer("src/lib/analysis.ts"));
      const eva = cuerpoDe(sinComentarios(leer("src/lib/avisos/evaluar-aviso.ts")), "export function respuestasDeAviso(");
      const pay = sinComentarios(leer("src/components/formulario-v4/wizardV4Payload.ts"));
      if (!/const totalEgresos = dividendo \+ ggccVacancia \+ contribucionesMes \+ mantencion \+ vacanciaProrrata \+ corretajeProrrata \+ recambio \+ administracion \+ cuotaCreditoPie;/.test(an)) F("§15 · el flujo del motor cambió lo que descuenta: revisa tema_gastos, tema_vacancia y la línea de la duda");
      if (/vacanciaPct|comisionAdminPct/.test(eva) || !/vacanciaMeses: \(\(a\.vacanciaPct \? leerNum\(a\.vacanciaPct, DEC\.vacancia\) : 5\) \* 12\) \/ 100,/.test(pay) || !/usaAdministrador: comisionAdmin > 0,/.test(pay)) F("§15 · la vacancia (5 %) o la administración (ninguna) de la evaluación cambiaron: revisa tema_gastos y tema_vacancia");
      const capFn = sinComentarios(leer("src/lib/asesoria/tres.ts"));
      if (!/c\.arriendo \* 12\) \/ \(c\.precioUF \* uf\)/.test(capFn)) F("§15 · el rinde dejó de ser el arriendo de un año sobre el precio publicado: revisa tema_rinde");
      if (/un mes vacío/.test(textoDe({ p: "tema_vacancia" }, 1) + textoDe({ p: "tema_gastos" }, 1) + REGLAS_DUDA)) F("§15 · un texto vuelve a decir «un mes vacío al año» (el motor supone 5 %)");
    }
    // 16 · NO REPETIR EL MISMO TEXTO EN TURNOS SEGUIDOS (05-dic-2026, encargo de Fabrizio; ronda 6 lo dijo dos veces seguidas).
    {
      const d16 = U.find((c) => c.arriendo != null)!;
      const e16: EstadoConversacion = { ...estadoInicial(), modo: "libre", cuenta: true, mirando: { ...estadoInicial().mirando, deptoAbierto: d16.id, tarjetasAbiertas: [d16.id] } };
      const txt16 = (r: ReturnType<typeof decidir>) => r.decision.partes.filter((x) => x.p !== "duda").map((x) => textoDe(x, r.estado.turno)).join(" ");
      const r1 = decidir(e16, { tipo: "dice", texto: "cuantos dormitorios tiene este depto?" }, ctx);
      const r2 = decidir(r1.estado, { tipo: "dice", texto: "cuantos dormitorios tiene este depto?" }, ctx);
      const d1 = r1.decision.partes.find((x) => x.p === "depto_datos");
      if (!d1) F(`§16 · el primer turno no responde con los datos del depto («${txt16(r1)}»)`);
      else if (r2.decision.partes.some((x) => x.p === "depto_datos" && textoDe(x, r2.estado.turno) === textoDe(d1, r1.estado.turno)) || !r2.decision.partes.some((x) => x.p === "ya_dicho")) F(`§16 · la misma pregunta dos veces repite el mismo texto («${txt16(r2)}»)`);
      // Lo nuevo sí se dice: otra pregunta sobre el mismo depto trae su dato, sin «ya_dicho».
      const r3 = decidir(r2.estado, { tipo: "dice", texto: "y cuanto rinde este depto?" }, ctx);
      if (!/antes de gastos/.test(txt16(r3)) || r3.decision.partes.some((x) => x.p === "ya_dicho")) F(`§16 · tras repetir, una pregunta nueva no trae su dato («${txt16(r3)}»)`);
      // Cerrar la hoja de la cuenta dos veces seguidas (revisión visual del 05-dic-2026): la segunda no repite la primera, y siguen los dos botones.
      const eC: EstadoConversacion = { ...estadoInicial(), modo: "libre", cuenta: false };
      const c1 = decidir(eC, { tipo: "cerro", hoja: "cuenta", id: d16.id, motivo: "ver" }, ctx);
      const c2 = decidir(c1.estado, { tipo: "cerro", hoja: "cuenta", id: d16.id, motivo: "ver" }, ctx);
      if (txt16(c1) === txt16(c2) || !txt16(c2) || c2.decision.opciones.map((o) => o.texto).join("|") !== "Crear mi cuenta|Seguir mirando") F(`§16 · cerrar la hoja dos veces seguidas repite el mismo texto o pierde sus botones («${txt16(c2)}»)`);
      // El mapa que se acaba de mostrar se describe aunque sea igual (P16: «quiero verlos todos» dos veces).
      if (!/!x\.p\.startsWith\("mostrar"\)/.test(cuerpoDe(sinComentarios(leer("src/lib/franco-conversa/base/decidir.ts")), "function noRepetir("))) F("§16 · noRepetir quita también lo que describe el mapa recién mostrado");
    }
    // 17 · RONDA 7 CON EL LECTOR (05-dic-2026): lo que falló de verdad y quedó arreglado, por el mismo camino que la conversación.
    {
      const txt = (r: ReturnType<typeof decidir>) => r.decision.partes.filter((x) => x.p !== "duda").map((x) => textoDe(x, r.estado.turno)).join(" ");
      const ps = (r: ReturnType<typeof decidir>) => r.decision.partes.map((x) => x.p);
      const dato = (valor: unknown) => ({ valor, fuente: "dicho" as const, turno: 1 });
      const ficha = (x: Partial<Ficha>): Ficha => ({ intencion: "pregunta", datos: [], tipo_renta: null, compra: null, corrige: [], lugar: null, dormitorios: null, depto: null, eco: false, al_contado: false, pregunta: null, ...x } as Ficha);
      const nunoa = buscarLugar("Ñuñoa")!.lugar!;
      const tobalaba = buscarLugar("Tobalaba")!.lugar!;
      const base = (x: Partial<EstadoConversacion>): EstadoConversacion => ({ ...estadoInicial(), modo: "libre", ...x });
      // 17a · corregir la renta de quien complementa: el acuse la nombra (complementa: Franco decía solo la propia).
      const eR = base({ perfil: { renta: dato(2_000_000), compra: dato("dos"), renta2: dato(1_500_000) } as never, ultimoDato: "renta2" as never });
      const rR = decidir(eR, { tipo: "dice", texto: "ella gana 1,2 no 1,5" }, { ...ctx, ficha: ficha({ intencion: "corrige", datos: [{ clave: "renta2", valor: 1_200_000, unidad: "pesos" }] as never, compra: "dos" as never, corrige: ["renta2"] as never }) } as Ctx);
      if (!/quien complementa[^.]*\$1\.200\.000/.test(txt(rR))) F(`§17 · corregir la renta de quien complementa no lo dice el acuse («${txt(rR)}»)`);
      // 17b · la duda sabe la renta de quien complementa.
      if (!/Complementa renta con otra persona[^\n]*\$1\.500\.000/.test(variableDuda({ e: eR, despues: "", pregunta: "¿cuánto me prestan?" }))) F("§17 · la duda no sabe la renta de quien complementa");
      // 17c · «el mapa me sale con 0» sobre el lugar que mira lo contesta el código; «sin pie no hay nada» no es eso.
      const eT = base({ perfil: { renta: dato(1_400_000), pie: dato(900) } as never, mirando: { ...estadoInicial().mirando, lugar: tobalaba, filtro: { dormitorios: [2] } } });
      const fCero = "pero igual el mapa me sale con 0 deptos cerca de tobalaba, q onda con eso?";
      const cCero = clasificar(fCero, eT, UF);
      if (cCero.preguntaZona !== "cuantos" || cCero.duda) F("§17 · «el mapa me sale con 0» va a la duda en vez del conteo");
      if (clasificar("entonces sin pie no hay nada que hacer?", base({ mirando: { ...estadoInicial().mirando, lugar: nunoa } }), UF).preguntaZona) F("§17 · «sin pie no hay nada que hacer» se lee como una pregunta por la zona");
      // 17d · con la ficha sin lugar, el conteo se queda en el lugar que mira.
      if (clasificacionDeFicha(ficha({ pregunta: fCero }), cCero, eT, UF, fCero).lugar?.nombre !== "Tobalaba") F("§17 · con la ficha, «el mapa me sale con 0» pierde el lugar que mira");
      // 17e · «¿el arriendo cubre el dividendo?» sobre el depto abierto lo contesta el código (preaprobado).
      const dE = U.find((c) => c.arriendo != null)!;
      for (const fE of ["al menos dime si el arriendo cubre el dividendo o no", "pero me va a salir plata cada mes?"]) {
        const rE = decidir(base({ cuenta: false, mirando: { ...estadoInicial().mirando, deptoAbierto: dE.id, tarjetasAbiertas: [dE.id] } }), { tipo: "dice", texto: fE }, ctx);
        const eE = base({ cuenta: false, mirando: { ...estadoInicial().mirando, deptoAbierto: dE.id, tarjetasAbiertas: [dE.id] } });
        if (!ps(rE).includes("depto_datos") || rE.decision.modelo || !clasificar(fE, eE, UF).sobreDepto?.temas.includes("mes")) F(`§17 · «${fE}» sobre el depto abierto no se contesta con lo que le queda al mes (${ps(rE).join("+")})`);
      }
      // 17f · las reglas del lector que arreglaron fichas de la ronda 7.
      if (!/habla de la renta de la otra persona[^\n]*ese monto es renta2/.test(REGLAS_LECTOR)) F("§17 · el lector perdió la regla del monto que contesta la renta de la otra persona");
      if (!/«¿ni de 1 dormitorio hay\?»[^\n]*= \[1\]/.test(REGLAS_LECTOR)) F("§17 · el lector perdió la regla de los dormitorios por los que pregunta");
      if (!/«sin crédito» que habla de una cifra[^\n]*false/.test(REGLAS_LECTOR)) F("§17 · el lector perdió la regla del «sin crédito» que habla de una cifra");
      // 17g · la pregunta de afinar no se repite tras cada respuesta (experto): quedan sus botones.
      const opsA = [{ id: "dorm:1", texto: "1 dormitorio" }, { id: "dorm:2", texto: "2 dormitorios" }];
      const rA = decidir(base({ preguntaAbierta: { tipo: "afinar" }, opciones: opsA, mirando: { ...estadoInicial().mirando, lugar: nunoa } }), { tipo: "dice", texto: "y el mercado va a subir el proximo año?" }, ctx);
      if (!ps(rA).includes("duda")) F(`§17 · la frase de prueba de afinar ya no va a la duda (${ps(rA).join("+")}): cambia la frase`);
      else if (ps(rA).includes("ofrecer_afinar") || rA.decision.opciones.map((o) => o.id).join() !== "dorm:1,dorm:2") F(`§17 · tras una duda vuelve «¿Buscas algo en especial?» o se pierden sus botones (${ps(rA).join("+")})`);
      // 17h · lo dicho hace dos turnos tampoco se repite (experto: la explicación del rinde bruto volvía).
      const eH = base({ cuenta: true, mirando: { ...estadoInicial().mirando, deptoAbierto: dE.id, tarjetasAbiertas: [dE.id] } });
      const h1 = decidir(eH, { tipo: "dice", texto: "y cuanto rinde este depto?" }, ctx);
      const h2 = decidir(h1.estado, { tipo: "dice", texto: "cuantos dormitorios tiene este depto?" }, ctx);
      const h3 = decidir(h2.estado, { tipo: "dice", texto: "y cuanto rinde este depto?" }, ctx);
      if (!ps(h3).includes("ya_dicho")) F(`§17 · lo dicho hace dos turnos se repite («${txt(h3)}»)`);
      // 17i · «solo quiero mirar» ya dicho una vez no vuelve a ofrecer lo mismo (dice-no).
      // ⚠ ACTA 06-dic-2026 (decisión de Fabrizio): ya no hay botón «Decirme cuáles me alcanzan»; la primera vez Franco dice que, cuando
      // quiera saber cuáles le alcanzan, le diga, y desde ahí no lo repite («Listo, mira con calma.»). «¿Cuánto me alcanza?» va como sugerencia.
      const eI = (yaDicho: boolean) => base({ noAlDato: true, ofrecido: yaDicho ? { mapa_libre: "si" } : {} } as never);
      const iSin = decidir(eI(false), { tipo: "dice", texto: "no gracias, solo quiero mirar" }, ctx), iCon = decidir(eI(true), { tipo: "dice", texto: "no gracias, solo quiero mirar" }, ctx);
      if (!/Cuando quieras saber cuáles te alcanzan/.test(txt(iSin))) F(`§17 · la primera vez, «solo quiero mirar» no dice que le avise cuando quiera saber cuáles le alcanzan («${txt(iSin)}»)`);
      if (/Cuando quieras saber cuáles te alcanzan/.test(txt(iCon)) || iCon.decision.opciones.some((o) => o.id === "tope")) F(`§17 · ya dicho, «solo quiero mirar» vuelve a ofrecer lo mismo o trae un botón («${txt(iCon)}»)`);
      // 17j · «¿cuál es el más barato de esos?» sin sus 3 en pantalla: el más barato del mapa, con las dos puertas (fuera).
      const eJ = base({ peldano: 2, mirando: { ...estadoInicial().mirando, lugar: nunoa } } as never);
      const rJ = decidir(eJ, { tipo: "dice", texto: "ya y cual es el mas barato de esos 53?" }, ctx);
      const idJ = (rJ.estado.preguntaAbierta as { id?: string } | null)?.id;
      const enNunoa = U.filter((c) => c.comuna === "Ñuñoa" && c.comprar[30]);
      if (!ps(rJ).includes("el_mas_barato") || rJ.decision.modelo || !rJ.decision.opciones.some((o) => o.texto === VER_ESTE_DEPTO)) F(`§17 · «¿cuál es el más barato?» no lo contesta el código con sus puertas (${ps(rJ).join("+")})`);
      else if (!idJ || enNunoa.some((c) => c.precioUF < U.find((x) => x.id === idJ)!.precioUF)) F("§17 · «el más barato» no es el más barato de los que convienen en el lugar");
      // 17k · «¿cuál de los 3 es más barato?» con la ficha sin depto: el criterio se queda.
      const eK = base({ mirando: { ...estadoInicial().mirando, lugar: nunoa, tres: enNunoa.slice(0, 3).map((c) => c.id) } });
      const fK = "cual de los 3 es mas barato?";
      const cK = clasificacionDeFicha(ficha({ pregunta: fK }), clasificar(fK, eK, UF), eK, UF, fK);
      if (!(cK.sobreTres && "criterio" in cK.sobreTres) || cK.duda) F("§17 · con la ficha sin depto, «¿cuál de los 3 es más barato?» pierde el criterio y va a la duda");
      // 17l · «¿no puedo verlo no más?» deja que la respuesta diga que ver un depto usa un crédito (mezcla); sin pregunta de eso, no.
      const conCredito = "Sin cuenta ves el precio y lo que rinde. Ver el detalle completo usa 1 crédito, y el primero va de regalo.";
      if (controlesDuda(conCredito, "no puedo verlo no mas?").some((x) => /créditos/.test(x))) F("§17 · «¿no puedo verlo no más?» rechaza la respuesta que explica el crédito");
      if (!controlesDuda(conCredito, "que comuna conviene mas?").some((x) => /créditos/.test(x))) F("§17 · el control de créditos dejó de mirar si la persona preguntó por eso");
      // 17m · lo que se retoma tras una duda no dice «te muestro» (los botones pueden ser la cuenta).
      if (PLANTILLAS.retomar_corto.variantes.some((v) => /te muestro/.test(v({})))) F("§17 · retomar_corto dice «te muestro» bajo cualquier botón");
      // 17n · con la firma pedida, la duda sabe qué pide la orden de visita (invierte-sin-abrir: «no necesito el RUT»).
      const eN = base({ propuestas: { 5: "si" } as never, mirando: { ...estadoInicial().mirando, deptoAbierto: dE.id } });
      if (!/orden de visita, que pide nombres, apellidos, RUT y un WhatsApp/.test(variableDuda({ e: eN, despues: "", pregunta: "q datos necesitas? el rut?" }))) F("§17 · con la firma pedida, la duda no sabe que la orden pide el RUT");
      // 17o · pie 0 en el guion: el camino sin pie, no «¿Cuánto te financia el banco?»; los nuevos se ofrecen una vez (sin-pie).
      let eO = estadoInicial();
      let opsO: Array<{ id: string; texto: string }> = [];
      const pasoO = (x: Evento | string) => { const ev = typeof x === "string" ? ({ tipo: "toca", id: opsO.find((o) => o.texto.includes(x))!.id } as Evento) : x; const r = decidir(eO, ev, ctx); eO = r.estado; opsO = r.decision.opciones; return r; };
      for (const x of [{ tipo: "empezar" } as Evento, "Primera", "contrato", { tipo: "dice", texto: "1.900.000 liquidos" } as Evento, "solo", { tipo: "dice", texto: "32" } as Evento]) pasoO(x);
      const o0 = pasoO({ tipo: "dice", texto: "0" });
      if (!ps(o0).includes("sin_pie_nuevos") || /financia/.test(txt(o0)) || !/sin pie por ahora/.test(txt(o0))) F(`§17 · pie 0 en el guion no lleva al camino sin pie («${txt(o0)}»)`);
      const oNo = pasoO("Ahora no");
      if (ps(oNo).includes("sin_pie_nuevos") || !ps(oNo).some((x) => x === "sin_pie_minimo" || x === "sin_pie") || /no tengo nuevos/.test(txt(oNo))) F(`§17 · tras «Ahora no» a los nuevos vuelven los mismos nuevos o se dice que no hay («${txt(oNo)}»)`);
      // 17p · con el pie 0 ya dicho, una duda no trae de vuelta «¿Cuánto tienes hoy para el pie?» (ronda 8, sin-pie).
      const oDuda = pasoO({ tipo: "dice", texto: "y el mercado va a subir el proximo año?" });
      if (!ps(oDuda).includes("duda")) F(`§17 · la frase de prueba de 17p ya no va a la duda (${ps(oDuda).join("+")}): cambia la frase`);
      else if (/¿Cuánto tienes hoy para el pie\?/.test(txt(oDuda)) || !ps(oDuda).includes("sin_pie_despues")) F(`§17 · con el pie 0 ya dicho, tras una duda vuelve la pregunta del pie («${txt(oDuda)}»)`);
      // 17q · si la respuesta a la duda ya habló del pie al contado, el paso no lo repite en el mismo turno (ronda 8, sin-pie).
      let eQ = estadoInicial(); let opsQ: Array<{ id: string; texto: string }> = [];
      const ctxQ = { ...ctx, nuevos: [] } as Ctx;
      for (const x of [{ tipo: "empezar" } as Evento, "Primera", "contrato", { tipo: "dice", texto: "1.900.000 liquidos" } as Evento, "solo", { tipo: "dice", texto: "32" } as Evento]) { const ev = typeof x === "string" ? ({ tipo: "toca", id: opsQ.find((o) => o.texto.includes(x))!.id } as Evento) : x; const r = decidir(eQ, ev, ctxQ); eQ = r.estado; opsQ = r.decision.opciones; }
      const q1 = decidir(eQ, { tipo: "dice", texto: "nada la verdad, no tengo ahorrado. igual se puede invertir?" }, ctxQ);
      if (!ps(q1).includes("duda") || !ps(q1).includes("sin_pie_minimo")) F(`§17 · la frase de prueba de 17q no da duda + pie mínimo (${ps(q1).join("+")}): cambia la frase`);
      else if (/al contado/.test(txt(q1))) F(`§17 · tras la duda, el pie mínimo repite lo del pie al contado («${txt(q1)}»)`);
      // 17r · tras dos veces la misma pregunta del guion, la tercera va corta y la cuarta no se dice (ronda 8, pregunton).
      let eR8 = estadoInicial(); let opsR8: Array<{ id: string; texto: string }> = [];
      for (const x of [{ tipo: "empezar" } as Evento, "Primera", "contrato"]) { const ev = typeof x === "string" ? ({ tipo: "toca", id: opsR8.find((o) => o.texto.includes(x))!.id } as Evento) : x; const r = decidir(eR8, ev, ctx); eR8 = r.estado; opsR8 = r.decision.opciones; }
      const dudasR8 = ["y el mercado va a subir el proximo año?", "y las tasas van a bajar el proximo año?", "y la inflacion va a subir el proximo año?"].map((t) => { const r = decidir(eR8, { tipo: "dice", texto: t }, ctx); eR8 = r.estado; return r; });
      const largaR8 = "¿Cuánto recibes al mes, líquido?";
      if (!dudasR8.every((r) => ps(r).includes("duda"))) F(`§17 · las frases de prueba de 17r ya no van a la duda (${dudasR8.map((r) => ps(r).join("+")).join(" / ")}): cambia las frases`);
      // ⚠ ACTA (10-dic-2026, decisión 1 de Fabrizio): la pregunta ya no vuelve tras cada duda (ni larga ni corta): queda abierta, con
      // «Seguir con las preguntas», y el botón la trae entera.
      else if (dudasR8.some((r) => txt(r).trim() !== "" || r.decision.opciones.map((o) => o.id).join() !== OPC_SEGUIR_GUION.id || r.estado.preguntaAbierta?.tipo !== "dato")) F(`§17 · tras varias dudas la pregunta vuelve o se pierde (${dudasR8.map((r) => `«${txt(r)}» [${r.decision.opciones.map((o) => o.texto).join(", ")}]`).join(" / ")})`);
      else {
        const sigue = decidir(eR8, { tipo: "toca", id: OPC_SEGUIR_GUION.id }, ctx);
        if (!txt(sigue).includes(largaR8)) F(`§17 · «Seguir con las preguntas» no trae la pregunta del guion («${txt(sigue)}»)`);
      }
      // 17s · el dato del turno contestó la pregunta de los botones: no se retoman (ronda 8, preaprobado).
      let eS = estadoInicial();
      for (const t of ["hola, el banco me preaprobo un credito por UF 4.000. busco en ñuñoa", "tengo 45 millones de pie, en uf cuanto es eso?"]) { const r = decidir(eS, { tipo: "dice", texto: t }, ctx); eS = r.estado; if (t.startsWith("tengo")) { if (ps(r).includes("retomar_corto") || r.decision.opciones.some((o) => /UF 1\.200/.test(o.texto))) F(`§17 · tras dar el pie (con una duda), quedan los botones del pie ya contestado (${ps(r).join("+")})`); } }
      // 17t · la primera renta de quien complementa, en la misma frase que otra corrección, va en el acuse (ronda 8, complementa).
      const eT2 = base({ perfil: { renta: dato(3_500_000), compra: dato("dos") } as never, ultimoDato: "renta" as never, preguntaAbierta: { tipo: "dato", clave: "renta2" } as never });
      const rT2 = decidir(eT2, { tipo: "dice", texto: "ella gana 1,2, no 1,5. yo 2" }, { ...ctx, ficha: ficha({ intencion: "corrige", datos: [{ clave: "renta", valor: 2_000_000, unidad: "pesos" }, { clave: "renta2", valor: 1_200_000, unidad: "pesos" }] as never, compra: "dos" as never, corrige: ["renta"] as never }) } as Ctx);
      if (!/2\.000\.000/.test(txt(rT2)) || !/quien complementa[^.]*\$1\.200\.000/.test(txt(rT2))) F(`§17 · la primera renta de quien complementa no va en el acuse de la corrección («${txt(rT2)}»)`);
      // 17u · «¿De cuál te cuento?» guarda lo que preguntó: al elegir, el dividendo (ronda 8, mezcla).
      const eU = base({ cuenta: false, perfil: { renta: dato(2_800_000), pie: dato(964) } as never, mirando: { ...estadoInicial().mirando, lugar: nunoa, tres: enNunoa.slice(0, 3).map((c) => c.id) } });
      const u1 = decidir(eU, { tipo: "dice", texto: "cuanto sale el dividendo?" }, ctx);
      const opU = u1.decision.opciones.find((o) => o.texto === "El 1");
      if (!ps(u1).includes("tres_cual") || !opU) F(`§17 · la frase de prueba de 17u no pregunta de cuál (${ps(u1).join("+")}): cambia la frase`);
      else { const u2 = decidir(u1.estado, { tipo: "toca", id: opU.id }, ctx); if (!/dividendo/i.test(txt(u2))) F(`§17 · al elegir «El 1», la pregunta del dividendo se pierde («${txt(u2)}»)`); }
      // 17v · insiste por un dato que pide cuenta: el «ya dicho» dice por qué (ronda 8, mezcla).
      const eV = base({ cuenta: false, mirando: { ...estadoInicial().mirando, deptoAbierto: dE.id, tarjetasAbiertas: [dE.id] } });
      const v1 = decidir(eV, { tipo: "dice", texto: "y cuanto es el arriendo de este depto?" }, ctx);
      const v2 = decidir(v1.estado, { tipo: "dice", texto: "y cuanto es el arriendo de este depto?" }, ctx);
      // ⚠ ACTA (10-dic-2026, tanda 3, punto C de Fabrizio): «si la persona insiste, no repite la frase». El «ya dicho» dice por qué (es de
      // cada depto) sin volver a nombrar la cuenta, y el botón «Crear mi cuenta» queda. Antes se exigía «sin cuenta» en el texto.
      if (!ps(v2).includes("ya_dicho") || !/de cada depto/.test(txt(v2)) || /sin cuenta|crear tu cuenta/.test(txt(v2))) F(`§17 · insistir por el arriendo sin cuenta: el «ya dicho» no dice por qué, o repite la frase de la cuenta («${txt(v2)}»)`);
      else if (!v2.decision.opciones.some((o) => /^cuenta/.test(o.id))) F(`§17 · insistir por el arriendo sin cuenta deja sin el botón de la cuenta (${v2.decision.opciones.map((o) => o.id).join(", ")})`);
      // 17w · «¿y en Maipú?» con la ficha viendo una pregunta lo contesta el código (ronda 8, fuera).
      const fW = "bueno, y en ñuñoa?";
      const eW = base({});
      const cW = clasificacionDeFicha(ficha({ pregunta: fW, lugar: "Ñuñoa" }), clasificar(fW, eW, UF), eW, UF, fW);
      if (cW.duda || cW.lugar?.nombre !== "Ñuñoa") F("§17 · «¿y en Ñuñoa?» con la ficha va a la duda en vez de mover el mapa");
      // …pero una pregunta de verdad sobre el lugar sigue a la duda, aunque las reglas no la vean.
      const fW3 = "los colegios de ñuñoa son buenos?";
      const cW3 = clasificacionDeFicha(ficha({ intencion: "duda", pregunta: fW3, lugar: "Ñuñoa" } as never), { ...clasificar(fW3, eW, UF), duda: undefined } as never, eW, UF, fW3);
      if (!cW3.duda) F("§17 · «¿los colegios de Ñuñoa son buenos?» pierde la duda por nombrar un lugar");
      // 17x · la duda sabe que la vacancia es fija, el filtro de rinde es bruto, y recibe lo que Franco ya dijo (ronda 8, experto).
      if (!/El 5 % del año vacío es fijo en el cálculo: no se cambia\./.test(REGLAS_DUDA)) F("§17 · la duda no sabe que el 5 % del año vacío es fijo");
      // Ajuste 11 (segunda pasada): varias preguntas, una por una y en corto; la que no se puede, con su nombre y su salida.
      if (!/VARIAS PREGUNTAS EN UN MENSAJE[^\n]*contesta cada una por separado, en el orden en que las hizo, con una frase corta cada una[^\n]*La que no puedes contestar, nómbrala y da la salida en la misma frase\./.test(REGLAS_DUDA)) F("§20 · la duda no contesta varias preguntas una por una, ni nombra la que no puede");
      // 17y · sin pie y «no puedo juntar eso»: tras su duda no siguen los botones del pie que ya dijo que no tiene (ronda 9, sin-pie).
      const eY = base({ perfil: { renta: dato(1_900_000), pie: dato(0) } as never, preguntaAbierta: { tipo: "dato", clave: "pie" } as never, opciones: [{ id: "pie:UF:200", texto: "Sí, UF 200" }, { id: "pie:otro", texto: "Otro monto" }] as never });
      const fY = "no puedo juntar 8 millones asi nomas. con lo del nuevo en cuotas cuanto seria la cuota?";
      const rY = decidir(eY, { tipo: "dice", texto: fY }, { ...ctx, ficha: ficha({ pregunta: "cuánto sería la cuota en un nuevo" }) } as Ctx);
      if (!ps(rY).includes("sin_pie_despues")) F(`§17 · la frase de prueba de 17y ya no retoma el pie en cero (${ps(rY).join("+")}): cambia la frase`);
      else if (rY.decision.opciones.some((o) => o.id.startsWith("pie:UF:"))) F("§17 · tras decir que no tiene pie, siguen los botones «Sí, UF …»");
      // 17z · «¿por qué el 2 vale tanto?» muestra el 2 y la duda contesta el porqué (ronda 9, pregunton).
      const eZ = base({ cuenta: false, perfil: { renta: dato(2_800_000), pie: dato(964) } as never, mirando: { ...estadoInicial().mirando, lugar: nunoa, tres: enNunoa.slice(0, 3).map((c) => c.id) } });
      const fZ = "oye y por q el 2 vale tanto siendo de 1 dormitorio?";
      const rZ = decidir(eZ, { tipo: "dice", texto: fZ }, { ...ctx, ficha: ficha({ pregunta: "por qué el 2 vale tanto", depto: 2 }) } as Ctx);
      const pZ = ps(rZ);
      if (!pZ.includes("tres_detalle") || !pZ.includes("duda") || pZ.indexOf("duda") < pZ.indexOf("tres_detalle")) F(`§17 · un porqué sobre uno de sus 3 no llega a la duda (${pZ.join("+")})`);
      const rZ2 = decidir(eZ, { tipo: "dice", texto: "y el 2?" }, { ...ctx, ficha: ficha({ pregunta: "y el 2", depto: 2 }) } as Ctx);
      if (ps(rZ2).includes("duda")) F(`§17 · «¿y el 2?» manda a la duda lo que el código ya contesta (${ps(rZ2).join("+")})`);
      // 17z2 · el lector sabe que un dato dentro de una pregunta también se afirma (ronda 9, sin-pie: la renta se perdía).
      if (!/Un dato dicho dentro de una pregunta también lo afirma/.test(REGLAS_LECTOR)) F("§17 · el lector no sabe que un dato dentro de una pregunta se afirma");
      // 17aa · el mismo mapa no se vuelve a describir cuando lo que pidió va a la duda (ronda 9, fuera: tres veces «En Maipú te alcanzan 53…»).
      {
        let eA = estadoInicial();
        const fA = "y no hay otros deptos mas baratos o algo asi? el mapa no me muestra nada";
        // Acta (tanda 6b, 11-dic-2026, punto 4): con 2.000.000 y 20 millones le alcanza 1 en Ñuñoa, y el típico de uno no se dice; sin el
        // típico, la línea de la zona es la misma del turno anterior y no se repite (bien). La frase de prueba necesita varios que le alcancen.
        const pasosA: Array<[string, Ficha | null]> = [["Muéstrame Ñuñoa", null], ["gano 3.000.000 y tengo 40 millones de pie", null], [fA, ficha({ pregunta: "no hay otros más baratos" })], [fA, ficha({ pregunta: "no hay otros más baratos" })]];
        const rsA = pasosA.map(([t, fi]) => { const r = decidir(eA, { tipo: "dice", texto: t }, { ...ctx, ficha: fi } as Ctx); eA = r.estado; if (t.startsWith("gano")) eA = { ...eA, modo: "libre", preguntaAbierta: null }; return r; });
        const m3 = ps(rsA[2]).filter((x) => x.startsWith("mostrar")), m4 = ps(rsA[3]).filter((x) => x.startsWith("mostrar"));
        if (!m3.length || !ps(rsA[2]).includes("duda")) F(`§17 · la frase de prueba de 17aa ya no describe el mapa con una duda (${ps(rsA[2]).join("+")}): cambia la frase`);
        else if (m4.length || !ps(rsA[3]).includes("duda")) F(`§17 · el mismo mapa se describe otra vez junto a la duda (${ps(rsA[3]).join("+")})`);
      }
      // 17ab · el arriendo sin cuenta dice la cuenta una sola vez (ronda 9, preaprobado: «Para ver un depto creas tu cuenta…» y «…al crear tu cuenta»).
      const vAb = decidir(eU, { tipo: "dice", texto: "y el 2 cuanto arriendo da? o ese tambien pide cuenta" }, ctx);
      if (!ps(vAb).includes("depto_datos")) F(`§17 · la frase de prueba de 17ab ya no pregunta por el arriendo del 2 (${ps(vAb).join("+")}): cambia la frase`);
      else if (ps(vAb).includes("tema_cuenta")) F(`§17 · el arriendo sin cuenta nombra la cuenta dos veces (${ps(vAb).join("+")})`);
      // 17ac · tras «Seguir mirando», «Crear mi cuenta» no vuelve solo (ronda 9, preaprobado y mezcla).
      if (!v1.decision.opciones.some((o) => o.texto === "Crear mi cuenta")) F("§17 · la frase de prueba de 17ac ya no ofrece crear la cuenta: cambia la frase");
      else {
        const vS = decidir(decidir(eV, { tipo: "toca", id: "seguir" }, ctx).estado, { tipo: "dice", texto: "y cuanto es el arriendo de este depto?" }, ctx);
        if (vS.decision.opciones.some((o) => o.texto === "Crear mi cuenta")) F("§17 · tras «Seguir mirando», el arriendo vuelve a ofrecer «Crear mi cuenta»");
      }
      // 17ad · lo que queda al mes dice con palabras si sobra o lo pone él (ronda 9, mezcla: «¿ese 75 mil me sobra o lo pongo yo?»).
      if (!/a favor/.test(textoDe({ p: "depto_datos", d: { ref: "el 1", flujo: 75_179 } } as never, 1)) || !/de tu bolsillo/.test(textoDe({ p: "depto_datos", d: { ref: "el 1", flujo: -75_179 } } as never, 1))) F("§17 · lo que queda al mes no dice si sobra o si lo pone él");
      // 17ae · el filtro de lo que rinde dice que es en bruto (ronda 9, experto: «4.284 que rinden más de 5 %» respondió a un cap rate neto).
      if (!/rinden más de 5 % en bruto/.test(etiquetaZona(null, { rindeMin: 5 }))) F(`§17 · el filtro de lo que rinde no dice «en bruto» («${etiquetaZona(null, { rindeMin: 5 })}»)`);
      // Ronda 11 (experto): la duda recibe el mensaje entero cuando la parte que salió como duda no lo es entero.
      const vEsc = variableDuda({ e: base({}), despues: "", pregunta: "no me respondes. un número", escrito: "no me respondes. te lo pido directo: cap rate neto en Ñuñoa. un número" });
      if (!/SU MENSAJE ENTERO[^\n]*«no me respondes\. te lo pido directo: cap rate neto en Ñuñoa\. un número»/.test(vEsc) || /SU MENSAJE ENTERO/.test(variableDuda({ e: base({}), despues: "", pregunta: "x", escrito: "x" }))) F("§17 · la duda no recibe el mensaje entero de la persona");
      const rutaEsc = sinComentarios(leer("src/app/api/asesoria/conversar/route.ts"));
      if (!/variableDuda\(\{[^}]*escrito: ev\.tipo === "dice" \? ev\.texto : undefined(?:, comparacion)? \}\)/.test(rutaEsc)) F("§17 · la ruta no le pasa a la duda el mensaje entero");
      if (!/LO QUE FRANCO YA DIJO[^\n]*\n- «hola»/.test(variableDuda({ e: base({}), despues: "", pregunta: "x", antes: ["hola"] }))) F("§17 · la duda no recibe lo que Franco ya dijo");
      if (!/antes: francoDe\(b\.franco\)/.test(sinComentarios(leer("src/app/api/asesoria/conversar/route.ts"))) || !/antes: ultimoFranco/.test(sinComentarios(leer("scripts/eval/franco-conversa/simulados.ts")))) F("§17 · la ruta o el simulador no le pasan a la duda lo que Franco ya dijo");
    }
    // 18 · PASADA DE FABRIZIO CON EL LECTOR (05-dic-2026): el estado no se pega, el radio es uno solo y la zona cercana es la más cercana.
    {
      const ps = (r: ReturnType<typeof decidir>) => r.decision.partes.map((x) => x.p);
      const base18 = (x: Partial<EstadoConversacion>): EstadoConversacion => ({ ...estadoInicial(), modo: "libre", ...x });
      // 18a · las opciones son del último mensaje y de su depto: tras «UF 200 en pesos» los botones del depto van con la línea que lo
      //       nombra; al cambiar de zona la vista de los 3 se cierra y el depto de los botones es de la zona nueva.
      let eP = estadoInicial();
      const pasosP = ["Muéstrame Ñuñoa", "gano 3.000.000 y tengo 40 millones de pie", "toca:si", "háblame del 1", "y UF 200 cuanto es en pesos?", "muéstrame Providencia"];
      const rsP = pasosP.map((x) => { const r = decidir(eP, x.startsWith("toca:") ? { tipo: "toca", id: x.slice(5) } : { tipo: "dice", texto: x }, ctx); eP = r.estado; return r; });
      const [rTres, rUno, rPesos, rProv] = [rsP[2], rsP[3], rsP[4], rsP[5]];
      if (!rTres.estado.mirando.tres.length || !rUno.decision.opciones.some((o) => OPCION_DE_DEPTO.test(o.id))) F(`§18 · el escenario de 18a ya no muestra los 3 y un depto con sus puertas (${ps(rTres).join("+")} / ${ps(rUno).join("+")}): cambia los pasos`);
      else {
        if (!ps(rPesos).includes("tema_pesos")) F(`§18 · la frase de prueba de 18a ya no contesta pesos (${ps(rPesos).join("+")}): cambia la frase`);
        // ⚠ ACTA (10-dic-2026, tanda 3, punto A2): los botones del depto salen solo en la respuesta que habla de él. Antes quedaban con la
        // línea «¿Seguimos con el 1?» (retomar_depto, retirada).
        else if (rPesos.decision.opciones.some((o) => OPCION_DE_DEPTO.test(o.id))) F(`§18 · tras «UF 200 en pesos» quedan los botones del depto (${ps(rPesos).join("+")})`);
        else if (/[Ss]eguimos con/.test(textoDecision(rPesos.decision, rPesos.estado.turno))) F("§18 · tras «UF 200 en pesos» cierra con «seguimos con…»");
        if (rProv.estado.mirando.lugar?.nombre !== "Providencia" || rProv.estado.mirando.tres.length) F(`§18 · al cambiar de zona, la vista de los 3 no se cierra (lugar ${rProv.estado.mirando.lugar?.nombre}, tres ${rProv.estado.mirando.tres.length})`);
        const idProv = rProv.decision.opciones.map((o) => o.id).find((id) => OPCION_DE_DEPTO.test(id))?.replace(OPCION_DE_DEPTO, "");
        if (idProv && !enLugar(U.find((c) => c.id === idProv)!, rProv.estado.mirando.lugar!)) F(`§18 · tras cambiar a Providencia quedan los botones de un depto de otra zona (${idProv})`);
      }
      // 18b · la pantalla obedece: sin 3 en el estado, los números salen del mapa (asesoria.tsx › aplicarAcciones).
      const apl = cuerpoDe(sinComentarios(leer("src/app/explorar/asesoria/asesoria.tsx")), "const aplicarAcciones =");
      if (!/if \(!estado\.mirando\.tres\.length && !acciones\.some\(\(c\) => c\.tipo === "tres"\) && \(tres\?\.length \?\? 0\) > 0\) \{\s*setTres\(null\);/.test(apl)) F("§18 · la pantalla no cierra los 3 cuando el estado ya no los tiene");
      // 18c · un solo radio: el círculo del mapa convierte metros a grados con la misma Tierra que `distanciaM`.
      if (Math.abs(distanciaM({ lat: 0, lng: 0 }, { lat: 1, lng: 0 }) - M_POR_GRADO) > 0.5) F("§18 · M_POR_GRADO no es el metro por grado de distanciaM");
      const fMapa = sinComentarios(leer("src/app/explorar/mapa-explorar.tsx")), iPc = fMapa.indexOf("function puntosCirculo(");
      const pc = iPc < 0 ? "" : fMapa.slice(iPc, fMapa.indexOf("\n}", iPc));
      if (!/radioM \/ M_POR_GRADO,/.test(pc) || !/radioM \/ \(M_POR_GRADO \* Math\.cos/.test(pc)) F("§18 · el círculo del mapa no usa M_POR_GRADO: contar y dibujar miden distinto");
      // 18d · «cerca del metro Ñuñoa» es la estación, no la comuna (el lugar dicho entra con su tipo).
      const rM = decidir(estadoInicial(), { tipo: "dice", texto: "muéstrame cerca del metro Ñuñoa" }, ctx);
      if (rM.estado.mirando.lugar?.tipo !== "estacion" || rM.estado.mirando.lugar?.nombre !== "Ñuñoa") F(`§18 · «cerca del metro Ñuñoa» queda como ${rM.estado.mirando.lugar?.tipo} ${rM.estado.mirando.lugar?.nombre}`);
      // 18e · la zona cercana que se propone es la primera de `cercanas` con algún depto: un depto cerca gana a cinco lejos.
      const ll = buscarLugar("metro Los Leones")!.lugar!;
      const vec = cercanas(ll);
      const molde = U.find((c) => c.comprar[30])!;
      const en = (v: { lat: number; lng: number }, i: number): Candidato => ({ ...molde, id: `sx-${i}`, lat: v.lat, lng: v.lng });
      const Ux = [en(vec[0], 0), ...[1, 2, 3, 4, 5].map((i) => en(vec[vec.length - 1], i))];
      const perfilX = { topeUF: molde.precioUF + 1, plazo: 30 as PlazoMascara };
      const altX = alternativa(Ux, medirZona(Ux, ll, perfilX, {}, UF), perfilX, UF, []);
      const primera = vec.find((v) => nDe(medirZona(Ux, v, perfilX, {}, UF)) > 0);
      if (!altX || !primera || altX.lugar?.nombre !== primera.nombre) F(`§18 · la zona cercana propuesta no es la más cercana con algún depto (propone ${altX?.lugar?.nombre}, la más cercana con deptos es ${primera?.nombre})`);
      // 18f · un saludo no es una pregunta: con datos y sin pregunta no hay duda (ni por las reglas, ni por la ficha que anota «hola»).
      const fSal = "hola, gano como 2 palos y medio, tengo 30 de pie y quiero algo de 2 dormitorios cerca del metro Salvador";
      if (clasificar(fSal, estadoInicial(), UF).duda || clasificar("hola, buenas tardes", estadoInicial(), UF).duda) F("§18 · un saludo se lee como una duda");
      const fichaSal = { intencion: "da_datos", datos: [], tipo_renta: null, compra: null, corrige: [], lugar: null, dormitorios: null, depto: null, eco: false, al_contado: false, pregunta: "hola" } as unknown as Ficha;
      if (clasificacionDeFicha(fichaSal, { datos: {}, duda: { texto: "hola", sobre: null } }, estadoInicial(), UF, "hola").duda) F("§18 · la ficha con «hola» como pregunta manda a la duda");
      if (!/ni un saludo como «hola», ni lo que quiere o busca/.test(REGLAS_LECTOR)) F("§18 · el lector no sabe que un saludo o lo que busca no es una pregunta");
      // 18g · comparar dos zonas lo contesta el código: las cifras de las dos y un botón por zona. TANDA 8 (11-dic-2026, láminas 18 y 18a,
      // decisión de Fabrizio): ya no es un párrafo con «¿Cuál te muestro?» ni deja el mapa quieto. Son tres piezas —la frase corta, la tabla
      // (el mismo bloque «comparacion_mapa» de los deptos) y la conclusión— y el mapa encuadra las dos zonas (el comando «mostrar» con
      // `zonas`), sin elegir una: el estado no cambia de lugar.
      const rCmp = decidir(estadoInicial(), { tipo: "dice", texto: "¿Ñuñoa o Providencia?" }, ctx);
      const zN = medirZona(U, buscarLugar("Ñuñoa")!.lugar!, null, {}, UF);
      const tabla = mensajesDe(rCmp.decision.partes, rCmp.estado.turno, () => "").find((m) => m.tipo === "comparacion_mapa") as Extract<MensajeFranco, { tipo: "comparacion_mapa" }> | undefined;
      const mZonas = rCmp.decision.acciones.find((a) => a.tipo === "mostrar") as Extract<Comando, { tipo: "mostrar" }> | undefined;
      if (ps(rCmp).join("+") !== "zonas_tabla+zonas_conclusion" || rCmp.decision.modelo || rCmp.estado.mirando.lugar) F(`§18 · «¿Ñuñoa o Providencia?» no lo contesta el código en tres piezas o elige una zona (${ps(rCmp).join("+")})`);
      else if (!tabla || tabla.columnas.join() !== "Ñuñoa,Providencia" || tabla.filas[0]?.v[0] !== miles(zN.convienen) || tabla.texto !== "Estas son las dos comunas, lado a lado." || rCmp.decision.opciones.map((o) => o.id).join() !== "lugar:Ñuñoa,lugar:Providencia") F("§18 · la comparación no trae la tabla de las dos zonas o sus botones");
      else if (mZonas?.zonas?.map((z) => z.nombre).join() !== "Ñuñoa,Providencia" || mZonas.lugar !== null) F("§18 · al comparar dos zonas el mapa no encuadra las dos");
      // 18h · «Santiago»: todo Santiago es la ciudad; Santiago Centro, la comuna; suelto, la pregunta con dos botones. «Muéstrame todos» quita los dormitorios.
      for (const t of ["Todos los que convienen en Santiago", "muéstrame todo Santiago", "quiero ver Santiago entero"]) { const r = decidir(base18({ mirando: { ...estadoInicial().mirando, lugar: buscarLugar("Ñuñoa")!.lugar! } }), { tipo: "dice", texto: t }, ctx); if (r.estado.mirando.lugar) F(`§18 · «${t}» queda en ${r.estado.mirando.lugar.nombre}, no en toda la ciudad`); }
      if (decidir(estadoInicial(), { tipo: "dice", texto: "muéstrame Santiago Centro" }, ctx).estado.mirando.lugar?.nombre !== "Santiago") F("§18 · «Santiago Centro» no es la comuna de Santiago");
      const rSt = decidir(estadoInicial(), { tipo: "dice", texto: "muéstrame Santiago" }, ctx);
      if (!ps(rSt).includes("santiago_cual") || rSt.decision.opciones.map((o) => o.id).join() !== "ciudad,lugar:Santiago" || rSt.estado.mirando.lugar) F(`§18 · «Santiago» suelto no pregunta si es la ciudad o la comuna (${ps(rSt).join("+")})`);
      const fichaSt = { intencion: "pide_ver", datos: [], tipo_renta: null, compra: null, corrige: [], lugar: "Santiago", dormitorios: null, depto: null, eco: false, al_contado: false, pregunta: null } as unknown as Ficha;
      const tSt = "quiero ver santiago entero";
      if (clasificacionDeFicha(fichaSt, clasificar(tSt, estadoInicial(), UF), estadoInicial(), UF, tSt).lugar) F("§18 · con la ficha, «Santiago entero» queda en la comuna");
      const rTodos = decidir(base18({ mirando: { ...estadoInicial().mirando, lugar: buscarLugar("Ñuñoa")!.lugar!, filtro: { dormitorios: [2] } } }), { tipo: "dice", texto: "muéstrame todos" }, ctx);
      if (rTodos.estado.mirando.filtro.dormitorios) F("§18 · «muéstrame todos» deja el filtro de dormitorios");
      // 18i · «¿Por qué el 1?»: con cuenta, la razón con su cifra; sin cuenta, la razón y que la cifra la ve al crear su cuenta.
      const tresN = U.filter((c) => c.comuna === "Ñuñoa" && c.comprar[30]).slice(0, 3);
      const capMax = tresN.reduce((a, c) => ((capRate(c, UF) ?? -1) > (capRate(a, UF) ?? -1) ? c : a));
      const iMax = tresN.indexOf(capMax) + 1;
      const ePq = (cuenta: boolean) => base18({ cuenta, mirando: { ...estadoInicial().mirando, lugar: buscarLugar("Ñuñoa")!.lugar!, tres: tresN.map((c) => c.id), porQue: { [capMax.id]: "rinde" } } as never });
      const tPq = (cuenta: boolean) => { const r = decidir(ePq(cuenta), { tipo: "dice", texto: `por qué el ${iMax}?` }, ctx); return r.decision.partes.filter((x) => x.p === "explica_uno").map((x) => textoDe(x, r.estado.turno)).join(" "); };
      const conC = tPq(true), sinC = tPq(false);
      if (!conC || !sinC) F(`§18 · la frase de prueba de 18i ya no explica el ${iMax}: cambia el escenario`);
      else {
        if (!conC.includes(`(${pct(Math.round(capRate(capMax, UF)! * 1000) / 10)} al año, antes de gastos)`) || /al crear tu cuenta/.test(conC)) F(`§18 · con cuenta, «¿por qué el ${iMax}?» no dice la cifra de su razón («${conC}»)`);
        if (!/más rinde/.test(sinC) || !/La cifra la ves al crear tu cuenta\./.test(sinC) || /% al año/.test(sinC)) F(`§18 · sin cuenta, «¿por qué el ${iMax}?» no dice que la cifra la ve al crear su cuenta («${sinC}»)`);
      }
      // Un recorrido del guion con frases y botones (por id, o por texto exacto del botón).
      const guion18 = (pasos: string[]) => {
        let eg = estadoInicial(); let opsg: Array<{ id: string; texto: string }> = [];
        return pasos.map((x) => {
          const ev: Evento = x === "empezar" ? { tipo: "empezar" } : x.startsWith("toca:") ? { tipo: "toca", id: opsg.find((o) => o.texto === x.slice(5) || o.id === x.slice(5))?.id ?? x.slice(5) } : { tipo: "dice", texto: x };
          const r = decidir(eg, ev, ctx); eg = r.estado; opsg = r.decision.opciones; return r;
        });
      };
      const txt18 = (r: ReturnType<typeof decidir>) => r.decision.partes.filter((x) => x.p !== "duda").map((x) => textoDe(x, r.estado.turno)).join(" ");
      // 18j · la preaprobación dicha en medio del guion: se anota diciéndola, el tope sale de ella y no se piden renta, edad ni deudas.
      const gj = guion18(["empezar", "toca:Primera vez", "el banco me preaprobó UF 4.000", "toca:pie:UF:1200"]);
      if (!/^Anotado, preaprobación por UF 4\.000\./.test(txt18(gj[2])) || !ps(gj[2]).includes("preaprobado_pie") || gj[2].estado.preguntaAbierta?.tipo !== "dato" || (gj[2].estado.preguntaAbierta as { clave?: string }).clave !== "pie") F(`§18 · la preaprobación en el guion no se anota diciéndola o no pregunta por el pie («${txt18(gj[2])}»)`);
      if (!gj[3].estado.tope?.pre || gj.slice(2).some((r) => ps(r).some((x) => x === "guion" || x === "pedir_renta" || x === "pedir_edad" || x === "pedir_deudas"))) F(`§18 · con la preaprobación, el guion sigue pidiendo datos o el tope no sale de ella (${gj.slice(2).map((r) => ps(r).join("+")).join(" / ")})`);
      // 18k · renta o pie fuera de rango: Franco confirma antes de anotar; el no vuelve a pedir el dato y el sí lo anota.
      const gk = guion18(["empezar", "toca:Primera vez", "toca:Con contrato", "gano 80.000.000", "toca:no"]);
      if (!/¿Son \$80\.000\.000 al mes, líquido\?/.test(txt18(gk[3])) || tiene(gk[3].estado, "renta")) F(`§18 · una renta de $80.000.000 se anota sin confirmar («${txt18(gk[3])}»)`);
      if ((gk[4].estado.preguntaAbierta as { clave?: string } | null)?.clave !== "renta" || tiene(gk[4].estado, "renta")) F("§18 · tras «No, otro monto», el guion no vuelve a pedir la renta");
      const gk2 = guion18(["gano 150.000 y tengo 30 millones de pie", "toca:si"]);
      if (!/¿Son \$150\.000 al mes, líquido\?/.test(txt18(gk2[0])) || !tiene(gk2[0].estado, "pie") || valorDe<number>(gk2[1].estado, "renta") !== 150_000) F("§18 · una renta de $150.000 no se confirma, o el sí no la anota, o el pie de la misma frase se pierde");
      if (!/¿Son UF [\d.]+ para el pie\?/.test(txt18(guion18(["tengo 900 millones de pie"])[0]))) F("§18 · un pie de 900 millones se anota sin confirmar");
      // 18l · complementar renta antes que la edad: se salta solo si ya lo dijo.
      const gl = guion18(["gano 150.000 y tengo 30 millones de pie", "toca:si"]);
      if ((gl[1].estado.preguntaAbierta as { clave?: string } | null)?.clave !== "compra" || ps(gl[1]).includes("pedir_edad")) F(`§18 · con la tarjeta estimada, pasa a la edad sin preguntar si complementa renta (${ps(gl[1]).join("+")})`);
      const gl2 = guion18(["compro solo, gano 150.000 y tengo 30 millones de pie", "toca:si"]);
      if ((gl2[1].estado.preguntaAbierta as { clave?: string } | null)?.clave !== "edad") F(`§18 · si ya dijo que compra solo, se le vuelve a preguntar (${ps(gl2[1]).join("+")})`);
      // 18m · las dos puertas en dos lugares más: la tarjeta de los 3 en el computador y la tarjeta del mapa con Franco abierto.
      const tresF = sinComentarios(leer("src/app/explorar/asesoria/tres.tsx")), iTT = tresF.indexOf("export function TarjetaTres("), tresSrc = iTT < 0 ? "" : tresF.slice(iTT, tresF.indexOf("\n}", iTT));
      const iP = tresSrc.indexOf("p.alInvertir && p.notaVer ?");
      const dosTres = iP < 0 ? "" : tresSrc.slice(iP, tresSrc.indexOf(") : <button", iP));
      if (!/onClick=\{\(ev\) => \{ ev\.stopPropagation\(\); p\.alVer\(\); \}\}[^>]*>\{K\.tarjeta\.ver\}<\/button>\s*<span className="as-puerta-nota">\{p\.notaVer\}<\/span>/.test(dosTres)
        || !/onClick=\{\(ev\) => \{ ev\.stopPropagation\(\); p\.alInvertir!\(\); \}\}[^>]*>\{INVERTIR_CON_FRANCO\}<\/button>\s*<span className="as-puerta-nota">\{NOTA_INVERTIR\}<\/span>/.test(dosTres)) F("§18 · la tarjeta de los 3 no lleva las dos puertas con sus notas");
      const asSrc = sinComentarios(leer("src/app/explorar/asesoria/asesoria.tsx")), iPanel = asSrc.indexOf("const panelTres =");
      const panel = iPanel < 0 ? "" : asSrc.slice(iPanel, asSrc.indexOf(") : null;", iPanel));
      if (!/conversa \? \{ alInvertir: \(\) => tocarConversa\(\{ id: `avanzar:\$\{pin\.avisoId\}`, texto: INVERTIR_CON_FRANCO \}\), notaVer: notaVer\(\{ cuenta: !p\.sinCuenta, creditos: p\.sinCuenta \? null : p\.creditos \?\? null \}\) \}/.test(panel)) F("§18 · en el computador, la tarjeta de los 3 no recibe «Invertir con Franco» por la conversación ni la nota de «Ver este depto»");
      // ⚠ ACTA (08-dic-2026, rediseño E de Franco en el depto): la tarjeta gana una rama antes, «Comparar con el de …» (la vuelta de «Elegir
      // otro en el mapa»), que reemplaza a las dos puertas y al botón de Invertir; por eso la rama es `) : dosPuertas ? (` y los botones
      // de abajo llevan `!comparar &&`. Lo que se fija de las dos puertas y de «Ya está en Mis deptos» no cambia.
      // ⚠ ACTA (09-dic-2026, el recorrido de la página, tanda 0): el modo de elegir otro en el mapa salió (lo reemplazan los tres parecidos de la lámina 15b); la rama vuelve a ser `{dosPuertas ? (` y los botones de abajo, sin `!comparar &&`.
      // ⚠ ACTA (09-dic-2026, corrección de la tanda 1 a mediodía, lámina 14: Franco es el círculo). La rama de las dos puertas va después de la de «Comparar con este»
      // (lámina 14c): `) : dosPuertas ? (`. Lo que se fija de las dos puertas y de «Ya está en Mis deptos» no cambia.
      const pinSrc = sinComentarios(leer("src/app/explorar/tarjeta-pin.tsx")), iDos = pinSrc.indexOf(") : dosPuertas ? (");
      const dosPin = iDos < 0 ? "" : pinSrc.slice(iDos, pinSrc.indexOf(") : sinCuenta ? (", iDos));
      if (!/const dosPuertas = !!notaVer && !!invierte && !informe/.test(pinSrc) || !/\{invierte && !dosPuertas && !enMis && \(/.test(pinSrc)
        || !/onClick=\{\(\) => alAnalizar\(p\)\}[^]*?<\/button>\s*<span className="ex-puerta-nota" data-explorar="nota-ver">\{notaVer\}<\/span>/.test(dosPin)
        || !/<BotonInvierte [^>]*alTocar=\{\(\) => alInvertir!\(p\)\} etiqueta=\{INVERTIR_CON_FRANCO\} \/>\s*<span className="ex-puerta-nota" data-explorar="nota-invertir">\{NOTA_INVERTIR\}<\/span>/.test(dosPin)) F("§18 · la tarjeta del mapa no lleva las dos puertas con sus notas");
      const cliSrc = sinComentarios(leer("src/app/explorar/explorar-cliente.tsx")), iTp = cliSrc.indexOf("<TarjetaPin");
      // 18w · YA FIRMADO (06-dic-2026, Fabrizio): un depto con la orden firmada no ofrece «Invertir con Franco» otra vez; dice «Ya está en Mis
      // deptos» y enlaza a ese depto. En las dos tarjetas de los 3 (teléfono y computador), en la tarjeta del mapa y en la franja del informe.
      // Acta (15-dic-2026, Mis deptos con su propia puerta): desde que Mis deptos lista también los informes sin orden, «está en Mis deptos»
      // dejó de decir «firmó»; el dato que decide esto se llama `firmado` (la prop de la franja, el campo del informe, la respuesta de
      // firmar-depto) y `urlFirmado` en las tarjetas de los 3. La regla no cambia: solo el nombre, y estos predicados leen el nombre nuevo.
      if (YA_EN_MIS_DEPTOS !== "Ya está en Mis deptos") F("§18 · el enlace al depto firmado no dice «Ya está en Mis deptos»");
      const yaTres = tresF.match(/\{p\.urlFirmado\s*\?\s*(?:\(\s*<div className="as-puerta">\s*)?<a className="as-puerta-b[^"]*" href=\{p\.urlFirmado\} onClick=\{\(ev\) => ev\.stopPropagation\(\)\} data-asesoria="tres-mis-deptos">\{YA_EN_MIS_DEPTOS\}<\/a>(?:\s*<\/div>\s*\))?\s*:\s*(?:\(\s*<div className="as-puerta">\s*)?<button type="button" className="as-puerta-b[^"]*" onClick=\{\(ev\) => \{ ev\.stopPropagation\(\); p\.alInvertir!\(\); \}\} data-asesoria="tres-invertir">\{INVERTIR_CON_FRANCO\}<\/button>/g) ?? [];
      const asMis = asSrc.match(/urlFirmado=\{urlFirmado\(pin\.avisoId\)\}/g) ?? [];
      if (yaTres.length !== 2 || !/const urlFirmado = \(id: string\) => \(p\.misDeptos\?\.includes\(id\) \? urlDepto\(id\) : undefined\);/.test(asSrc) || asMis.length !== 2)
        F("§18 · una tarjeta de los 3 ofrece «Invertir con Franco» por un depto que ya está en Mis deptos");
      if (!/const enMis = !!invierte && etiquetaInvertir\?\.\(p\) === INVERTIR_CON_FRANCO && !!misDeptos\?\.includes\(p\.avisoId\);/.test(pinSrc)
        || !/const yaEnMis = <a className="inv-boton" href=\{urlDepto\(p\.avisoId\)\}[^>]*>\{YA_EN_MIS_DEPTOS\}<\/a>;/.test(pinSrc)
        || !/\{enMis \? yaEnMis : <>\s*<BotonInvierte /.test(dosPin) || !/\{invierte && !dosPuertas && enMis && yaEnMis\}/.test(pinSrc))
        F("§18 · la tarjeta del mapa ofrece «Invertir con Franco» por un depto que ya está en Mis deptos");
      const cliMis = sinComentarios(leer("src/app/explorar/explorar-cliente.tsx"));
      if ((cliMis.match(/misDeptos=\{misDeptosVivos\}/g) ?? []).length !== 2 || !/useState<string\[\]>\(misDeptos\)/.test(cliMis)
        || !/if \(sumado === "si" \|\| sumado === "ya"\) setMisDeptosVivos\(/.test(cliMis))
        F("§18 · el mapa no le pasa a las tarjetas los deptos firmados (también los que firma en esta visita)");
      const infV2 = sinComentarios(leer("src/lib/invierte-v2/informe.ts")), franja = sinComentarios(leer("src/components/invierte/FranjaInvierte.tsx"));
      if (!/\.from\("inv_deptos"\)\.select\("aviso_id"\)\.eq\("user_id", userId\)\.eq\("aviso_id", avisoId\)\.eq\("estado", "elegido"\)/.test(infV2) || !/flujoV2: urlContacto\([^)]*\), firmado \}/.test(infV2)
        || !/const yaEnMis = !!flujoV2 && firmado && !demo;/.test(franja)
        || !/\{yaEnMis \? \(\s*<a className="inv-franja-btn" href=\{urlDepto\(depto\.avisoId\)\}[^>]*>\{FRANJA_VER_DEPTO\}<\/a>\s*\) : inscrito \?/.test(franja)
        || !/\{yaEnMis \? \(\s*<p className="inv-franja-t"[^>]*>\{YA_EN_MIS_DEPTOS\}<\/p>/.test(franja)
        || !/firmado=\{!!invierte\.firmado\}/.test(sinComentarios(leer("src/components/guia/InformeDeAviso.tsx"))))
        F("§18 · el informe de un depto que ya está en Mis deptos ofrece «Invertir con Franco» en vez de llevar al depto");
      if (!/notaVer=\{filtroAsesoria \? notaVer\(\{ cuenta: !sinCuenta, creditos: creditosChat \}\) : null\}/.test(iTp < 0 ? "" : cliSrc.slice(iTp, cliSrc.indexOf("/>", iTp)))) F("§18 · la tarjeta del mapa no recibe la nota de «Ver este depto» con Franco abierto");
      // 18v · en el teléfono la tarjeta del mapa se apoya encima de la barra de Franco (revisión visual del 05-dic-2026: a 390 × 844 la barra
      // tapaba «Ver este depto» e «Invertir con Franco»). La altura es la misma que la asesoría le avisa al mapa (alTapar).
      if (!/style=\{abajo > 0 \? \{ bottom: abajo \} : undefined\}/.test(pinSrc.slice(pinSrc.indexOf('className="ex-tarjeta-wrap"') - 60, pinSrc.indexOf('className="ex-tarjeta-wrap"') + 200))
        || !/abajo=\{filtroAsesoria \? aireAsesoria\?\.abajo \?\? 0 : 0\}/.test(iTp < 0 ? "" : cliSrc.slice(iTp, cliSrc.indexOf("/>", iTp)))
        || !/alTapar=\{setAireAsesoria\}/.test(cliSrc)) F("§18 · en el teléfono la tarjeta del mapa no sube sobre la barra de Franco");
      // 18w · «Verlos todos en el mapa» (revisión visual del 05-dic-2026): Franco muestra el mapa sin sus 3 y la tira de los 3 seguía encima,
      // con los puntos sin poder tocarse. Mostrar sin «tres» saca la vista de los 3, y «Ver el mapa» no la reabre.
      const iAp = asSrc.indexOf("const aplicarAcciones ="), aplicar = iAp < 0 ? "" : asSrc.slice(iAp, asSrc.indexOf("const volverDeVistaFranco", iAp));
      if (!/if \(acciones\.some\(\(c\) => c\.tipo === "mostrar"\) && !acciones\.some\(\(c\) => c\.tipo === "tres"\) && \(tres\?\.length \?\? 0\) > 0\) \{\s*setFueraTres\(true\);\s*if \(pliega === "tres"\) pliega = "mapa";\s*cambiar\(\(x\) => \(x\.vista === "tres" \? \{ \.\.\.x, vista: "mapa" \} : x\)\);/.test(aplicar)
        || !/const plegar = \(\) => cambiar\(\(x\) => \(\{ \.\.\.x, vista: !esPC && tres && !fueraTres \? "tres" : "mapa" \}\)\);/.test(asSrc)) F("§18 · «Verlos todos en el mapa» deja la tira de los 3 encima del mapa");
      // 18o · sin pie y sin nuevos: no promete nuevos, dice con cuánto pie le alcanza un usado y, sin cuenta, ofrece avisarle (pide cuenta).
      const sinPie18 = (cuenta: boolean) => {
        const ctxSN = { ...ctx, nuevos: [] }; let eo = estadoInicial({ cuenta }); let opso: Array<{ id: string; texto: string }> = [];
        return ["Muéstrame Irarrázaval", "1,5 millones", "toca:g:compra:solo", "no tengo pie", "toca:aviso:si"].map((x) => {
          const ev: Evento = x.startsWith("toca:") ? { tipo: "toca", id: opso.find((o) => o.id === x.slice(5))?.id ?? x.slice(5) } : { tipo: "dice", texto: x };
          const r = decidir(eo, ev, ctxSN); eo = r.estado; opso = r.decision.opciones; return r;
        });
      };
      const so = sinPie18(false), so3 = txt18(so[3]);
      if (!ps(so[3]).includes("sin_pie_minimo") || !/Con unas UF [\d.]+ de pie/.test(so3) || !/prefieres que te avise cuando entre algo que te alcance\?/.test(so3) || !so[3].decision.opciones.some((o) => o.id === "aviso:si" && o.texto === "Avísame") || /te aviso cuando (?:tenga|haya) (?:proyectos|nuevos)/.test(so3)) F(`§18 · sin pie y sin cuenta, Franco no ofrece avisarle con cuenta, o promete nuevos («${so3}»)`);
      if (!ps(so[4]).includes("hoja_cuenta") || !so[4].decision.acciones.some((a) => a.tipo === "hoja") || /tus 3 deptos/.test(txt18(so[4]))) F(`§18 · «Avísame» sin pie no abre la cuenta, o habla de 3 deptos que no vio («${txt18(so[4])}»)`);
      const sc = sinPie18(true);
      if (sc[3].decision.opciones.some((o) => o.id === "aviso:si") || /creas tu cuenta|te avise cuando/.test(txt18(sc[3]))) F("§18 · con cuenta, sin pie, igual le pide crear la cuenta para avisarle");
      // 18p · salta de zona en zona sin dar la renta (ronda 10, cambia-tema): la pregunta se calla solo el turno siguiente a hacerla, y sin
      // dejar colgando «necesito dos datos.»; después vuelve. Nunca cinco zonas seguidas con solo el conteo.
      const gp = guion18(["Muéstrame Ñuñoa", "y en Providencia?", "y en Ñuñoa?", "y en Providencia?"]);
      const tp = gp.map(txt18);
      // ⚠ ACTA 06-dic-2026 (decisión de Fabrizio): sin tope, la pregunta al mostrar una zona es «¿Te digo cuáles te alcanzan?», no la renta.
      // La regla no cambia: se calla solo el turno siguiente (quedan sus botones) y vuelve; nunca queda «necesito dos datos.» colgando.
      const opsAlc = (x: (typeof gp)[number]) => x.decision.opciones.some((o) => o.id === "alcance:mirar");
      if (!ps(gp[0]).includes("ofrecer_alcance") || ps(gp[1]).includes("ofrecer_alcance") || !opsAlc(gp[1]) || ps(gp[1]).includes("intro_dos_datos") || !ps(gp[2]).includes("ofrecer_alcance")) F(`§18 · saltando de zona, la pregunta de la renta no vuelve tras un turno callada, o queda «necesito dos datos.» colgando (${tp.join(" / ")})`);
      // 18q · lo que aparta al mes (ronda 10, sin-pie): «si aparto 300 lucas al mes, ¿cuánto me demoro?» no es renta ni pie; Franco dice en
      // cuántos meses junta el pie con que le alcanza algo. Y con el pie en cero, «Volvamos» no le vuelve a preguntar cuánto tiene.
      {
        const ctxSN = { ...ctx, nuevos: [] }; let eq = estadoInicial(); let opsq: Array<{ id: string; texto: string }> = [];
        const gq = ["Muéstrame Irarrázaval", "1,5 millones", "toca:g:compra:solo", "no tengo pie", "si aparto como 300 lucas al mes cuanto me demoro?"].map((x) => {
          const ev: Evento = x.startsWith("toca:") ? { tipo: "toca", id: opsq.find((o) => o.id === x.slice(5))?.id ?? x.slice(5) } : { tipo: "dice", texto: x };
          const r = decidir(eq, ev, ctxSN); eq = r.estado; opsq = r.decision.opciones; return r;
        });
        const tq = txt18(gq[4]);
        if (!ps(gq[4]).includes("ahorro_meses") || !/^Apartando \$300\.000 al mes, juntas UF [\d.]+ de pie \(son cerca de \$[\d.]+\) en unos \d+ meses/.test(tq) || ps(gq[4]).some((x) => x === "confirmar_rango" || x === "confirmar_dato")
          || valorDe<number>(gq[4].estado, "pie") !== 0 || valorDe<number>(gq[4].estado, "renta") !== 1_500_000) F(`§18 · «si aparto 300 lucas al mes» se lee como renta o pie, o no dice en cuántos meses junta el pie («${tq}»)`);
        const fq: Ficha = { intencion: "pregunta", datos: [{ clave: "pie", valor: 7, unidad: "uf" }], tipo_renta: null, compra: null, corrige: [], lugar: null, dormitorios: null, depto: null, eco: false, al_contado: false, pregunta: "¿cuánto me demoro?" };
        const tfq = "si aparto como 300 lucas al mes cuanto me demoro?", cfq = clasificacionDeFicha(fq, clasificar(tfq, gq[3].estado, UF), gq[3].estado, UF, tfq);
        if (cfq.datos.pieUF != null || cfq.ahorroMes !== 300_000) F("§18 · con la ficha, lo que aparta al mes queda anotado como pie");
        const eRe: EstadoConversacion = { ...gq[3].estado, preguntaAbierta: { tipo: "dato", clave: "pie" } };
        const rRe = decidir(eRe, { tipo: "dice", texto: "y cómo junto el pie?" }, { ...ctxSN, ficha: { ...fq, datos: [], pregunta: "¿cómo junto el pie?" } } as never);
        const tRe = rRe.decision.partes.filter((x) => x.p === "reencauce").map((x) => textoDe(x, rRe.estado.turno)).join(" ");
        if (ps(rRe).includes("reencauce") && (/cuánto tienes hoy/.test(tRe) || !/Cuando juntes algo de pie/.test(tRe))) F(`§18 · con el pie en cero, «Volvamos» le pregunta cuánto tiene hoy («${tRe}»)`);
        // ⚠ ACTA (10-dic-2026, decisión 1 de Fabrizio): la duda va sola, con «Seguir con las preguntas»; el botón, con el pie en cero, no le
        // pregunta cuánto tiene hoy.
        if (ps(rRe).includes("reencauce") || rRe.decision.opciones.map((o) => o.id).join() !== OPC_SEGUIR_GUION.id) F(`§18 · la duda sobre el pie no va sola con «Seguir con las preguntas» (${ps(rRe).join("+")})`);
        else {
          const sRe = decidir(rRe.estado, { tipo: "toca", id: OPC_SEGUIR_GUION.id }, ctxSN);
          if (/cuánto tienes hoy/i.test(txt18(sRe)) || !ps(sRe).includes("sin_pie_despues")) F(`§18 · con el pie en cero, «Seguir con las preguntas» le pregunta cuánto tiene hoy («${txt18(sRe)}»)`);
        }
      }
      // 18r · la comuna de Santiago se dice «Santiago Centro» (ronda 10): «En Santiago convienen…» suena a toda la ciudad.
      const tSc = txt18(guion18(["muéstrame santiago centro"])[0]);
      if (!/^En Santiago Centro /.test(tSc)) F(`§18 · la comuna de Santiago no se dice «Santiago Centro» («${tSc}»)`);
      // 18s · sin puntos muertos (ronda 10): con nada en la vista, «¿cuál me recomiendas?» ofrece la zona más cercana donde sí, y
      // «Seguir mirando» dice cómo seguir; nunca «Bueno. Cuando quieras seguimos.» sin botones.
      const gs = guion18(["hola, busco algo en Ñuñoa", "toca:dorm:2", "3 palos al mes", "toca:g:compra:solo", "tengo 50 palos de pie", "mejor cerca del metro Tobalaba", "32", "y entonces cual me recomiendas? algo que si me alcance cerca de ahi"]);
      const gsU = gs[gs.length - 1];
      if (ps(gsU).includes("puerta_propuesta") || !gsU.decision.opciones.some((o) => o.id.startsWith("lugar:"))) F(`§18 · con nada en la vista, «¿cuál me recomiendas?» no ofrece la zona más cercana («${txt18(gsU)}»)`);
      const gs2 = guion18(["muéstrame Providencia", "gano 900 mil y tengo 5 millones de pie", "toca:g:compra:solo", "tengo 50 años", "no tengo deudas", "cual me recomiendas?"]);
      const gs2U = gs2[gs2.length - 1];
      if (!ps(gs2U).some((x) => x === "no_alcanza" || x === "no_alcanza_alternativa") || gs2U.decision.opciones.length === 0) F(`§18 · con el tope y ninguno que le alcance, «¿cuál me recomiendas?» no dice dónde sí («${txt18(gs2U)}»)`);
      const rMapa = decidir(gs[4].estado, { tipo: "toca", id: "tres:mapa" }, ctx);
      if (ps(rMapa).includes("puerta_propuesta") || !/Toca cualquier punto del mapa/.test(txt18(rMapa))) F(`§18 · «Verlos todos en el mapa» no dice cómo seguir («${txt18(rMapa)}»)`);
      // Los 3 pedidos otra vez después de sacarlos (la secuencia de P38): «tres_ya» los vuelve a poner en la pantalla una vez; con los
      // 3 ya a la vista no repite las tarjetas (ronda 4).
      let eTy = estadoInicial();
      for (const t of ["Muéstrame Ñuñoa", "3 millones", "toca:g:compra:solo", "30 millones", "toca:si", "toca:tres:mapa"]) eTy = decidir(eTy, t.startsWith("toca:") ? { tipo: "toca", id: t.slice(5) } : { tipo: "dice", texto: t }, ctx).estado;
      const rTresOtraVez = decidir(eTy, { tipo: "dice", texto: "muéstrame los 3 de nuevo" }, ctx);
      const rTresTercera = decidir(rTresOtraVez.estado, { tipo: "dice", texto: "muéstrame los 3 de nuevo" }, ctx);
      if (!ps(rTresOtraVez).includes("tres_ya") || !rTresOtraVez.decision.acciones.some((a) => a.tipo === "tres")) F(`§18 · después de «Verlos todos en el mapa», «muéstrame los 3 de nuevo» no los vuelve a poner en la pantalla («${txt18(rTresOtraVez)}»)`);
      if (!ps(rTresTercera).includes("tres_ya") || rTresTercera.decision.acciones.some((a) => a.tipo === "tres")) F(`§18 · con los 3 ya a la vista, pedirlos otra vez repite las tarjetas («${txt18(rTresTercera)}»)`);
      const rSeg = decidir(gs[4].estado, { tipo: "toca", id: "seguir" }, ctx);
      if (!ps(rSeg).includes("seguir_mirando") || !/Toca cualquier punto del mapa/.test(txt18(rSeg))) F(`§18 · «Seguir mirando» no dice cómo seguir («${txt18(rSeg)}»)`);
      // 18t · «¿qué es el cap rate?» pide la definición (ronda 11, cambia-tema): ni «lo ves al crear tu cuenta» ni «¿de cuál te cuento?».
      const gt = guion18(["busco en ñuñoa", "gano 2.500.000 y tengo 30 millones", "toca:g:compra:solo", "toca:si", "y que es el cap rate?"]);
      const gtU = gt[gt.length - 1];
      if (!ps(gtU).includes("tema_rinde") || ps(gtU).includes("tres_cual") || /al crear tu cuenta/.test(txt18(gtU))) F(`§18 · «¿qué es el cap rate?» no explica qué es («${txt18(gtU)}»)`);
      // 18u · lo mismo de sus 3 (ronda 11, pregunton): «¿cuánto sale al mes el 1 y el 2?» dice el dividendo de los tres, con su base.
      for (const fr of ["cuanto sale al mes el 1 y el 2?", "pero el dividendo de los otros 2 cuanto sale al mes?"]) {
        const gu = guion18(["busco en ñuñoa", "gano 2.800.000 y tengo 40 millones de pie", "toca:g:compra:solo", "toca:si", "toca:tres:si", fr]);
        const gu5 = gu[5], tu = txt18(gu5);
        const div = (n: number) => { const c = ctx.universo.find((x) => x.id === gu5.estado.mirando.tres[n - 1]); return c ? dividendoDe(gu5.estado, ctx, c).clp : -1; };
        // Y otra vez, sin pregunta abierta (la respuesta anterior la cerró): no cae en «¿de cuál te cuento?».
        const gu6 = decidir(gu5.estado, { tipo: "dice", texto: fr }, ctx);
        if (!ps(gu6).includes("dividendo_tres")) F(`§18 · «${fr}» dicho otra vez, sin pregunta abierta, no dice el dividendo de sus 3 («${txt18(gu6)}»)`);
        if (gu5.estado.mirando.tres.length !== 3 || !ps(gu5).includes("dividendo_tres") || ![1, 2, 3].every((n) => tu.includes(`el ${n}, unos $${miles(div(n))}`)) || !/a \d+ años y la tasa de hoy/.test(tu)) F(`§18 · «${fr}» no dice el dividendo de sus 3 («${tu}»)`);
      }
      // 18n · los puntos solo si viene un mensaje; «Empezar» de la bienvenida parte el guion de una.
      for (const t of ["empezar", "dice", "toca"]) if (!EVENTOS_CON_PUNTOS.has(t)) F(`§18 · «${t}» no muestra los puntos mientras espera`);
      for (const t of ["quieto", "mapa", "abre", "abrio", "firma", "cerro", "cuenta"]) if (EVENTOS_CON_PUNTOS.has(t)) F(`§18 · «${t}» muestra los puntos sin saber si viene un mensaje`);
      const convSrc = sinComentarios(leer("src/app/explorar/asesoria/conversacion.tsx"));
      const env18 = cuerpoDe(convSrc, "const enviar = useCallback(async (ev: Evento, extra?: { creditos?: number | null; comparando?: ComparandoChat | null }): Promise<boolean> =>");
      if (!/setConPuntos\(EVENTOS_CON_PUNTOS\.has\(ev\.tipo\)\);\s*setEnviando\(true\);/.test(env18) || !/const puntos = \(enviando && conPuntos\) \|\| !!vista\?\.puntos;/.test(convSrc)) F("§18 · los puntos salen mientras espera aunque el evento pueda no traer mensaje");
      const emp = cuerpoDe(convSrc, "const empezarSiVacia = (extra?: { creditos?: number | null }) =>");
      // ⚠ ACTA (08-dic-2026, Franco te lleva y te trae): la copia en la pestaña es por lugar (`leer(lugarRef.current)`); la regla no cambia.
      if (!/const x = leer\(lugarRef\.current\);\s*if \(x\.estado \|\| x\.hilo\.length > 0\) return;\s*void enviar\(\{ tipo: "empezar" \}, extra\);/.test(emp)) F("§18 · empezarSiVacia no parte el guion o pisa una conversación");
      const iEnt = asSrc.indexOf('data-asesoria="empezar"');
      if (!/onClick=\{partirYEmpezar\}\s*$/.test(asSrc.slice(Math.max(0, iEnt - 60), iEnt)) || !/partir\(\); if \(conversa\) cv\.empezarSiVacia\(/.test(cuerpoDe(asSrc, "const partirYEmpezar = () =>"))) F("§18 · «Empezar» de la bienvenida no parte el guion de una");
    }
    // 20 · SEGUNDA PASADA DE FABRIZIO (05-dic-2026): Franco no elige por su cuenta. Al mostrar una zona, cuántos hay y una sola pregunta;
    // un depto, solo si lo pide o en un punto muerto (una vez); el criterio de los 3 (con su tope de rinde); nombres que lo distinguen;
    // las dos puertas solo con un depto que la persona pidió, eligió o abrió; tras un «no», el reloj se calla.
    {
      const ps20 = (r: ReturnType<typeof decidir>) => r.decision.partes.map((x) => x.p);
      if (MAX_FRASES !== 2) F(`§19 · el tope de frases por mensaje es ${MAX_FRASES}, no 2`);
      const tx20 = (r: ReturnType<typeof decidir>) => r.decision.partes.filter((x) => x.p !== "duda").map((x) => textoDe(x, r.estado.turno)).join(" ");
      const recorrer = (pasos: string[], c: Ctx = ctx, e0: EstadoConversacion = estadoInicial()) => {
        let eg = e0; let opsg: Array<{ id: string; texto: string }> = [];
        return pasos.map((x) => {
          const ev: Evento = x.startsWith("quieto:") ? { tipo: "quieto", s: Number(x.slice(7)) } : x.startsWith("toca:") ? { tipo: "toca", id: opsg.find((o) => o.texto === x.slice(5) || o.id === x.slice(5))?.id ?? x.slice(5) } : { tipo: "dice", texto: x };
          const r = decidir(eg, ev, c); eg = r.estado; opsg = r.decision.opciones; return r;
        });
      };
      const PUERTA = /^(ver|avanzar):/;
      // 20a · regla 1, por tramos: más de 200, acotar (sin tarjetas ni propuesta); 6 a 200, una pregunta; 4 o 5, en el mapa; hasta 3, sus tarjetas.
      const clones = clonesDe(U, 240);
      const ctxMuchos: Ctx = { ...ctx, universo: [...U, ...clones] };
      const [, m1] = recorrer(["Muéstrame Ñuñoa", "gano 3 millones, compro solo y tengo 30 millones de pie"], ctxMuchos);
      if (!ps20(m1).includes("acotar") || ps20(m1).some((x) => x.startsWith("proponer_") || x === "pocos" || x === "pocos_mapa") || m1.decision.acciones.some((a) => a.tipo === "tres") || m1.decision.opciones.some((o) => PUERTA.test(o.id))) F(`§20 · con más de 200, Franco no pregunta para acotar (${ps20(m1).join("+")})`);
      const [, m2] = recorrer(["Muéstrame Ñuñoa", "gano 3 millones, compro solo y tengo 30 millones de pie"]);
      if (!ps20(m2).includes("proponer_3") || !/¿(Te muestro|Quieres ver) los 3 que (yo )?miraría primero\?$/.test(tx20(m2)) || m2.decision.acciones.some((a) => a.tipo === "tres")) F(`§20 · con 6 a 200, no hace una sola pregunta por los 3 (${ps20(m2).join("+")}: «${tx20(m2)}»)`);
      const g4 = recorrer(["Muéstrame Los Leones", "gano 3 millones, compro solo y tengo 30 millones de pie"]);
      if (!ps20(g4[1]).includes("pocos_mapa") || g4[1].decision.opciones.some((o) => PUERTA.test(o.id))) F(`§20 · con 4 o 5, Franco no dice que están en el mapa, o elige uno solo (${ps20(g4[1]).join("+")})`);
      const g3 = recorrer(["busco cerca del metro Los Leones, gano 1.800.000 y tengo UF 700 de pie"]);
      const t3 = g3[0].decision.acciones.find((a) => a.tipo === "tres") as { ids: string[] } | undefined;
      if (!ps20(g3[0]).includes("pocos") || !t3 || t3.ids.length !== Number((g3[0].decision.partes.find((x) => x.p === "mostrar_alcanzan") as { d?: { n?: number } } | undefined)?.d?.n) || g3[0].decision.opciones.some((o) => PUERTA.test(o.id))) F(`§20 · con 3 o menos, no muestra todos como tarjetas, o recomienda uno (${ps20(g3[0]).join("+")})`);
      // 21 · ZONAS SIN TOPE (06-dic-2026, decisión de Fabrizio): cuántos convienen y «¿Te digo cuáles te alcanzan?» · Sí / Solo quiero mirar.
      //      El sí sigue con la renta; «Solo quiero mirar» deja el mapa y no vuelve a preguntar (ni en otra zona, ni con un botón, ni con los
      //      3 por el reloj); «¿Cuánto me alcanza?» lo reabre. Con tope no se pregunta.
      {
        const a0 = recorrer(["Muéstrame Ñuñoa"]);
        if (!ps20(a0[0]).includes("ofrecer_alcance") || !/convienen/.test(tx20(a0[0])) || a0[0].decision.opciones.map((o) => o.id).join() !== "si,alcance:mirar") F(`§21 · sin tope, al mostrar una zona no dice cuántos convienen y «¿Te digo cuáles te alcanzan?» con Sí / Solo quiero mirar (${ps20(a0[0]).join("+")}: «${tx20(a0[0])}»)`);
        const aSi = recorrer(["Muéstrame Ñuñoa", "toca:si"]);
        if (!ps20(aSi[1]).includes("pedir_renta")) F(`§21 · el «Sí» a «¿Te digo cuáles te alcanzan?» no sigue con la renta (${ps20(aSi[1]).join("+")})`);
        const aNo = recorrer(["Muéstrame Ñuñoa", "toca:alcance:mirar", "y en Providencia?", "quieto:40", "cuánto me alcanza?"]);
        if (!ps20(aNo[1]).includes("mapa_libre") || aNo[1].decision.opciones.length) F(`§21 · «Solo quiero mirar» no deja el mapa, o trae botones (${ps20(aNo[1]).join("+")})`);
        if (!ps20(aNo[2]).includes("mostrar_zona") || ps20(aNo[2]).some((x) => x === "ofrecer_alcance" || x === "pedir_renta" || x === "intro_dos_datos" || x === "donde_mapa" || x.startsWith("proponer_")) || aNo[2].decision.opciones.length) F(`§21 · tras «Solo quiero mirar», otra zona vuelve a preguntar o a empujar al dato (${ps20(aNo[2]).join("+")}: «${tx20(aNo[2])}»)`);
        if (ps20(aNo[3]).some((x) => x.startsWith("proponer_"))) F(`§21 · tras «Solo quiero mirar», el reloj propone (${ps20(aNo[3]).join("+")})`);
        if (!ps20(aNo[4]).includes("pedir_renta")) F(`§21 · tras «Solo quiero mirar», «¿cuánto me alcanza?» no reabre la renta (${ps20(aNo[4]).join("+")})`);
        const aTope = recorrer(["gano 3 millones, compro solo y tengo 30 millones de pie", "Muéstrame Ñuñoa"]);
        if (aTope.some((r) => ps20(r).includes("ofrecer_alcance"))) F("§21 · con tope, Franco pregunta «¿Te digo cuáles te alcanzan?»");
      }
      // 22 · TODO CHIP, TOCADO, RESPONDE LO MISMO QUE ESCRITO (06-dic-2026, encargo de Fabrizio, punto 1: «¿Cuál me recomiendas?» tocado
      //      respondía «Claro, sigo cuando me digas»). En cada turno de cada guion, cada opción ofrecida se toca y se escribe con su texto:
      //      las dos dan las mismas partes, acciones, opciones y texto, y lo tocado cumple los invariantes con su texto real. Fuera quedan los
      //      que maneja la pantalla (abrir el depto, la cuenta, Mis deptos, empezar). Y cada tipo de chip que el código ofrece aparece
      //      ofrecido en algún guion (un guion por chip).
      {
        // ACTA (tanda 7, punto 1): «Dos deptos» (cmp:deptos) lo contesta la ruta (planComparar, antes de decidir) con el modo comparar, como
        // los chips de la pantalla; decidir no lo ve. Lo fija el banco (CZ-07).
        const PANTALLA = /^(ver:|cuenta:|mis_deptos$|empezar$|cmp:deptos$)/;
        const ofrecidos = new Set<string>(); const malos22 = new Set<string>(); let tocados = 0;
        const firma = (d: Decision, turno: number) => `${d.partes.map((x) => x.p).join("+")}|${d.acciones.map((x) => JSON.stringify(x)).join(",")}|${d.opciones.map((o) => o.id).join(",")}|${textoDecision(d, turno)}`;
        for (const g of guiones()) {
          const c = ctxDe(g);
          let pasos: PasoCorrido[] = [];
          try { pasos = correr(g, c); } catch { continue; }
          for (const p of pasos) for (const o of p.decision.opciones) {
            ofrecidos.add(o.id);
            if (PANTALLA.test(o.id)) continue;
            tocados++;
            const a = decidir(p.despues, { tipo: "toca", id: o.id }, c), w = decidir(p.despues, { tipo: "dice", texto: o.texto }, c);
            if (firma(a.decision, a.estado.turno) !== firma(w.decision, w.estado.turno)) malos22.add(`§22 · ${g.id} «${o.texto}» tocado no responde lo mismo que escrito (${a.decision.partes.map((x) => x.p).join("+")} / ${w.decision.partes.map((x) => x.p).join("+")})`);
            const vacio = !a.decision.nada && !a.decision.partes.length && !a.decision.acciones.length;
            const inv = invariantes({ hace: { toca: o.id }, antes: p.despues, despues: a.estado, decision: a.decision, texto: textoDecision(a.decision, a.estado.turno) });
            if (vacio || inv.length) malos22.add(`§22 · ${g.id} «${o.texto}» tocado: ${vacio ? "no responde nada" : inv[0]}`);
          }
        }
        for (const m of Array.from(malos22)) F(m);
        if (tocados < 400) F(`§22 · se tocaron ${tocados} chips; el piso es 400 (¿los guiones dejaron de ofrecer opciones?)`);
        const fuente = leer("src/lib/franco-conversa/base/decidir.ts") + leer("src/lib/franco-conversa/base/estado.ts");
        const tipos = new Set(Array.from(fuente.matchAll(/id: [`"]([^`"]+)[`"], texto:/g)).map((m) => m[1].replace(/\$\{[^}]+\}.*/, "*")));
        if (tipos.size < 40) F(`§22 · el censo de chips del código encontró ${tipos.size} tipos; el piso es 40 (¿cambió la forma de escribirlos?)`);
        const cubierto = (k: string) => (k.endsWith("*") ? Array.from(ofrecidos).some((t) => t.startsWith(k.slice(0, -1))) : ofrecidos.has(k));
        const sinGuion = Array.from(tipos).filter((k) => !PANTALLA.test(k) && !cubierto(k));
        if (sinGuion.length) F(`§22 · chips que ningún guion ofrece: ${sinGuion.sort().join(", ")} (súmale un guion a cada uno)`);
      }
      // 26b · la oferta de invertir dice el texto de Fabrizio (06-dic-2026): la pregunta y, la primera vez, «Yo gestiono la compra…».
      if (textoDe({ p: "dos_puertas", d: { larga: true } }, 1) !== "¿Quieres verlo primero, o invertir en este con Franco? Yo gestiono la compra para que cierres en las mejores condiciones." || textoDe({ p: "dos_puertas", d: {} }, 1) !== "¿Quieres verlo primero, o invertir en este con Franco?") F("§26 · la oferta de invertir no dice el texto de Fabrizio (o la explicación sale también la segunda vez)");
      // 27 · INVERTIR CON FRANCO NO CAE AL PERFIL DE DOS PASOS (06-dic-2026, decisión de Fabrizio, antes del merge). La conversación guarda en
      //      inv_perfiles lo que sabe (renta, tipo, segunda renta, pie, edad, deudas, financiamiento, preaprobación, dónde busca, el tope y
      //      sus supuestos) al crear la cuenta, mientras conversa con sesión y en la firma si todavía no había perfil; el objetivo y el aporte
      //      no se piden: la fila nace con «ambas», sin aporte y los dos pendientes. La firma no mira el origen del perfil ni manda al flujo
      //      de dos pasos si la pestaña trae la conversación. El 409 «sin-perfil» que vio Fabrizio salía de la búsqueda vacía del guion viejo.
      {
        const DATOS27 = "gano 2,5 millones líquidos con contrato y tengo 40 millones de pie";
        const r27 = recorrer(["Muéstrame Ñuñoa", "toca:si", DATOS27]).pop()!;
        const p27 = perfilDeConversacion(r27.estado);
        if (!p27 || p27.rentaCLP !== 2_500_000 || p27.tipoRenta !== "contrato" || !(p27.pieUF && p27.pieUF > 900) || p27.comunas.join() !== "Ñuñoa" || p27.donde !== "comuna") F(`§27 · el perfil de la conversación no lleva renta, tipo, pie y dónde busca (${JSON.stringify(p27)})`);
        if (p27 && JSON.stringify(validarPerfilConversacion(JSON.parse(JSON.stringify(p27)))) !== JSON.stringify(p27)) F("§27 · el perfil de la conversación no sobrevive al viaje por la red (validarPerfilConversacion)");
        if (perfilDeConversacion(estadoInicial()) !== null) F("§27 · una conversación sin datos arma un perfil (tiene que ser null: la firma no puede guardar nada)");
        const e27b = estadoInicial();
        const dato27 = (valor: unknown) => ({ valor, fuente: "dicho" });
        e27b.perfil = { ...e27b.perfil, renta: dato27(1_500_000), tipoRenta: dato27("boletas"), compra: dato27("dos"), renta2: dato27(1_200_000), pie: dato27(700) } as EstadoConversacion["perfil"];
        const p27b = perfilDeConversacion(e27b);
        const f27b = p27b ? filaDeConversacion("u", p27b, null, { tasaPct: 4.1, uf: 39_000 }, { esPrueba: true }).fila.tope_supuestos as { renta2CLP?: number; tipoRenta2?: string } : null;
        if (p27b?.renta2CLP !== 1_200_000 || f27b?.renta2CLP !== 1_200_000 || !f27b?.tipoRenta2) F(`§27 · la segunda renta no llega al perfil guardado, o va sin su tipo (${JSON.stringify(p27b)})`);
        if (p27) {
          const mercado = { tasaPct: 4.1, uf: 39_000 };
          const { fila } = filaDeConversacion("u", p27, null, mercado, { esPrueba: true });
          const sup = fila.tope_supuestos as { pendientes?: string[]; fuente?: string };
          if (fila.origen !== "asesoria" || fila.objetivo !== "ambas" || "aporte_mensual_clp" in fila || sup.pendientes?.join() !== PENDIENTES_CONVERSACION.join() || sup.fuente !== "conversacion") F(`§27 · la fila nueva no nace de la asesoría con «ambas», sin aporte y con objetivo y aporte pendientes (${JSON.stringify({ o: fila.origen, ob: fila.objetivo, p: sup.pendientes })})`);
          if (fila.renta_liquida_clp !== 2_500_000 || fila.tipo_renta !== "contrato" || !(Number(fila.tope_uf) > 0) || fila.tope_fuente !== "renta" || !(Number(fila.pie_uf) > 900) || fila.es_prueba !== true) F("§27 · la fila no guarda renta, tipo, pie, el tope con su fuente o la marca de prueba");
          // Con una fila de antes: lo dicho manda, lo que no se dijo queda, y el origen, el objetivo y lo pendiente de antes no se pisan.
          const previo = { user_id: "u", origen: "invierte", objetivo: "arriendo", aporte_mensual_clp: 200_000, otras_cuotas_clp: 150_000, preaprobado: "tengo", comunas: ["Macul"], tope_supuestos: { pendientes: [] } };
          const { fila: f2 } = filaDeConversacion("u", { ...p27, comunas: [], donde: null, deudasCLP: undefined }, previo, mercado, { esPrueba: false });
          if ("origen" in f2 || f2.objetivo !== "arriendo" || "aporte_mensual_clp" in f2 || (f2.tope_supuestos as { pendientes?: string[] }).pendientes?.length !== 0) F(`§27 · guardar la conversación pisa el origen, el objetivo, el aporte o lo pendiente de un perfil que ya existía (objetivo: ${String(f2.objetivo)})`);
          // El upsert es un INSERT … ON CONFLICT: Postgres revisa el NOT NULL sobre la fila propuesta ANTES del conflicto, así que la fila
          // que se funde también lleva toda columna NOT NULL sin valor por defecto (leídas del catálogo el 06-dic-2026: user_id y objetivo).
          // Sin esto la prueba con sesión de la puerta 2 no guardaba nada después del primer dato, en silencio (waitUntil + captureApiError).
          const { fila: f3 } = filaDeConversacion("u", p27, { user_id: "u", objetivo: null, tope_supuestos: {} }, mercado, { esPrueba: true });
          for (const [nombre, ff] of [["nueva", fila], ["fundida", f2], ["fundida sin objetivo", f3]] as const)
            for (const col of ["user_id", "objetivo"]) if (ff[col] == null || ff[col] === "") F(`§27 · la fila ${nombre} va sin «${col}» (NOT NULL sin valor por defecto en inv_perfiles): el upsert falla`);
          if (f2.otras_cuotas_clp !== 150_000 || f2.preaprobado !== "tengo" || (f2.comunas as string[]).join() !== "Macul") F("§27 · guardar la conversación borra un dato que ya estaba y la conversación no dijo (deudas, preaprobación, comunas)");
        }
        const asesoriaS = sinComentarios(leer("src/app/explorar/asesoria/asesoria.tsx"));
        if (!/const asesoriaDeConversacion = \(estado: EstadoConversacion\)(?:: Record<string, unknown>)? => \(\{ conversacion: perfilDeConversacion\(estado\) \}\);/.test(asesoriaS) || (asesoriaS.match(/asesoriaDeConversacion\((?:cv\.)?estado\)/g) ?? []).length < 5 || !/p\.alInvertir\(\{ pin, asesoria: asesoriaDeConversacion\(cv\.estado\)/.test(asesoriaS)) F("§27 · la conversación no manda su perfil (asesoriaDeConversacion) al ver un depto, al invertir o al pedir el aviso");
        const abiertoS = sinComentarios(leer("src/lib/explorar/abierto.ts"));
        if (!/const conv = b\.asesoria && typeof b\.asesoria === "object" \? validarPerfilConversacion\(\(b\.asesoria as Record<string, unknown>\)\.conversacion\) : null;\s*if \(conv\) return \{ ok: true/.test(abiertoS)) F("§27 · /api/deptos/correo no acepta el perfil de la conversación (perfilDelPedido)");
        const altaS = sinComentarios(leer("src/lib/deptos/alta-servidor.ts"));
        if (!/validarPerfilConversacion\(asesoria\.conversacion\)[\s\S]{0,600}guardarPerfilConversacion\(/.test(altaS)) F("§27 · el alta no guarda el perfil de la conversación en inv_perfiles");
        const convS = sinComentarios(leer("src/app/api/asesoria/conversar/route.ts"));
        if ((convS.match(/guardarPerfil\(r2?\.estado\)/g) ?? []).length < 2 || !/if \(!user\) return;\s*const p = perfilDeConversacion\(despues\);\s*if \(!p \|\| huellaPerfil\(p\) === huellaAntes\) return;\s*waitUntil\(guardarPerfilConversacion\(admin, user\.id, p,/.test(convS)) F("§27 · con sesión, lo que la persona le dice a Franco no actualiza su perfil (o lo guarda en cada turno aunque no cambie)");
        const firmaS = sinComentarios(leer("src/app/api/invierte-v2/firmar-depto/route.ts"));
        if (/origen !== "asesoria"|origen === "asesoria"/.test(firmaS) || !/conPerfil: !!perfil/.test(firmaS) || !/const conv = guardado \? null : validarPerfilConversacion\(b\?\.conversacion\);\s*if \(conv\) \{\s*await guardarPerfilConversacion\(/.test(firmaS) || firmaS.indexOf("guardarPerfilConversacion(") > firmaS.indexOf('error: "sin-perfil"')) F("§27 · la firma todavía mira el origen del perfil o no guarda la conversación antes de responder 409 «sin-perfil»");
        const hojaF = sinComentarios(leer("src/app/explorar/asesoria/hoja-firma.tsx"));
        if (!/if \(!d\.conPerfil && !perfilDeLaPestana\(\)\) \{ otroRef\.current\(\); return; \}/.test(hojaF) || !/conversacion: perfilDeLaPestana\(\)/.test(hojaF)) F("§27 · la hoja de la firma manda al flujo de dos pasos aunque la pestaña traiga la conversación, o no la manda al firmar");
      }
      // 28 · LAS TRES DECISIONES DE FABRIZIO (06-dic-2026) Y EL PRIMER EMPEZAR EN FRÍO.
      //      (a) «se paga solo» sin cuenta: el filtro es público; el número, con la cuenta. (b) «los 3 que más rinden»: los 3 de mayor rinde
      //      bruto de lo que muestra el mapa, bajo el tope de config; sin tope, que todavía no sabe cuáles le alcanzan. (c) el no a los datos
      //      que confirman el estimado, sin nada en la zona: «Dónde me alcanza», una vez. (d) un 503 se repite solo, dos veces.
      {
        // (a)
        const solo = textoDe({ p: "depto_datos", d: { ref: "el 2", solo: true, flujoCuenta: "mes" } }, 1);
        const noSolo = textoDe({ p: "depto_datos", d: { ref: "el 2", solo: false, flujoCuenta: "mes" } }, 1);
        if (!/El 2 está entre los que se pagan solos/.test(solo) || /se pagan solos/.test(noSolo)) F(`§28 · sin cuenta, Franco no dice que un depto está entre los que se pagan solos (o lo dice de uno que no: «${solo}» / «${noSolo}»)`);
        if (!/Lo que sí te digo: está entre los que se pagan solos/.test(textoDe({ p: "ya_dicho", d: { pideCuenta: true, solo: true } }, 1)) || /se pagan solos/.test(textoDe({ p: "ya_dicho", d: { pideCuenta: true, solo: false } }, 1))) F("§28 · al insistir por el número sin cuenta, Franco no dice que se paga solo (o lo dice de uno que no)");
        const decS = sinComentarios(leer("src/lib/franco-conversa/base/decidir.ts"));
        if (!/solo: \(t\.has\("mes"\) \|\| t\.has\("arriendo"\) \|\| t\.has\("rinde"\)\) && !e\.cuenta && f != null && f >= 0,/.test(decS)) F("§28 · «se paga solo» sin cuenta no sale del flujo del depto (o sale de uno que no se paga solo)");
        // (b)
        const frasesRinde = ["muéstrame los 3 que más rinden", "cuales son los mas rentables", "dame el top 3 por cap rate", "los deptos con mayor rentabilidad"];
        for (const fr of frasesRinde) { const rr = recorrer(["Muéstrame todo el mapa", fr]).pop()!; if (!rr.decision.partes.some((x) => x.p === "tres_rinde")) F(`§28 · «${fr}» no muestra los 3 que más rinden (${rr.decision.partes.map((x) => x.p).join("+")})`); }
        if (TRES_RINDE.test("muestrame los que rinden mas de 5") || TRES_RINDE.test("los deptos que rinden mas de 6 %") || !TRES_RINDE.test("los que rinden mas")) F("§28 · «rinden más de 5 %» (el filtro) se lee como los 3 que más rinden, o «los que rinden más» no");
        for (const fr of ["que rinden más de 5 %", "muéstrame los que rinden mas de 6%"]) { const rr = recorrer(["Muéstrame todo el mapa", fr]).pop()!; if (rr.decision.partes.some((x) => x.p === "tres_rinde")) F(`§28 · «${fr}» es el filtro de lo que rinde, no los 3 que más rinden`); }
        const sinT = recorrer(["Muéstrame todo el mapa", "muéstrame los 3 que más rinden"]).pop()!;
        const idsR = (sinT.decision.acciones.find((a) => a.tipo === "tres") as { ids?: string[] } | undefined)?.ids ?? [];
        const topeR = ctx.rindeMaxTres ?? RINDE_MAX_TRES_POR_DEFECTO;
        const vistos = ctx.universo.filter((c) => (capRate(c, ctx.uf) ?? -1) >= 0 && (capRate(c, ctx.uf) ?? -1) <= topeR).sort((a, c) => (capRate(c, ctx.uf) ?? 0) - (capRate(a, ctx.uf) ?? 0)).slice(0, 3).map((c) => c.id);
        // Un depto que rinde sobre el tope de config (un arriendo dudoso) no entra, aunque sea el que más rinde.
        const alto = { ...ctx.universo[0], id: "x-rinde-alto", arriendo: Math.round(ctx.universo[0].precioUF * ctx.uf * 0.2 / 12) } as Candidato;
        const rAlto = recorrer(["Muéstrame todo el mapa", "muéstrame los 3 que más rinden"], { ...ctx, universo: [...ctx.universo, alto] }).pop()!;
        const idsAlto = (rAlto.decision.acciones.find((a) => a.tipo === "tres") as { ids?: string[] } | undefined)?.ids ?? [];
        if (!((capRate(alto, ctx.uf) ?? 0) > topeR) || idsAlto.includes(alto.id) || idsAlto.length !== 3) F(`§28 · los 3 que más rinden incluyen uno sobre el tope de rinde de config (${idsAlto.join()})`);
        if (idsR.join() !== vistos.join()) F(`§28 · los 3 que más rinden de toda la ciudad no son los 3 de mayor rinde bajo el tope de config (${idsR.join()} ≠ ${vistos.join()})`);
        const txSinT = textoDecision(sinT.decision, sinT.estado.turno);
        if (!/Todavía no sé cuáles te alcanzan/.test(txSinT) || !/en toda la ciudad/.test(txSinT)) F(`§28 · sin tope, los 3 que más rinden no dicen que todavía no sabe cuáles le alcanzan («${txSinT}»)`);
        const conT = recorrer(["Muéstrame Ñuñoa", "toca:si", "gano 2,5 millones líquidos con contrato y tengo 40 millones de pie", "muéstrame los 3 que más rinden"]).pop()!;
        if (!conT.decision.partes.some((x) => x.p === "tres_rinde") || /Todavía no sé cuáles te alcanzan/.test(textoDecision(conT.decision, conT.estado.turno))) F("§28 · con tope, los 3 que más rinden dicen que no sabe cuáles le alcanzan (o no salen)");
        // (c)
        const pasosNo = ["Muéstrame Las Condes", "toca:si", "gano 1,2 millones líquidos con contrato y tengo 10 millones de pie", "toca:Solo", "toca:no"];
        const rNo = recorrer(pasosNo);
        const uNo = rNo[rNo.length - 1].decision;
        if (!rNo.some((r) => r.decision.partes.some((x) => x.p === "no_alcanza_estimado"))) F("§28 · la frase de prueba de (c) ya no llega al estimado sin nada en la zona: cambia la frase");
        else if (!uNo.partes.some((x) => x.p === "no_al_estimado") || !uNo.opciones.some((o) => o.id === "donde_alcanza" && o.texto === "Dónde me alcanza")) F(`§28 · el no a los datos del estimado no ofrece «Dónde me alcanza» (${uNo.partes.map((x) => x.p).join("+")})`);
        const rNo2 = recorrer([...pasosNo, "toca:no", "Muéstrame Providencia", "no"]);
        if (!rNo2[rNo2.length - 2].decision.partes.some((x) => x.p === "pedir_edad")) F("§28 · la frase de prueba de (c) ya no vuelve a pedir la edad en otra zona: cambia la frase");
        else if (rNo2[rNo2.length - 1].decision.partes.some((x) => x.p === "no_al_estimado")) F("§28 · «Dónde me alcanza» tras el no al estimado se ofrece más de una vez");
        // (d)
        if (!reintentaConversar(503, 0) || !reintentaConversar(503, REINTENTOS_503 - 1) || reintentaConversar(503, REINTENTOS_503) || reintentaConversar(500, 0) || reintentaConversar(429, 0) || REINTENTOS_503 !== 2) F("§28 · la pantalla no repite sola el 503 dos veces (o repite otros errores)");
        const cvS = sinComentarios(leer("src/app/explorar/asesoria/conversacion.tsx"));
        if (!/for \(let intento = 0; reintentaConversar\(r\.status, intento\); intento\+\+\) \{\s*setConPuntos\(true\);\s*await new Promise\(\(ok\) => setTimeout\(ok, ESPERA_REINTENTO_MS \* \(intento \+ 1\)\)\);\s*r = await fetch\(RUTA_CONVERSAR,/.test(cvS) || cvS.indexOf("reintentaConversar(r.status") > cvS.indexOf("if (!r.ok) throw")) F("§28 · el envío no repite el 503 con «Franco está escribiendo…» antes de decir que no pudo");
        const uniS = sinComentarios(leer("src/lib/asesoria/servidor.ts"));
        if (!/export const TANDAS_A_LA_VEZ = ([2-9]|1\d);/.test(uniS) || !/await Promise\.all\(Array\.from\(\{ length: Math\.min\(TANDAS_A_LA_VEZ, tandas\.length\) \}/.test(uniS)) F("§28 · el universo vuelve a leer sus tandas de a una (el primer Empezar en frío pasaba los 7 s)");
      }
      // 26 · LA HOJA DE LA CUENTA PIDE EL CÓDIGO (prueba de Fabrizio en el teléfono, 06-dic-2026, bloqueante del merge). «Ver este depto»
      //      de la conversación nueva mandaba comunas vacías (las del guion viejo), /api/deptos/correo respondía 400 «comunas» y la hoja
      //      decía «No pudimos seguir» sin llegar a pedir el código. Lo pendiente de la hoja pasa la validación de la ruta aunque el chat no
      //      traiga comunas; «Ver este depto» toma la búsqueda de la conversación; y cada falla dice qué hacer.
      {
        const pinH = { comuna: "Ñuñoa" } as PinMapa;
        const vacia = filtrosPerfilDelChat({ comunas: [], topeUF: 0 });
        const pend = pendienteDeHoja({ busqueda: vacia, pin: pinH, asesoria: {}, detalle: "explorar:directo" });
        if (!perfilDelPedido(pend).ok) F("§26 · lo pendiente de la hoja de la cuenta, sin comunas del chat, no pasa la validación de /api/deptos/correo (la hoja no puede pedir el código)");
        const pendC = pendienteDeHoja({ busqueda: filtrosPerfilDelChat({ comunas: ["Providencia"], topeUF: 3000 }), pin: pinH, asesoria: {}, detalle: "x" });
        if (!perfilDelPedido(pendC).ok || pendC.filtros.comunas.join() !== "Providencia" || pend.filtros.comunas.join() !== "Ñuñoa") F("§26 · lo pendiente de la hoja no lleva la comuna del depto (o pisa las del chat)");
        const hojaS = sinComentarios(leer("src/app/explorar/asesoria/hoja-cuenta.tsx"));
        if (!/const pendiente = pendienteDeHoja\(\{ busqueda: p\.busqueda, pin: p\.pin, asesoria: p\.asesoria, detalle \}\);/.test(hojaS) || /REGISTRO_COPY\.error\b/.test(hojaS)) F("§26 · la hoja de la cuenta no arma lo pendiente con pendienteDeHoja, o todavía dice «No pudimos seguir» a secas");
        const verD = cuerpoDe(sinComentarios(leer("src/app/explorar/asesoria/asesoria.tsx")), "const verDepto = (pin: PinMapa) =>");
        if (!/if \(conversa && cv\.estado\) \{ p\.alVerDepto\(\{ pin, asesoria: asesoriaDeConversacion\(cv\.estado\), comunas: \[pin\.comuna\], topeUF: cv\.estado\.tope\?\.uf \?\? 0, resumen: resumenDeConversacion\(cv\.estado\) \}\); return; \}/.test(verD)) F("§26 · «Ver este depto» de la conversación no manda su búsqueda (comuna del depto, tope y resumen de la conversación)");
        const EH = REGISTRO_COPY.errores;
        const casos: Array<[Parameters<typeof errorDeRegistro>[0], string]> = [[{ red: true }, EH.conexion], [{ status: 400, error: "correo" }, EH.correo], [{ status: 429, error: "tope" }, EH.tope], [{ status: 500, error: "interno" }, EH.interno], [{ status: 400, error: "comunas" }, EH.interno],
          [{ envio: { status: 429, message: "email rate limit exceeded" } }, EH.tope], [{ envio: { status: 0, message: "TypeError: Failed to fetch" } }, EH.conexion], [{ envio: { status: 400, message: "Unable to validate email address: invalid format" } }, EH.correo], [{ envio: { status: 500, message: "Error sending magic link email" } }, EH.interno]];
        for (const [f, esperado] of casos) if (errorDeRegistro(f) !== esperado) F(`§26 · el error ${JSON.stringify(f)} no dice qué hacer («${errorDeRegistro(f)}»)`);
        if (Object.values(EH).some((t) => VOSEO_CHAT.test(t) || /No pudimos seguir/.test(t))) F("§26 · los mensajes de error de la hoja tienen voseo o el «No pudimos seguir» a secas");
      }
      // 25 · LAS SUGERENCIAS DE PREGUNTAS (06-dic-2026, encargo de Fabrizio; sugerencias.ts y láminas 11, 11b y 11c). Un recorrido por cada
      //      estado de la tabla: llega al estado, la tabla sale como está escrita, y cada sugerencia, dicha tal cual (tocarla la manda como
      //      mensaje de la persona), tiene su guion en el código: nunca la duda ni el respaldo, siempre con un paso, y después ya no sale.
      //      Sobre todos los guiones: no salen con opciones (fuera de las dos puertas y quitar el filtro) ni con el campo ni tras una pregunta
      //      de Franco, nunca van como píldora, y la frase de lo que puede hacer sale una vez. Y la pantalla: líneas azules de 44 px, una con
      //      el chat plegado y hasta tres abierto, que mandan el texto como mensaje.
      {
        const T = (s: EstadoSugerencias) => SUGERENCIAS[s];
        const DATOS = "gano 2,5 millones líquidos con contrato y tengo 40 millones de pie";
        const RUTAS: Array<{ estado: EstadoSugerencias; pasos: string[]; vecina?: string }> = [
          { estado: "zona_tope", pasos: ["Muéstrame Ñuñoa", "toca:si", DATOS, "toca:tres:mapa"], vecina: "Providencia" },
          { estado: "zona_mirar", pasos: ["Muéstrame Ñuñoa", "toca:alcance:mirar"] },
          { estado: "tres", pasos: ["Muéstrame Ñuñoa", "toca:si", DATOS, "toca:si"] },
          { estado: "depto", pasos: ["Muéstrame Ñuñoa", "toca:si", DATOS, "toca:tres:mapa", "¿Cuál me recomiendas?"] },
          { estado: "sin_pie", pasos: ["Muéstrame Las Condes", "toca:si", "gano 1,2 millones líquidos con contrato y tengo 10 millones de pie", "toca:Solo", "toca:no", "toca:no"] },
          { estado: "mapa", pasos: ["Muéstrame Ñuñoa", "toca:alcance:mirar", "muéstrame todo el mapa", "toca:elegir_mapa"] },
        ];
        const usadas = new Set<string>();
        const estados = new Set<string>();
        for (const ruta of RUTAS) {
          const rs = recorrer(ruta.pasos);
          const ult = rs[rs.length - 1].decision;
          const esperadas = T(ruta.estado).map((s) => s.replace("{vecina}", ruta.vecina ?? ""));
          if (ult.sugerencias.join(" | ") !== esperadas.join(" | ")) { F(`§25 · ${ruta.estado}: las sugerencias no son las de la tabla («${ult.sugerencias.join(" | ")}», se esperaba «${esperadas.join(" | ")}»)`); continue; }
          estados.add(ruta.estado);
          for (const s of ult.sugerencias) {
            const r = recorrer([...ruta.pasos, s]);
            const p = r[r.length - 1], antes = r[r.length - 2];
            usadas.add(ruta.estado === "zona_tope" && s.startsWith("Compárala con") ? "Compárala con {vecina}" : s);
            const ps = p.decision.partes.map((x) => x.p);
            const tx = textoDecision(p.decision, p.estado.turno);
            if (p.decision.modelo || ps.includes("duda")) F(`§25 · ${ruta.estado} «${s}» cae en la duda (al modelo) en vez de su guion (${ps.join("+")})`);
            if (/no tengo una respuesta firme/i.test(tx) || ps.includes("ya_dicho") && ps.length === 1) F(`§25 · ${ruta.estado} «${s}» cae en el respaldo («${tx}»)`);
            const inv = invariantes({ hace: { dice: s }, antes: antes.estado, despues: p.estado, decision: p.decision, texto: tx });
            if (inv.length) F(`§25 · ${ruta.estado} «${s}»: ${inv[0]}`);
            if (p.decision.sugerencias.includes(s)) F(`§25 · ${ruta.estado} «${s}» vuelve a salir después de preguntarla`);
            if (!(p.estado.preguntadas ?? []).includes(claveSugerencia(s))) F(`§25 · ${ruta.estado} «${s}» no queda como preguntada`);
          }
        }
        // Lo que cada una responde, en concreto (las que no existían antes del encargo).
        const rinde = recorrer([...RUTAS[0].pasos, "¿Cuánto rinden aquí?"]).pop()!;
        if (!rinde.decision.partes.some((x) => x.p === "mostrar_zona_precio") || !/rinde [\d,]+ % al año/.test(textoDecision(rinde.decision, rinde.estado.turno))) F("§25 · «¿Cuánto rinden aquí?» no dice lo que rinde la zona que se mira");
        const cmp = recorrer([...RUTAS[0].pasos, "Compárala con Providencia"]).pop()!;
        // Tanda 8: la comparación sale en la tabla (`zonas_tabla`, con los nombres de las dos zonas).
        const zs = (cmp.decision.partes.find((x) => x.p === "zonas_tabla") as { d?: { zonas?: Array<{ nombre: string }> } } | undefined)?.d?.zonas?.map((z) => z.nombre).join(" y ");
        if (!zs || !/Ñuñoa/.test(zs) || !/Providencia/.test(zs)) F(`§25 · «Compárala con Providencia» no compara la zona en pantalla con Providencia (${cmp.decision.partes.map((x) => x.p).join("+")})`);
        const c3 = recorrer([...RUTAS[2].pasos, "Compárame los tres"]).pop()!;
        const filas = (c3.decision.partes.find((x) => x.p === "compara_tres") as { d?: { filas?: Array<{ n: number; precio: number }> } } | undefined)?.d?.filas ?? [];
        const tresIds = c3.estado.mirando.tres;
        if (filas.length !== 3 || filas.some((f) => U.find((c) => c.id === tresIds[f.n - 1])?.precioUF !== f.precio)) F("§25 · «Compárame los tres» no pone lado a lado los 3 de la pantalla con sus precios");
        if (c3.decision.opciones.map((o) => o.id).join() !== "tres:hablar:1,tres:hablar:2,tres:hablar:3") F("§25 · «Compárame los tres» no termina preguntando de cuál cuenta más, con sus números");
        const pm = recorrer([...RUTAS[4].pasos, "¿Con cuánto pie me alcanza?"]).pop()!;
        if (!pm.decision.partes.some((x) => x.p === "sin_pie_minimo") || pm.decision.campo !== "pie") F(`§25 · «¿Con cuánto pie me alcanza?» no dice el pie más chico con que le alcanza algo (${pm.decision.partes.map((x) => x.p).join("+")})`);
        const cv = recorrer([...RUTAS[5].pasos, "¿Cómo se calcula si un depto conviene?"]).pop()!;
        if (!cv.decision.partes.some((x) => x.p === "tema_conviene") || !/Comprar/.test(textoDecision(cv.decision, cv.estado.turno))) F("§25 · «¿Cómo se calcula si un depto conviene?» no explica qué quiere decir que convenga");
        // Cobertura: cada estado y cada sugerencia de la tabla se ejercitaron.
        for (const s of Object.keys(SUGERENCIAS)) if (!estados.has(s)) F(`§25 · el estado «${s}» de la tabla no tiene recorrido`);
        for (const s of Object.values(SUGERENCIAS).flat()) if (!usadas.has(s)) F(`§25 · la sugerencia «${s}» no tiene su guion`);
        if (usadas.size < 13 || usadas.size < new Set(Object.values(SUGERENCIAS).flat()).size) F(`§25 · se probaron ${usadas.size} sugerencias; el piso es 13 (las distintas de la tabla)`);
        // En todos los guiones: cuándo salen, nunca como píldora, y la frase de lo que puede hacer, una vez.
        // ⚠ «Dónde me alcanza» (`donde_alcanza`) no es la sugerencia: es la salida de un «no» (03-dic-2026, un «no» siempre con salida) y
        // mueve el mapa; la sugerencia «¿Dónde me alcanza?» es la pregunta y responde lo mismo.
        const TODAS = new Set(Object.values(SUGERENCIAS).flat().map((s) => claveSugerencia(s.replace("{vecina}", ""))));
        let conSug = 0;
        for (const g of guiones()) {
          let pasos: PasoCorrido[] = [];
          try { pasos = correr(g, ctxDe(g)); } catch { continue; }
          let caps = 0;
          for (const p of pasos) {
            const d = p.decision;
            caps += d.partes.filter((x) => x.p === "capacidades").length;
            for (const o of d.opciones) if (o.id !== "donde_alcanza" && (TODAS.has(claveSugerencia(o.texto)) || esSugerencia(o.texto))) F(`§25 · ${g.id}: «${o.texto}» va como píldora; es una sugerencia`);
            if (!d.sugerencias.length) continue;
            conSug++;
            if (d.sugerencias.length > SUGERENCIAS_ABIERTO) F(`§25 · ${g.id}: más de ${SUGERENCIAS_ABIERTO} sugerencias`);
            if (d.campo || d.opciones.some((o) => !OPCION_DE_DEPTO.test(o.id) && o.id !== "filtro:quitar")) F(`§25 · ${g.id}: sugerencias con opciones o con el campo en pantalla (${d.opciones.map((o) => o.id).join(",")}${d.campo ? ` campo ${d.campo}` : ""})`);
            const sinCap = d.partes.filter((x) => x.p !== "capacidades" && x.p !== "duda");
            const u = sinCap[sinCap.length - 1];
            if (u && !d.opciones.some((o) => OPCION_DE_DEPTO.test(o.id)) && textoDe(u, p.despues.turno).trim().endsWith("?")) F(`§25 · ${g.id}: sugerencias bajo una pregunta de Franco («${textoDe(u, p.despues.turno)}»)`);
          }
          if (caps > 1) F(`§25 · ${g.id}: «${CAPACIDADES}» sale ${caps} veces`);
        }
        if (conSug < 15) F(`§25 · solo ${conSug} turnos de los guiones traen sugerencias; el piso es 15`);
        // La pantalla: tocarla manda el texto como mensaje (decirConversa, el mismo camino que escribir), una plegada y tres abierta.
        const sugUI = asT.slice(asT.indexOf("function Sugerencias("), asT.indexOf("function FilaOpciones("));
        if (!/onClick=\{\(ev\) => \{ ev\.stopPropagation\(\); alElegir\(t\); \}\}/.test(sugUI) || !/lista\.slice\(0, max\)/.test(sugUI) || !/className="as-sug"/.test(sugUI)) F("§25 · la línea de sugerencia no manda su texto, o no corta en el máximo");
        const usos = Array.from(asT.matchAll(/<Sugerencias lista=\{sugsVisibles\} max=\{(SUGERENCIAS_PLEGADO|SUGERENCIAS_ABIERTO)\} alElegir=\{decirConversa\} \/>/g)).map((m) => m[1]);
        // ⚠ ACTA (09-dic-2026, corrección de la tanda 1 a mediodía, lámina 14: Franco es el círculo). Las barras plegadas salieron con su sugerencia: quedan
        // las del chat abierto (hasta tres).
        if (usos.filter((x) => x === "SUGERENCIAS_PLEGADO").length !== 0 || usos.filter((x) => x === "SUGERENCIAS_ABIERTO").length !== 1) F(`§25 · las sugerencias no están en el chat abierto (hasta tres): ${usos.join(",") || "ninguna"}`);
        // ⚠ ACTA (09-dic-2026, cuarta prueba del recorrido, punto 2; reemplaza la excepción de la tercera): tras la comparación el servidor ya
        // no deja los botones del guion, así que la regla vuelve a ser «sin opciones ni campo»; la única opción que convive con las sugerencias
        // es «Empezar» cuando la conversación empezó con una comparación (punto 6).
        if (!/const soloEmpezar = opsVisibles\.length > 0 && opsVisibles\.every\(\(o\) => o\.id === "empezar"\);/.test(asT)
          || !/const sugsVisibles = conversa && !cv\.revelando && !cv\.enviando && \(\(opsVisibles\.length === 0 \|\| soloEmpezar\) && !campoVisible\) \? cv\.sugerencias : \[\];/.test(asT)) F("§25 · las sugerencias de la pantalla salen con opciones, con el campo o mientras Franco escribe");
        if (SUGERENCIAS_PLEGADO !== 1 || SUGERENCIAS_ABIERTO !== 3) F("§25 · plegado una, abierto tres");
        // La ruta y el simulador: la sugerencia no pasa por el lector, la responde su guion (preview del 06-dic-2026: el lector leyó
        // «¿Cuánto rinden aquí?» como «solo mirar»).
        if (!/const escrita = ev\.tipo === "dice" && !ev\.guiado && !esSugerencia\(ev\.texto\) &&/.test(sinComentarios(leer("src/app/api/asesoria/conversar/route.ts")))) F("§25 · en la ruta, una sugerencia pasa por el lector en vez de su guion");
        if (!/p\.ev\.tipo === "dice" && !p\.ev\.guiado && !esSugerencia\(p\.ev\.texto\)/.test(sinComentarios(leer("scripts/eval/franco-conversa/simulados.ts")))) F("§25 · en el simulador, una sugerencia pasa por el lector en vez de su guion");
        for (const s of Object.values(SUGERENCIAS).flat()) if (!esSugerencia(s.replace("{vecina}", "Providencia"))) F(`§25 · «${s}» no se reconoce como sugerencia (pasaría por el lector)`);
        if (!/\.as-sug \{[^}]*min-height: 44px;[^}]*color: var\(--as-azul\);[^}]*font-family: inherit;[^}]*font-size: 15px; font-weight: 600;/.test(css) || !/\.as-sug \+ \.as-sug \{ border-top: 1px solid #E3E6EB; \}/.test(css)) F("§25 · la línea no es la de la lámina (44 px, azul, Inter 15 px 600, separada por una línea fina)");
        if (/as-sug[^{]*\{[^}]*border-radius/.test(css)) F("§25 · la sugerencia va como píldora (con borde redondeado)");
        const sugD = sugerenciasDe({ estado: "zona_tope", vecina: null, hayRecomendado: false, preguntadas: [] });
        if (sugD.some((s) => s.includes("{vecina}") || s === "¿Cuál me recomiendas?")) F("§25 · sin vecina o sin a quién recomendar, la sugerencia sale igual");
        // Dos sugerencias del depto seguidas (preview del 06-dic-2026). ⚠ ACTA (10-dic-2026, tanda 3, puntos A2 y A3): ninguna de las dos
        // respuestas deja los botones del depto ni cierra con «seguimos con…» (antes se pedía que «¿Seguimos con…?» no se repitiera tal cual).
        {
          const rr = recorrer([...RUTAS[3].pasos, "¿Qué pasa después de firmar?", "¿Cuánto cobra Franco?"]);
          const antes = rr[rr.length - 3];
          if (!antes?.decision.opciones.some((o) => OPCION_DE_DEPTO.test(o.id))) F("§25 · el recorrido de dos sugerencias del depto ya no parte con los botones del depto (el chequeo no mide)");
          for (const x of rr.slice(-2)) {
            if (x.decision.opciones.some((o) => OPCION_DE_DEPTO.test(o.id))) F(`§25 · tras una sugerencia que no habla del depto quedan sus botones (${x.decision.partes.map((y) => y.p).join("+")})`);
            if (/[Ss]eguimos con/.test(textoDecision(x.decision, x.estado.turno))) F("§25 · una sugerencia del depto cierra con «seguimos con…»");
          }
        }
        // «No» a «¿Te muestro dónde te alcanzan en todo el mapa?» (sin pregunta abierta, con sus botones): no repite el mensaje, cierra con
        // una salida y quedan las sugerencias de sin pie (preview del 06-dic-2026).
        {
          const rr = recorrer(["Muéstrame Las Condes", "toca:Sí", "1200000", "toca:Solo", "10000000", "35", "toca:No tengo", "no"]);
          const [pa1, pa2] = rr.slice(-2);
          if (!pa1.decision.opciones.some((o) => o.id === "donde_alcanza")) F("§25 · el recorrido de «no alcanza» ya no llega a la pregunta de «Dónde me alcanza» (el chequeo del no no mide)");
          else {
            const t1 = textoDecision(pa1.decision, pa1.estado.turno), t2 = textoDecision(pa2.decision, pa2.estado.turno);
            if (t1.includes(t2) || pa2.decision.partes.some((x) => x.p === "no_alcanza")) F(`§25 · «no» a «¿Te muestro dónde te alcanzan…?» repite el mensaje («${t2}»)`);
            if (pa2.decision.sugerencias.join(" | ") !== SUGERENCIAS.sin_pie.join(" | ")) F(`§25 · tras el no a «Dónde me alcanza» no quedan las sugerencias de sin pie («${pa2.decision.sugerencias.join(" | ")}»)`);
          }
        }
        // Bajo una pregunta de Franco sin puertas no salen (ningún guion de hoy lo ejercita: fixture sobre la función pura, con su control).
        const ez = recorrer(RUTAS[0].pasos).pop()!.estado;
        const bCtl = new TurnoB(); bCtl.di("ya_dicho");
        const bPreg = new TurnoB(); bPreg.di("dos_puertas");
        if (!sugerenciasDelTurno(ez, bCtl, ctx).lista.length) F("§25 · el control del fixture (zona con tope, sin pregunta) no trae sugerencias: el fixture no mide");
        else if (sugerenciasDelTurno(ez, bPreg, ctx).lista.length) F("§25 · las sugerencias salen bajo una pregunta de Franco («¿Quieres verlo primero, o invertir en este con Franco?»)");
      }
      // 24 · EL DEPTO SIN LO QUE YA ESTÁ EN PANTALLA (06-dic-2026, encargo de Fabrizio, punto 3): mirando Ñuñoa no se dice «el 1, en Ñuñoa»,
      //      ni «cerca del metro Irarrázaval» mirando Irarrázaval. En la función y en cada turno de cada guion que habla de un depto.
      {
        const d1 = U.find((c) => c.id === "nu-01")!;
        const m1 = metroCercano(d1.lat, d1.lng)?.nombre ?? "";
        if (dondeQueda(d1, { tipo: "comuna", nombre: "Ñuñoa" }) !== `cerca del metro ${m1}` || dondeQueda(d1, { tipo: "estacion", nombre: m1 }) !== "en Ñuñoa" || dondeQueda(d1, null) !== `en Ñuñoa, cerca del metro ${m1}`) F(`§24 · dondeQueda no quita la comuna o la estación que ya están en pantalla («${dondeQueda(d1, { tipo: "comuna", nombre: "Ñuñoa" })}»)`);
        const DEL_DEPTO = new Set(["tres_detalle", "depto_datos", "recomienda", "el_mas_barato", "explica_uno"]);
        for (const g of guiones()) {
          let pasos: PasoCorrido[] = [];
          try { pasos = correr(g, ctxDe(g)); } catch { continue; }
          for (const [i, p] of pasos.entries()) {
            const l = p.despues.mirando.lugar;
            if (!l) continue;
            for (const x of p.decision.partes) {
              if (!DEL_DEPTO.has(x.p)) continue;
              const t = textoDe(x, p.despues.turno);
              const repite = l.tipo === "comuna" ? new RegExp(`(, | está | queda )en ${l.nombre}(?![\\wáéíóúñ])`).test(t) : new RegExp(`cerca del metro ${l.nombre}(?![\\wáéíóúñ])`).test(t);
              const yaNombrada = /\b[Ee]l de ([A-ZÁÉÍÓÚÑ][\wáéíóúñ ]+?) (?:es|está|queda)\b(?:[^.]|\.\d)*cerca del metro \1(?![\wáéíóúñ])/.exec(t);
              if (yaNombrada) F(`§24 · ${g.id} t${i + 1} · el nombre del depto ya dice la estación y se repite: «${t}»`);
              if (repite) F(`§24 · ${g.id} t${i + 1} · mirando ${l.nombre}, el depto repite dónde queda: «${t}»`);
            }
          }
        }
      }
      // 20b · reglas 2 y 5, en todos los guiones: las puertas nunca van pegadas a un conteo, a la pregunta por los 3, al reloj ni a la
      //       recomendación del punto muerto; y esa recomendación, una vez por conversación.
      const DE_LA_ZONA = new Set(["mostrar_zona", "mostrar_alcanzan", "mostrar_alcanzan_alt", "mostrar_filtrado", "pocos", "pocos_mapa", "elige_tu", "toca_punto", "acotar", "proponer_3", "proponer_4"]);
      for (const g of guiones()) {
        let pasos: ReturnType<typeof correr> = [];
        try { pasos = correr(g, ctxDe(g)); } catch { continue; }
        let recs = 0;
        pasos.forEach((p, i) => {
          const pp = ids(p.decision);
          const conPuertas = p.decision.opciones.some((o) => PUERTA.test(o.id)) && p.decision.opciones.some((o) => o.id.startsWith("avanzar:"));
          if (conPuertas && (pp.some((x) => DE_LA_ZONA.has(x)) || "quieto" in (p.hace as object))) F(`§20 · ${g.id} t${i + 1}: las dos puertas sin que pidiera un depto (${pp.join("+")})`);
          if (pp.includes("proponer_4")) recs++;
        });
        if (recs > 1) F(`§20 · ${g.id}: la recomendación del punto muerto sale ${recs} veces`);
      }
      // 20c · regla 3: «¿cuál me recomiendas?» con el criterio de los 3 (el que más rinde bajo el tope), nunca «el más barato» a secas.
      const gr = recorrer(["Muéstrame Ñuñoa", "gano 3 millones, compro solo y tengo 30 millones de pie", "toca:si", "¿cuál me recomiendas?"]);
      const tres20 = gr[2].estado.mirando.tres.map((id) => U.find((c) => c.id === id)!);
      const tope20 = RINDE_MAX_TRES_POR_DEFECTO;
      const bajo20 = tres20.filter((c) => (capRate(c, UF) ?? -1) <= tope20).sort((a, b) => (capRate(b, UF) ?? -1) - (capRate(a, UF) ?? -1));
      const elegido = gr[3].decision.opciones.find((o) => o.id.startsWith("avanzar:"))?.id.slice(8);
      if (!elegido || elegido !== (bajo20[0] ?? tres20[0])?.id || !/más rinde por arriendo/.test(tx20(gr[3])) || /es el más barato\b/.test(tx20(gr[3]))) F(`§20 · «¿cuál me recomiendas?» no elige con el criterio de los 3 (eligió ${elegido}; «${tx20(gr[3])}»)`);
      const ctxTope: Ctx = { ...ctx, rindeMaxTres: Math.min(...tres20.map((c) => capRate(c, UF) ?? 1)) - 0.0001 };
      const grT = recorrer(["Muéstrame Ñuñoa", "gano 3 millones, compro solo y tengo 30 millones de pie", "toca:si", "¿cuál me recomiendas?"], ctxTope);
      const tresT = grT[2].estado.mirando.tres.map((id) => U.find((c) => c.id === id)!);
      const masRinde = [...tresT].sort((a, b) => (capRate(b, UF) ?? -1) - (capRate(a, UF) ?? -1))[0];
      const elegidoT = grT[3].decision.opciones.find((o) => o.id.startsWith("avanzar:"))?.id.slice(8);
      if (!elegidoT || (elegidoT !== masRinde?.id && grT[2].estado.mirando.porQue?.[elegidoT] !== "rinde")) F(`§20 · con todos sobre el tope, la recomendación no cae en el que más rinde de sus 3 (eligió ${elegidoT})`);
      // 20d · regla 4: el nombre lo distingue en la vista: nunca «el de Las Condes» dentro de Las Condes, ni la estación que se está mirando.
      // Lejos de todo metro (el oriente de Las Condes), el nombre cae en los m²: dentro de la comuna, sin la comuna; fuera de ella, con ella.
      const lejos = { lat: -33.385, lng: -70.475, comuna: "Las Condes", m2: 71, precioUF: 4100 };
      if (metroCercano(lejos.lat, lejos.lng)) F("§20 · el depto de prueba de 20d quedó cerca de un metro: muévelo");
      const nLc = nombreDistinto(lejos, { tipo: "comuna", nombre: "Las Condes" }), nFuera = nombreDistinto(lejos, { tipo: "comuna", nombre: "Vitacura" });
      if (/Las Condes/.test(nLc) || !/71 m²/.test(nLc) || !/en Las Condes/.test(nFuera)) F(`§20 · dentro de Las Condes, un depto se nombra «${nLc}» (fuera, «${nFuera}»)`);
      const ll1 = U.find((c) => c.id === "ll-01")!;
      const nLl = nombreDistinto(ll1, { tipo: "estacion", nombre: "Pedro de Valdivia" });
      if (/Pedro de Valdivia/.test(nLl) || !/m²|UF/.test(nLl)) F(`§20 · mirando Pedro de Valdivia, un depto se nombra «${nLl}»`);
      // La recomendación del punto muerto, una vez: un segundo reloj después de hablar de otra cosa no la repite.
      const g2r = recorrer(["Muéstrame Ñuñoa", "gano 3 millones, compro solo y tengo 30 millones de pie", "toca:si", "quieto:45", "¿y qué gastos tiene un depto?", "quieto:45", "quieto:90"]);
      if (!ps20(g2r[3]).includes("proponer_4") || g2r.slice(4).some((r) => ps20(r).includes("proponer_4"))) F(`§20 · la recomendación del punto muerto no sale una sola vez (${g2r.slice(3).map((r) => ps20(r).join("+") || "nada").join(" / ")})`);
      // Una vez en la CONVERSACIÓN, no por depto (eso ya lo cuida «una vez por propuesta»): con la marca de que ya recomendó otro, el
      // reloj frente a 3 deptos nuevos no recomienda (hoy cambiar de zona no vuelve a proponer los 3; la marca lo sostiene si mañana sí).
      const tras4 = decidir({ ...g2r[2].estado, recomendo: true }, { tipo: "quieto", s: 45 }, ctx);
      if (ps20(tras4).includes("proponer_4")) F("§20 · ya recomendó una vez en la conversación y el reloj vuelve a recomendar");
      // 20h · ajuste 8: con 0 deptos el mapa encuadra la zona (el círculo de la estación o el borde de la comuna), no la ciudad.
      const [pe] = recorrer(["Muéstrame Plaza Egaña"]);
      const mPe = pe.decision.acciones.find((a) => a.tipo === "mostrar") as { ids: string[]; lugar: { nombre: string } | null } | undefined;
      if (!mPe || mPe.ids.length || mPe.lugar?.nombre !== "Plaza Egaña") F("§20 · una zona sin deptos no lleva el mapa a esa zona");
      const est20 = { tipo: "estacion" as const, nombre: "X", lat: -33.45, lng: -70.6, radioM: 800 };
      const k20 = cajaDeZona(est20, null);
      if (Math.abs((k20.n - k20.s) * 111_320 / 2 - 800) > 5 || k20.e - k20.w > 0.03) F(`§20 · la caja de una estación no es su círculo (${JSON.stringify(k20)})`);
      const kc = cajaDeZona({ tipo: "comuna", nombre: "Y", lat: -33.45, lng: -70.6, radioM: null }, [[-33.5, -70.7, -33.4, -70.55, -33.42, -70.65]]);
      if (kc.s !== -33.5 || kc.n !== -33.4 || kc.w !== -70.7 || kc.e !== -70.55) F(`§20 · la caja de una comuna no es su borde (${JSON.stringify(kc)})`);
      const encSrc = cuerpoDe(sinComentarios(leer("src/app/explorar/mapa-explorar.tsx")), "encuadrarRef.current = () =>");
      if (!/if \(!ps\.length && z\) \{[^]*?encuadrarCaja\(cajaDeZona\(z, null\)\);[^]*?return;\s*\}\s*encuadrarCaja\(cajaRecortada\(ps\) \?\? CAJA_GRAN_SANTIAGO\);/.test(encSrc)) F("§20 · con 0 deptos y una zona, el mapa no encuadra la zona");
      if (lineaMostrar(0, "cerca de Plaza Egaña") !== "No hay deptos cerca de Plaza Egaña que mostrar.") F(`§20 · la línea de la vista con 0 dice «${lineaMostrar(0, "cerca de Plaza Egaña")}»`);
      // 20i · ajuste 13: el criterio dice lo que hace el motor (plazo por edad, plusvalía proyectada, gastos) y el perfil sin pie no promete avisar.
      const filaCrit = (q: string) => CRITERIO_MD.split("\n").find((l) => l.startsWith(`| ${q} |`)) ?? "";
      const fEdad = filaCrit("¿Influye mi edad?"), fSube = filaCrit("¿Cuánto va a subir de precio?"), fGastos = filaCrit("Aparte del dividendo, ¿qué más se paga?");
      const tramos = [[45, 30], [46, 25], [50, 25], [51, 20], [55, 20], [56, 15], [60, 15], [61, 10], [66, 5]] as const;
      if (tramos.some(([ed, pl]) => plazoDeEdad(ed) !== pl) || !/no pasen de 75/.test(fEdad) || !/hasta 45 años, 30; 46 a 50, 25; 51 a 55, 20; 56 a 60, 15; 61 a 65, 10; desde 66, 5/.test(fEdad)) F("§20 · la fila de la edad no dice los tramos del motor (edad más plazo hasta 75)");
      if (!fSube.includes(`sube ${Math.round(PLUSVALIA_PROYECCION_ANUAL * 100)} % al año sobre la UF`) || /1 %, 3 % y 5 %|subieron \[cifra del motor\]/.test(fSube)) F("§20 · la fila de cuánto va a subir no dice lo que proyecta el motor, o nombra la plusvalía por comuna");
      if (!/Contribuciones, mantención, un 5 % del año con el depto vacío \(el arriendo que no entra y sus gastos comunes\) y el corretaje y los arreglos cuando cambia el arrendatario\. No cuento administración/.test(fGastos)) F("§20 · la fila de los gastos no dice la lista del motor");
      // 20e · ajuste 9: sin ninguno con el estimado, lo dice antes de pedir los datos, una vez.
      const ge = recorrer(["Muéstrame algo cerca del metro Manquehue", "toca:dorm:2", "3 millones", "toca:g:compra:solo", "30 millones", "34"]);
      if (!/con el estimado no veo ninguno que te alcance\. Para confirmarlo necesito dos datos más\./.test(tx20(ge[4]))) F(`§20 · sin ninguno con el estimado, no lo dice antes de pedir los datos («${tx20(ge[4])}»)`);
      if (ps20(ge[5]).includes("no_alcanza_estimado")) F("§20 · el aviso del estimado se repite en el turno siguiente");
      // 20f · ajuste 10: «¿por qué el 2?» sin sus 3 a la vista pregunta a cuál se refiere u ofrece mostrarlos; nunca la comisión ni el modelo.
      const g10 = recorrer(["Muéstrame Ñuñoa", "¿por qué el 2?"]);
      if (!ps20(g10[1]).includes("cual_depto") || ps20(g10[1]).some((x) => x === "tema_comision" || x === "duda") || g10[1].decision.modelo || !g10[1].decision.opciones.some((o) => o.id === "si")) F(`§20 · «¿por qué el 2?» sin los 3 no pregunta a cuál se refiere (${ps20(g10[1]).join("+")})`);
      const g10b = recorrer(["Muéstrame Los Leones", "gano 3 millones, compro solo y tengo 30 millones de pie", "ábrelo", "lo quiero"]);
      if (g10b.slice(2).some((r) => !ps20(r).includes("cual_depto") || r.decision.modelo || r.decision.opciones.some((o) => PUERTA.test(o.id)))) F(`§20 · «ábrelo» o «lo quiero» sin un depto sobre la mesa no preguntan cuál (${g10b.slice(2).map((r) => ps20(r).join("+")).join(" / ")})`);
      // 20g · ajuste 12: tras «Seguir mirando», «Toca cualquier punto» o un «no», a los 40 s el reloj no ofrece un depto ni sus puertas.
      for (const pasos of [
        ["Muéstrame Ñuñoa", "gano 3 millones, compro solo y tengo 30 millones de pie", "toca:si", "quieto:45", "toca:no", "quieto:45", "quieto:90"],
        ["Muéstrame Ñuñoa", "gano 3 millones, compro solo y tengo 30 millones de pie", "toca:tres:mapa", "quieto:45"],
        ["Muéstrame Ñuñoa", "gano 3 millones, compro solo y tengo 30 millones de pie", "toca:no", "quieto:45"],
      ]) {
        const rs = recorrer(pasos);
        const iNo = pasos.findIndex((x) => x === "toca:no" || x === "toca:tres:mapa");
        for (const r of rs.slice(iNo + 1)) if (!r.decision.nada || r.decision.opciones.some((o) => PUERTA.test(o.id))) F(`§20 · tras «${pasos[iNo].slice(5)}», el reloj vuelve a ofrecer algo (${ps20(r).join("+")})`);
      }
    }

    // ── §30 · la matriz de pedidos en cada paso del guion (prioridad cero del recorrido, 09-dic-2026; franco-base-matriz.ts) ──
    for (const m of matrizGuion(ctx)) F(m);
    // ── §31 · comparar en la conversación del mapa, el guion que se retoma una vez y el perfil guardado (tercera prueba, franco-base-comparar.ts) ──
    for (const m of compararCharla(ctx)) F(m);
    // ── §32 · el guion que vuelve a lo pendiente (paso 6, 19-dic-2026; los casos por camino viven en el banco, «El guion que vuelve»).
    // Lo que el banco no puede ejercitar con datos reales: toda comparación termina hoy con sus propios botones (que ya frenan el retome),
    // así que el resguardo de la comparación se lee del código; y el retome es solo de un turno de la persona, nunca del reloj ni del mapa.
    {
      const dec = sinComentarios(leer(`${DIR_BASE}/decidir.ts`));
      const fn = dec.match(/function retomarPendiente\([^]*?\n\}/)?.[0] ?? "";
      if (!fn) F("§32 · NO CORRIÓ: no encontré retomarPendiente en decidir.ts");
      else {
        if (!/if \(e\.cmpMapa\?\.turno === e\.turno \|\| e\.cmpZonas\?\.turno === e\.turno\) return;/.test(fn)) F("§32 · el retome no se frena en medio de una comparación (cmpMapa o cmpZonas de este turno)");
        if (!/if \(!k \|\| \(ev\.tipo !== "dice" && ev\.tipo !== "toca"\)\) return;/.test(fn)) F("§32 · el retome no es solo de un turno de la persona (escribió o tocó)");
        if (!/b\.opciones = \[OPC_SEGUIR_GUION\];/.test(fn)) F("§32 · el retome no deja solo «Seguir con las preguntas»");
      }
      if (!/unaSolaRespuesta\(e, e0, b\);\s*respuestaSola\(e, e0, b\);[^]*?retomarPendiente\(e, e0, b, ev, ctx\);/.test(dec)) F("§32 · el retome no corre después de armar la respuesta (respuestaSola antes que retomarPendiente)");
      const retoma = (n: number) => PLANTILLAS.retoma_pendiente.variantes[0]({ n });
      if (retoma(3) !== "Me quedan 3 preguntas para afinar lo que te alcanza." || retoma(1) !== "Me queda 1 pregunta para afinar lo que te alcanza.") F("§32 · la frase del retome no es la aprobada");
    }
  } catch (err) {
    F(`el tier reventó: ${(err as Error).stack ?? err}`);
  }
  for (const m of fallas) console.log(`  ✗ ${m}`);
  console.log(fallas.length ? `  FRANCO-BASE: ${fallas.length} fallas duras` : "  ✓ FRANCO-BASE: los 87 guiones, los invariantes, una vez por propuesta, los supuestos, las variantes, la voz, la pantalla del teléfono y las dos puertas");
  return { hard: fallas.length };
}

if (require.main === module) void runFrancoBase().then((r) => process.exit(r.hard ? 1 : 0));
