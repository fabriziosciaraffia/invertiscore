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
import { distanciaM } from "../../../src/lib/asesoria/tres";
import { METRO_STATIONS } from "../../../src/lib/metro-stations";
import { creditoPorRentaRegla, topesDeCompra, piePctDe, CAMINO_DE_HOY } from "../../../src/lib/tope/regla";
import { decidir, clavePropuesta, claveDePregunta, type Ctx, type Decision } from "../../../src/lib/franco-conversa/base/decidir";
import { estadoInicial, type EstadoConversacion, type Evento } from "../../../src/lib/franco-conversa/base/estado";
import { miles, PLANTILLAS, GUION_TEXTO, REENCAUCE_TEXTO, lineaSupuestos, resumenDeConversacion, textoDe, terminaConPaso, variante, type IdPlantilla } from "../../../src/lib/franco-conversa/base/plantillas";
import { SUPUESTOS, SUPUESTO_TEXTO } from "../../../src/lib/franco-conversa/base/supuestos";
import { palabraProhibida, RIOPLATENSES, VOSEO as VOSEO_DOCTRINA } from "../../../src/lib/franco-conversa/base/voz";
import { calcularTope } from "../../../src/lib/franco-conversa/base/tope";
import { buscarLugar, dormitoriosParaAfinar, RADIO_ESTACION_M } from "../../../src/lib/franco-conversa/base/zona";
import { armarRespuesta, estadoValido, eventoValido, mensajesDe, MAX_TEXTO_EVENTO } from "../../../src/lib/franco-conversa/base/conversar";
import { controlesDuda, DUDA_ERROR, ESQUEMA_DUDA, DUDA_SIN_RESPUESTA, DUDA_TOPE, fraseDeEntendido, REGLAS_DUDA, variableDuda, type Entendido } from "../../../src/lib/franco-conversa/base/prompt-duda";
import { clasificar } from "../../../src/lib/franco-conversa/base/clasificar";
import { validarComando } from "../../../src/lib/franco-conversa/base/comandos";
import { PUNTO_MUERTO_S_POR_DEFECTO, puntoMuertoS } from "../../../src/lib/franco-conversa/base/supuestos";
import { VOSEO as VOSEO_CHAT } from "../../../src/lib/franco-conversa/prompt";
import { RITMO, planTurno, vistaEn, cabeEnBarra, lineasDe, duracionMensaje, type PiezaTurno } from "../../../src/lib/franco-conversa/base/ritmo";
import { accesoDeEntorno } from "../../../src/lib/asesoria/acceso";
import { sinPreguntaPendiente, sinTecladoSinToque, type MensajeHilo } from "../../../src/app/explorar/asesoria/conversacion";
import { anotarAbrio, anotarFirmo, borrarAbrio, borrarFirmo, CLAVE_ABRIO, CLAVE_CONVERSACION, CLAVE_FIRMO, leerAbrio, leerFirmo } from "../../../src/app/explorar/asesoria/abrio";
import { INVERTIR_CON_FRANCO, NOTA_INVERTIR, VER_ESTE_DEPTO, notaVer } from "../../../src/lib/franco-conversa/base/puertas";
import { HOJA_FIRMA_COPY, validarFirmaChat } from "../../../src/lib/invierte-v2/firma-chat";
import { VERSION_ORDEN } from "../../../src/lib/invierte-v2/orden";
import { INVIERTE_COPY } from "../../../src/lib/invierte/invierte";
import { MOTIVOS_REGISTRO } from "../../../src/lib/explorar/abierto";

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
export interface Guion { id: string; titulo: string; turnos: Turno[]; /** El mapa sin nuevos con pie en cuotas (como hoy). */ sinNuevos?: boolean; /** Los análisis que le quedan (la pantalla los manda con cuenta). */ creditos?: number }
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
export function correr(g: Guion, ctx: Ctx): PasoCorrido[] {
  let e = estadoInicial();
  const out: PasoCorrido[] = [];
  for (const t of g.turnos) {
    const r = decidir(e, evento(t.hace, e), ctx);
    out.push({ hace: t.hace, antes: e, despues: r.estado, decision: r.decision, texto: textoDecision(r.decision, r.estado.turno) });
    e = r.estado;
  }
  return out;
}

/** Los cierres que entregan a la pantalla (los 3, el mapa, la hoja, el depto): no necesitan pregunta. Lista cerrada a propósito. */
const ENTREGAS = new Set(["tres", "tres_sin_tope", "explica_tres", "donde_mapa", "hoja_cuenta", "avanzar_usado", "listo_mis_deptos", "nuevos_mostrados", "unidades", "puerta_propuesta", "despedida"]);
/** «1» con el verbo en plural (punto 6): «te alcanzan 1», «hay 1 que convienen», «quedan 1», «convienen 1». */
export const PLURAL_CON_UNO = /\b(te alcanzan|convienen|quedan|rinden) 1\b|\b1 que (convienen|te alcanzan|rinden)\b/i;

/** Lo más largo que va después de la respuesta a una duda: una pregunta corta (la del guion de complementar renta mide 88). */
const TRAS_DUDA_MAX = 100;

/** Lo que vale en todos los turnos (§3). Devuelve las faltas. */
export function invariantes(p: PasoCorrido): string[] {
  const f: string[] = [];
  const d = p.decision, ps = ids(d);
  if (!d.nada && !(terminaConPaso(d.partes[d.partes.length - 1]) || d.opciones.length > 0 || d.campo != null)) f.push(`termina sin paso: ${ps.join(" + ")}`);
  if (d.nada && d.partes.length) f.push("«nada» con partes");
  const PIDE: Record<string, string> = { pedir_renta: "renta", pedir_pie: "pie", pedir_edad: "edad", pedir_deudas: "deudas", pedir_deudas_monto: "deudas", pedir_tipo_renta: "tipoRenta" };
  for (const x of ps) {
    const k = PIDE[x];
    if (k && p.despues.perfil[k as keyof EstadoConversacion["perfil"]] != null) f.push(`pide ${k} que ya tiene`);
  }
  for (const x of d.partes) if (x.p === "guion" && p.despues.perfil[x.d?.clave as keyof EstadoConversacion["perfil"]] != null) f.push(`el guion pide ${x.d?.clave} que ya tiene`);
  if (ps.includes("reencauce") && d.acciones.some((a) => a.tipo === "mostrar")) f.push("«Volvamos» después de mostrar lo pedido");
  if (ps.some((x) => /^(fuera_|no_alcanza|zona_vacia|no_conozco|barrio$)/.test(x)) && d.opciones.length === 0) f.push("un «no» sin salida");
  // NINGUNA DECISIÓN SIN PREGUNTA NI OPCIONES (pasada del 03-dic-2026, punto 1): fuera de «nada», el turno termina en opciones, en un campo,
  // en una pregunta o en una entrega a la pantalla (los 3, el mapa, la hoja, el depto). No se apoya en la marca `paso` de las plantillas.
  const ultimo = ps[ps.length - 1];
  if (!d.nada && !(d.opciones.length > 0 || d.campo != null || p.texto.trim().endsWith("?") || ENTREGAS.has(ultimo))) f.push(`decisión sin pregunta ni opciones: ${ps.join(" + ")} «${p.texto}»`);
  // La duda puede cerrar el turno solo si quedan los botones de una propuesta que ya se hizo (Familia 1: no se repite, quedan sus botones).
  const kPa = p.despues.preguntaAbierta ? claveDePregunta(p.despues.preguntaAbierta, p.despues) : null;
  const yaPropuesta = d.opciones.length > 0 && !!kPa && !!p.antes.ofrecido?.[kPa];
  if (ultimo === "duda" && !yaPropuesta) f.push("la duda cierra el turno (falta el paso del estado)");
  // Tras una duda, solo las opciones o una pregunta corta (detalle 1 del 03-dic-2026): nunca un mensaje anterior entero de nuevo.
  if (ps[0] === "duda" && !ps.includes("reencauce")) {
    const despues = d.partes.slice(1).map((x) => textoDe(x, p.despues.turno)).join(" ").trim();
    if (despues.length > TRAS_DUDA_MAX) f.push(`tras la duda, ${despues.length} caracteres (máximo ${TRAS_DUDA_MAX}): «${despues}»`);
  }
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
const VOSEO = /\b(ten[ée]s|quer[ée]s|pod[ée]s|sab[ée]s|sos|deb[ée]s|ven[ií]s|ped[ií]s|mir[áa]te|mir[á]|dec[ií]me|dec[ií]|cont[áa]me|fij[áa]te|and[á]|ven[í]|hac[é]|ten[é]|busc[á]|eleg[í]|toc[á]|escrib[í]|cre[á]|mov[é]|llev[á]|avis[á]|registr[á]|abr[í]|segu[í]|pregunt[á]|dej[á]|esper[á])\b/i;
const VOSEO_AGUDO = /\b[a-záéíóúñ]+(ás|és|ís)\b/gi;
const AGUDAS_OK = new Set(["más", "después", "además", "atrás", "país", "interés", "inglés", "jamás", "detrás", "través", "estás", "quizás"]);
function muestraDatos(): Record<string, unknown> {
  return { uf: 3160, n: 14, donde: "cerca de Manquehue", vecina: "cerca de Los Leones", etiqueta: "de 2 dormitorios cerca de Manquehue", supuestos: ["a 30 años", "sin deudas", "con contrato", "con 80 % de financiamiento"], tipo: "con contrato", monto: "$2.500.000", dato: "renta", valor: "$2.500.000", primera: true, precio: 3100, rinde: 6.1, que: "estacionamiento", nombre: "Irarrázaval", ref: "el 2", tipologia: "2 dormitorios", m2: 52, razon: "es el que más rinde por arriendo de los 3", arriendo: 520000, flujo: -85000, lead: "De tus 3, el 2 es el más barato.", creditos: 3, razones: ["es el más barato", "se paga solo con su arriendo"], lugar: "Ñuñoa", otra: "en Ñuñoa", a: "$300.000.000", b: "UF 300", clave: "renta" };
}
export function todosLosTextos(): Array<{ id: string; v: number; texto: string }> {
  const out: Array<{ id: string; v: number; texto: string }> = [];
  for (const [id, pl] of Object.entries(PLANTILLAS)) {
    if (id === "guion" || id === "reencauce") continue;
    pl.variantes.forEach((fn: (d: Record<string, unknown>) => string, v: number) => out.push({ id, v, texto: fn(muestraDatos()) }));
  }
  for (const [k, t] of Object.entries(GUION_TEXTO)) out.push({ id: `guion:${k}`, v: 0, texto: t });
  for (const [k, t] of Object.entries(REENCAUCE_TEXTO)) out.push({ id: `reencauce:${k}`, v: 0, texto: t });
  return out;
}

/** El cuerpo de una función (de su firma a la llave que la cierra), para que un chequeo de cableado no lo satisfaga otra parte del archivo. */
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
  console.log("\n─── TIER FRANCO-BASE (la conversación la lleva el código: 44 guiones, invariantes, supuestos, variantes y voz · 0 tokens) ───");
  const fallas: string[] = [];
  const F = (m: string) => fallas.push(m);
  try {
    const U = universo();
    const ctx: Ctx = { universo: U, uf: UF, tasaPct: TASA, puntoMuertoS: 40, nuevos: nuevos() };
    const ctxDe = (g: Guion): Ctx => ({ ...ctx, ...(g.sinNuevos ? { nuevos: [] } : {}), ...(g.creditos != null ? { creditos: g.creditos } : {}) });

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
    // «Pocos que abrir» con la zona entera (filtro de los que se pagan solos y tope de precio) sin una coma doble (clientes simulados,
    // 04-dic-2026: «entre los que se pagan solos,, yo miraría…»). Ningún guion llega a esa rama sin una duda, así que se prueba la plantilla.
    for (const v of PLANTILLAS.pocos_abrir.variantes) for (const donde of ["en Ñuñoa que se pagan solos", "en Ñuñoa bajo UF 3.000", "en Ñuñoa que se pagan solos bajo UF 3.000"]) {
      const t = v({ n: 6, donde, dicho: false, corto: false, filtro: true, ref: "el de Ñuble", razones: ["es el más barato (UF 2.490)"], precio: 2490, tres: false });
      if (/,\s*,|,\s*[.?]/.test(t)) F(`§2 · pocos_abrir con puntuación doble: «${t}»`);
    }
    if (gs.length !== 69) F(`§2 · hay ${gs.length} guiones; son 69 (si sumas uno, súmalo acá y en el encabezado)`);
    const esperados = ["C1", "C2", "C3", "C4", "C5", "C5b", "C6", "K01", "K03", "K04", "K05", "K07", "K10", "K10b", "K10c", "K14", "K20", "KJ", "KJb", "P1", "P2", "P2b", "P3", "P3b", "P4", "P5", "P5b", "P6", "P7", "P8", "P9", "P10", "P11", "P11b"];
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
      if (llamadas !== (({ C2: 1, K20: 1, P1: 1, P4: 1, P9: 1, P21: 3, P24: 2 } as Record<string, number>)[g.id] ?? 0)) F(`${g.id} · ${llamadas} llamadas al modelo`);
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
      if (/rentabilidad|cap rate|ltv/i.test(texto) || (/dividendo/i.test(texto) && id !== "depto_datos")) F(`${tag} usa lenguaje interno: «${texto}»`);
    }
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
      if (iDuda !== 0 || !ms.slice(iDuda + 1).some((m) => m.tipo === "texto" && /Volvamos/.test(m.texto))) F(`§8 · la respuesta del modelo no va primero, en su burbuja, antes del «Volvamos»: ${JSON.stringify(ms)}`);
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
    if (!/controlesDuda\(json\.respuesta, p\.pregunta\)/.test(leer("src/lib/franco-conversa/turno-duda.ts"))) F("§8 · la duda no le pasa la pregunta a sus controles (los créditos sin preguntar no se frenan)");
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
    const eCred = pasosC1[4].despues;
    const pieCred = Number(eCred.perfil.pie?.valor), topeCred = eCred.tope?.uf;
    const vCred = variableDuda({ e: eCred, despues: "", pregunta: "¿cuánto me presta el banco?" });
    const lineaCred = vCred.split("\n").find((l) => l.includes("el banco le prestaría"));
    if (topeCred == null || !Number.isFinite(pieCred) || !lineaCred || !lineaCred.includes(`UF ${miles(topeCred - pieCred)}`) || !lineaCred.includes(`a ${eCred.tope!.plazo} años`)) F(`§8 · la duda no sabe cuánto le presta el banco (el tope menos el pie): «${lineaCred ?? "sin línea"}»`);

    // 8f · el cableado: el interruptor antes de todo, el modelo solo con una duda, la UF y los segundos de config.
    const ruta = sinComentarios(leer("src/app/api/asesoria/conversar/route.ts"));
    const post = cuerpoDe(ruta, "export async function POST(");
    const i404 = post.search(/if \(!acceso\.habilitada \|\| !acceso\.prueba\) return NextResponse\.json\([^)]*\{ status: 404 \}\)/);
    const iDecidir = post.indexOf("decidir(estado, ev, ctx)");
    const iSinModelo = post.search(/if \(!r\.decision\.modelo\) return /);
    const llamadas = post.split("contestarDuda(").length - 1;
    if (i404 < 0 || iDecidir < 0 || i404 > iDecidir) F("§8 · la ruta no responde 404 a los dispositivos sin habilitar antes de decidir");
    if (iSinModelo < 0 || iSinModelo > post.indexOf("contestarDuda(") || llamadas !== 1) F("§8 · la ruta llama al modelo sin una duda (o más de una vez)");
    if (!/topePreguntas\(/.test(post) || !/topeCosto\(/.test(post) || post.indexOf("topeCosto(") > post.indexOf("contestarDuda(")) F("§8 · el modelo se llama sin los topes de preguntas y de gasto");
    if (!/decidir\(estado, \{ tipo: "dice", texto: frase \}, ctx\)/.test(post)) F("§8 · lo que entendió el modelo no vuelve a pasar por decidir");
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
    if (!/else if \(c\.tipo === "tres"\) \{ setTres\(c\.ids\); setActivo\(0\); pliega = "tres"; if \(esPC\) cambiar\(\(x\) => \(\{ \.\.\.x, vista: "tres" \}\)\); \}/.test(aplicar) || !/if \(pliega\) \{ cerrarTeclado\(\); cambiar\(\(x\) => \(\{ \.\.\.x, vista: pliega! \}\)\); \}/.test(aplicar)) F("§8 · los 3 que pide Franco no pasan a la vista «tres» (en el computador no se ven en el panel)");
    if (!/\{x\.id === idConTres && panelTres\}/.test(as) || !/\{!\(conversa && idConTres != null\) && panelTres\}/.test(as)) F("§8 · en el computador, los 3 no van después del mensaje que los trajo (lo que Franco dice después queda escondido arriba)");
    const cliConv = cuerpoDe(cli, "const enviar = useCallback(async (ev: Evento, extra?: { creditos?: number | null }): Promise<boolean> =>");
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
    if (!new RegExp(`\\.as-entra \\{ animation: as-entra ${RITMO.tarjetaMs}ms`).test(css) || !/@media \(prefers-reduced-motion: reduce\) \{\s*\.as-puntos i, \.as-entra \{ animation: none; \}/.test(css)) F("§9 · la tarjeta no entra en los 200 ms del ritmo o se mueve con «reducir movimiento»");
    // Las opciones y el campo aparecen cuando termina el texto; el último mensaje de la persona queda a la vista.
    if (!/const opsVisibles = cv\.revelando \? \[\] : opsConversa;/.test(asT) || !/const campoVisible = cv\.revelando \? null : cv\.campo;/.test(asT)) F("§9 · las opciones aparecen antes de que termine el texto");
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
      if (!/const base = ev\.tipo === "abrio" && nuevos\.length > 0 && \(antes\.estado\?\.preguntaAbierta != null \|\| antes\.opciones\.length > 0\) \? sinPreguntaPendiente\(conMio\.hilo\) : conMio\.hilo;\s*guardar\(\{ estado: d\.estado, hilo: \[\.\.\.base, \.\.\.nuevos\]/.test(cvT)) F("§9 · el mensaje del depto abierto se apila bajo la pregunta pendiente");
    }
    if (!/const panel = esPC && ultimoConTres \? h\.querySelector<HTMLElement>\('\[data-asesoria="tres-panel"\]'\) : null;\s*if \(panel\) tope = Math\.min\(tope, arribaDe\(panel, 12\)\);/.test(asT)) F("§9 · en el computador, al aparecer los 3 el hilo baja al final y el primero queda fuera de la vista");
    if (!/\{cv\.puntos && <Puntos \/>\}/.test(asT) || !/<MensajeConversa x=\{x\} palabras=\{v\.palabras\} alCompletar=\{\(\) => cv\.completar\(x\.id\)\} \/>/.test(asT)) F("§9 · el hilo no muestra los puntos ni el tipeo");

    // 9b · LA BARRA PLEGADA (punto 3): la respuesta corta se queda en la barra; la larga, o de varios mensajes, abre el chat.
    const ancho8 = (t: string) => t.length * 8;
    if (!cabeEnBarra([tx("Listo, te muestro los de Ñuñoa.")], 340, ancho8)) F("§9 · una respuesta corta no cabe en la barra");
    if (cabeEnBarra([tx(Array(30).fill("palabra").join(" "))], 340, ancho8)) F("§9 · una respuesta de más de dos líneas cabe en la barra");
    if (cabeEnBarra([tx("Listo."), tx("¿Algo más?")], 340, ancho8) || cabeEnBarra([{ tipo: "tarjeta", texto: "UF 2.630" }], 340, ancho8)) F("§9 · dos mensajes (o una tarjeta) caben en la barra");
    if (lineasDe("uno dos tres", 1000, ancho8) !== 1 || lineasDe("aaaa bbbb cccc", 40, ancho8) !== 3 || lineasDe("", 100, ancho8) !== 0) F("§9 · el corte por líneas no cuenta bien");
    const aplicar9 = cuerpoDe(asT, "const aplicarAcciones = (");
    if (!/const abrirParaLeer = desdeBarra && mensajes\.length > 0 && !cabeLaRespuesta\(mensajes\);/.test(aplicar9) || !/const desdeBarra = !esPC && desdeBarraRef\.current;/.test(aplicar9)) F("§9 · la respuesta larga a lo escrito desde la barra no abre el chat");
    if (!/desdeBarraRef\.current = !esPC && vista !== "chat";/.test(asT)) F("§9 · la pantalla no anota que se escribió desde la barra plegada");
    if (!/<div className="as-barra-linea">\{lineaConversa\("conversa-linea"\)\}<\/div>/.test(asT) || !/if \(cv\.puntos\) return <Puntos dataAsesoria=\{dataAsesoria\} \/>;/.test(asT)) F("§9 · la barra no muestra la respuesta (o los puntos) de Franco");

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
    if (!/autoComplete: "off"/.test(cvT) || !/"aria-autocomplete": "none"/.test(cvT) || !/"data-form-type": "other"/.test(cvT) || (cvT.match(/\{\.\.\.SIN_AUTOLLENADO\}/g) ?? []).length !== 2 || /<form/.test(cvT)) F("§9 · los campos de la conversación invitan al autollenado (o van en un <form>)");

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
      [{ cuenta: true, creditos: 1 }, "1 crédito · te queda 1"], [{ cuenta: true, creditos: 0 }, "1 crédito · se compra al abrir"], [{ cuenta: true, creditos: null }, "1 crédito"],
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
    if ((asT.match(/opsVisibles\.filter\(\(o\) => !o\.id\.startsWith\("ver:"\) \|\| o\.nota\)/g) ?? []).length !== 2) F("§10 · con los 3 compactos, la fila se come «Ver este depto» de las dos puertas");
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
    if (!/\.as-firma-hoja \{[^}]*flex-direction: column;[^}]*max-height: calc\(100dvh - 24px\);/.test(css) || !/\.as-firma-scroll \{[^}]*min-height: 0; overflow-y: auto;/.test(css) || !/\.as-firma-campo input \{[^}]*height: 48px;/.test(css) || !/\.as-firma-no \{ min-height: 44px;/.test(css)) F("§10 · la hoja no cabe entera (scroll adentro, botón a la vista) o sus campos no miden 48 px");
    // 10g · la ruta: sin acceso, 404; ya firmado, solo suma; sin el perfil de la asesoría, el otro camino.
    const rutaFirma = sinComentarios(leer("src/app/api/invierte-v2/firmar-depto/route.ts"));
    if (!/if \(b\?\.soloSumar === true\) \{\s*if \(!\(await ordenVigenteDe\(admin, user\.id\)\)\) return NextResponse\.json\(\{ error: "sin-orden" \}, \{ status: 409 \}\);/.test(rutaFirma) || !/if \(!perfil \|\| perfil\.origen !== "asesoria"\) return NextResponse\.json\(\{ error: "sin-perfil" \}, \{ status: 409 \}\);/.test(rutaFirma) || rutaFirma.indexOf("validarFirmaChat(") > rutaFirma.indexOf("firmar(")) F("§10 · la ruta de la firma suma sin orden, firma sin el perfil o sin validar");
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
  } catch (err) {
    F(`el tier reventó: ${(err as Error).stack ?? err}`);
  }
  for (const m of fallas) console.log(`  ✗ ${m}`);
  console.log(fallas.length ? `  FRANCO-BASE: ${fallas.length} fallas duras` : "  ✓ FRANCO-BASE: los 69 guiones, los invariantes, una vez por propuesta, los supuestos, las variantes, la voz, la pantalla del teléfono y las dos puertas");
  return { hard: fallas.length };
}

if (require.main === module) void runFrancoBase().then((r) => process.exit(r.hard ? 1 : 0));
