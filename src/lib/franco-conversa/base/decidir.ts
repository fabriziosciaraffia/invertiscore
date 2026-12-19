// ─────────────────────────────────────────────────────────────────────────────
// EL CÓDIGO LLEVA LA CONVERSACIÓN (base de la conversación, parte 1, 03-dic-2026; FASE 0 §3, aprobada por Fabrizio). `decidir` recibe
// el estado y lo que hizo o dijo la persona, actualiza el estado y elige el paso siguiente. El modelo no decide nada: solo escribirá la
// respuesta a una duda (la parte «duda»). Puro, sin red. Las reglas, en orden:
//   R1 lugar fuera → el «no» primero y una salida en Santiago.
//   R2 filtro sin dato → en qué paso lo va a tener (al avanzar con un depto), y los filtros que sí hay.
//   R3 dijo que no → puerta abierta; en ese peldaño no se vuelve a proponer.
//   R4 duda → la contesta el modelo; «Volvamos a…» SOLO si la duda era sobre la pregunta que Franco estaba haciendo y no pidió ver algo.
//   R5 pidió ver un lugar o un filtro → se muestra.
//   R6 punto muerto (cierre, los segundos quieto, o dos respuestas seguidas de pura información) → el peldaño siguiente, una vez por
//      peldaño; nunca mientras escribe o mueve el mapa. Ya propuesto y sin cuenta: avisarle (una vez). Si no queda nada: nada.
//   R7 el paso del peldaño: renta y pie para el estimado; con el estimado muestra lo que sí alcanza; antes de decir que no alcanza, edad y
//      deudas; afinado y sin nada, la zona más cercana donde sí le alcanza (y todo el mapa como último recurso).
//   R8 (pasada del 03-dic-2026) TODA DECISIÓN TERMINA CON UN PASO: una pregunta u opciones. Si el peldaño no tiene qué proponer (un solo
//      depto que le alcanza, sin 3 que mostrar), el respaldo: abrir el que Franco miraría o quitar el filtro. La respuesta a una duda
//      también: el código agrega, después del texto del modelo, la pregunta abierta. Complementar renta es parte de pedir la renta.
// Lo fija el tier FRANCO-BASE (los seis guiones y los siete casos, en rojo por mutación).
// ─────────────────────────────────────────────────────────────────────────────
import { calzaCon, type Candidato } from "@/lib/asesoria/aporte";
import { loQueHariaFranco, textoLoQueHaria } from "@/lib/asesoria/lo-que-haria";
import { capRate, elegirTres, RINDE_MAX_TRES_POR_DEFECTO, type PorQue } from "@/lib/asesoria/tres";
import { metroCercano } from "@/lib/explorar/lugar";
import { esCodigo, textoCodigo } from "@/lib/explorar/codigo";
import { cuota, piePctDe, type Financiamiento, type TipoRenta } from "@/lib/tope/regla";
import { rangoCoherente, type Comando, type FiltroZona } from "./comandos";
import { clasificar, type Clasificacion, type CriterioTres, type TemaDepto } from "./clasificar";
import { clasificacionDeFicha, PIDE_EN_FRASE } from "./lectura";
import type { Ficha } from "./ficha";
import { OPC_SEGUIR_GUION, tiene, valorDe, type ClaveDato, type EstadoConversacion, type Evento, type Opcion, type Peldano, type PreguntaAbierta, type SumadoFirma, type MotivoHojaCuenta } from "./estado";
import { INVERTIR_CON_FRANCO, NOTA_INVERTIR, VER_ESTE_DEPTO, notaVer } from "./puertas";
import { cifrasDeTextos, miles, pct, textoDe, ufDeTextos, type IdPlantilla, type Parte } from "./plantillas";
import { rindeComunas, type RindeComunas } from "../rinde-comunas";
import { SUPUESTO_TEXTO } from "./supuestos";
import { RANGOS_PERFIL } from "@/lib/asesoria/mi-perfil-pagina";
/** El tope técnico del aporte contra errores de tipeo: el mismo de Mi perfil y del servidor ($5.000.000). */
const APORTE_MAX_CLP = RANGOS_PERFIL.aporte.max;
import { OPC_DOS_COMUNAS, OPC_DOS_DEPTOS, porQueCmp } from "./comparar-mapa-charla";
import { conclusionZonas, OPC_ABRIR_ZONAS, preguntaZonas, respuestaZonas, tablaZonas, ZONAS_COPY, type ZonaCmp } from "./comparar-zonas";
import type { DeptoCmpMapa } from "@/lib/explorar/comparar-mapa";
import { claveSugerencia, esSugerencia, sugerenciasDe, type EstadoSugerencias } from "./sugerencias";
import { calcularTope, pieParaPreaprobado, plazoMascara, type PerfilTope, type Tope } from "./tope";
import { alternativa, buscarLugar, normal, cercanas, comandoMostrar, comandoZonas, distanciaSimple, DORM_TXT, dondeDe, dormitoriosParaAfinar, enLugar, etiquetaZona, medirZona, nDe, nombreDelDepto, nombreDistinto, dondeQueda, RADIO_ESTACION_M, rindeParecido, UMBRAL_POCOS, UMBRAL_TRES, type Lugar, type PerfilZona, type Zona } from "./zona";

/** `nuevos`: los proyectos nuevos con pie en cuotas que muestra el mapa (lat, lng y comuna). Hoy el mapa no los muestra
 *  (PROYECTOS_VISIBLE = false): sin ellos, «sin pie» lo dice sin ofrecer nada que no existe. */
/** `creditos`: los análisis que le quedan a quien tiene cuenta (los manda la pantalla); null o ausente si no se sabe o tiene plan. */
/** `comunasPerfil`: las comunas de su perfil guardado (lo-que-haria.ts › comunasDeFila), que la ruta pone en cada turno con sesión: con
 *  ellas «¿qué harías tú?» recomienda lo mismo que Mi perfil. */
export interface Ctx { universo: readonly Candidato[]; uf: number; tasaPct: number; puntoMuertoS: number; rindeMaxTres?: number; comunasPerfil?: readonly string[]; sinDondePerfil?: boolean; nuevos?: ReadonlyArray<Pick<Candidato, "lat" | "lng" | "comuna">>; creditos?: number | null;
  /** La ficha del lector para la frase de este turno (la pone SOLO el servidor; 05-dic-2026). Sin ella, leen las reglas. */
  ficha?: Ficha | null;
  /** La segunda decisión de la ruta, con el dato que entendió la duda (ronda 12, apurado/pregunton): su respuesta va antes, así que la
   *  pregunta abierta no se trata como «recién hecha» y no se borra. */
  trasDuda?: boolean;
  /** Lo que rinde cada comuna, ya calculado (tanda 5, punto 7). Sin él se calcula sobre `universo` (en la ruta es el universo del día, el
   *  mismo que recibe la duda); el banco pasa cifras de muestra porque su universo tiene dos comunas con mediana. */
  rinde?: Pick<RindeComunas, "porComuna">;
  /** EL IDENTIFICADOR (F-48213, 11-dic-2026): el código de los deptos que la persona tiene a la vista (sus 3), que la ruta lee antes de
   *  decidir (explorar/codigo-servidor.ts). Sin él, o sin el de un depto, Franco lo nombra como siempre. */
  codigos?: Readonly<Record<string, number>> }
export interface Decision {
  partes: Parte[];
  opciones: Opcion[];
  acciones: Comando[];
  /** El campo del monto que queda abierto (renta, pie…), si el paso es escribir un monto. */
  campo: ClaveDato | null;
  /** No hay nada que decir (la persona movió el mapa, abrió una tarjeta, o un punto muerto ya sin propuestas). */
  nada: boolean;
  /** Hace falta el modelo (hay una duda que contestar). */
  modelo: boolean;
  clasificacion: Clasificacion | null;
  /** Las sugerencias de preguntas bajo el último mensaje (sugerencias.ts): hasta tres; la pantalla plegada muestra una. */
  sugerencias: string[];
}

export class B {
  partes: Parte[] = [];
  opciones: Opcion[] = [];
  acciones: Comando[] = [];
  campo: ClaveDato | null = null;
  clasificacion: Clasificacion | null = null;
  /** D (tercera prueba): este turno salió del guion por un pedido (no por un «no» al dato). */
  salioPorPedido = false;
  /** La pregunta que estaba abierta al llegar la frase (tanda 3b, punto 4): aplicar los datos la cierra, y una corrección no la repite. */
  previa: PreguntaAbierta | null = null;
  /** Los datos de un tema que los necesita (el de pasar UF a pesos): `temas` los pone en su parte. */
  datosTema: Record<string, Record<string, unknown>> = {};
  /** Punto 7 (agregado a la cuarta prueba): Franco preguntó lo que le falta (de cuál depto habla); lo que abrió en ese momento. */
  aclara: { pa: PreguntaAbierta | null; opciones: Opcion[]; campo: ClaveDato | null } | null = null;
  aclaraPendiente = false;
  /** Tanda 6, B2: la frase traía contenido propio y descartó la oferta de sí o no; si era una pregunta, la respuesta va sola. */
  descarto = false;
  /** La respuesta va sola (tanda 8, B2): no retoma los botones de antes, y la red del respaldo tampoco le agrega un paso. */
  sola = false;
  di(p: IdPlantilla, d?: Record<string, unknown>) { this.partes.push({ p, d }); if (ACLARA.has(p) && !this.aclara) this.aclaraPendiente = true; }
  tienePaso(): boolean { return this.opciones.length > 0 || this.campo != null || this.partes.some((x) => x.p !== "duda" && PASO.has(x.p)); }
}
/** Las partes que preguntan lo que le falta a Franco para responder: de cuál depto habla. */
const ACLARA = new Set<string>(["tres_cual", "cual_depto"]);
const PASO = new Set<string>(["zonas_conclusion", "zonas_resp", "que_comparar", "con_cual_zona", "cuales_zonas", "los_n", "los_n_otra", "cambiar_dato", "filtros_limpios", "lente_fuera", "lente_dentro", "lente_sin_perfil", "perfil_hoy", "comuna_recomienda", "cual_depto", "retoma_guion", "retoma_pendiente", "acotar", "pocos", "pocos_mapa", "elige_tu", "toca_punto", "recomienda", "tres_ya", "mapa_libre", "retomar_corto", "barrio", "retomar_alternativa", "sin_pie_minimo", "sin_pie_renta", "pedir_pie_otro", "pedir_renta", "pedir_pie", "pedir_edad", "pedir_deudas", "pedir_deudas_monto", "pedir_tipo_renta", "aclarar_monto", "guion", "reencauce", "sin_pie", "sin_pie_nuevos", "sin_pie_nuevos_otra", "nuevos_mostrados", "ofrecer_afinar", "ofrecer_filtros", "donde_mapa", "pedir_estacion", "fuera_otra_ciudad", "fuera_comuna", "no_conozco_lugar", "zona_vacia_alternativa", "zona_vacia", "no_alcanza_alternativa", "no_alcanza", "proponer_2", "proponer_3", "tres", "tres_sin_tope", "proponer_4", "toca_ver", "tres_detalle", "tres_cual", "volver_mapa", "proponer_5", "explica_uno", "explica_tres", "explica_tres_antes", "dos_puertas", "ofrece_invertir", "puerta_datos", "puerta_propuesta", "ofrecer_aviso", "hoja_cuenta", "despedida", "ninguno_tres", "avanzar_usado", "listo_mis_deptos", "consentimiento", "unidades", "confirmar_dato", "preaprobado_pie", "tras_firma", "cerro_cuenta", "ya_dicho", "el_mas_barato", "sin_pie_despues", "guion_corto", "cual_zona", "santiago_cual", "confirmar_rango", "ahorro_meses", "ahorro_anio", "seguir_mirando", "dividendo_tres", "compara_tres", "sin_recomendado", "ofrecer_alcance", "capacidades", "cuenta_lista", "tres_rinde", "no_al_estimado", "tope_falta", "tres_sin_aporte"]);

/** Sobre este número, Franco no propone 3: pide acotar por zona o dormitorios (segunda pasada, regla 1). */
const MAX_SIN_ACOTAR = 200;
/** Las tarjetas que la pantalla muestra a la vez (comandos.ts › «tres»: hasta 3). */
const MAX_TARJETAS = 3;
const SI_NO = (si: string, no: string, idSi = "si"): Opcion[] => [{ id: idSi, texto: si, valor: "si" }, { id: "no", texto: no, valor: "no" }];
const TXT_TIPO: Record<TipoRenta, string> = { contrato: "con contrato", boletas: "con boletas", ambas: "con contrato y boletas" };
const OPC_GUION: Partial<Record<ClaveDato, Opcion[]>> = {
  experiencia: [{ id: "g:experiencia:primera", texto: "Primera vez" }, { id: "g:experiencia:uno", texto: "Ya tengo uno" }, { id: "g:experiencia:varios", texto: "Tengo varios" }],
  tipoRenta: [{ id: "g:tipoRenta:contrato", texto: "Con contrato" }, { id: "g:tipoRenta:boletas", texto: "Con boletas" }, { id: "g:tipoRenta:ambas", texto: "Las dos" }],
  tipoRenta2: [{ id: "g:tipoRenta2:contrato", texto: "Con contrato" }, { id: "g:tipoRenta2:boletas", texto: "Con boletas" }, { id: "g:tipoRenta2:ambas", texto: "Las dos" }],
  compra: [{ id: "g:compra:solo", texto: "Compro solo" }, { id: "g:compra:dos", texto: "Complemento renta" }],
  financiamiento: [{ id: "g:financiamiento:80", texto: "80 %" }, { id: "g:financiamiento:85", texto: "85 %" }, { id: "g:financiamiento:90", texto: "90 %" }, { id: "g:financiamiento:nose", texto: "No sé" }],
  preaprobado: [{ id: "g:preaprobado:tengo", texto: "Sí" }, { id: "g:preaprobado:tramite", texto: "En trámite" }, { id: "g:preaprobado:no", texto: "No" }],
  // El aporte (paso 6, 18-dic-2026): el monto se escribe en el campo; el botón es la respuesta en cero.
  aporte: [{ id: "g:aporte:0", texto: "Nada: que se pague solo" }],
  donde: [{ id: "elegir_mapa", texto: "Elegir en el mapa" }, { id: "pedir_estacion", texto: "Cerca del metro" }, { id: "donde_conviene", texto: "Me da igual" }],
};
/** EL APORTE EN EL CHAT (paso 6 del recorrido, punto 2 de la aprobación de la FASE 0 de Mi perfil, 18-dic-2026): el guion lo pregunta
 *  después del pie. Sin máximo de producto: solo el tope técnico contra errores de tipeo (APORTE_MAX_CLP, el mismo de la página y el
 *  servidor), con «Revisa el monto». */
const ORDEN_GUION: readonly ClaveDato[] = ["experiencia", "tipoRenta", "renta", "compra", "renta2", "tipoRenta2", "edad", "pie", "aporte", "financiamiento", "deudas", "preaprobado", "donde"];
const MONTOS: ReadonlySet<ClaveDato> = new Set<ClaveDato>(["renta", "renta2", "edad", "pie", "aporte", "deudas"]);
const OPC_FILTROS: Opcion[] = [{ id: "filtro:dormitorios", texto: "Dormitorios" }, { id: "filtro:precio", texto: "Precio máximo" }, { id: "filtro:solos", texto: "Que se paguen solos" }];
const OPC_SALIDA: Opcion[] = [{ id: "donde_conviene", texto: "Dónde más conviene" }, { id: "elegir_mapa", texto: "Elegir en el mapa" }];
/** «¿Te muestro dónde te alcanzan?» se contesta con «Dónde me alcanza» (corrección 6: la opción calza con la pregunta). */
/** «Cambiar mi perfil» (tanda 6, A5): cuando el perfil deja fuera todo lo de la zona. */
const OPC_CAMBIAR_PERFIL: Opcion = { id: "cambiar_perfil", texto: "Cambiar mi perfil" };
const OPC_DONDE_ALCANZA: Opcion[] = [{ id: "donde_alcanza", texto: "Dónde me alcanza" }, { id: "elegir_mapa", texto: "Elegir en el mapa" }];
/** Complementar renta en el modo libre (agregado del 03-dic-2026): después de la renta, antes del pie. */
const OPC_COMPRA_LIBRE: Opcion[] = [{ id: "g:compra:solo", texto: "Solo" }, { id: "g:compra:dos", texto: "Complemento renta" }];
const OPC_NO_UBICO: Opcion[] = [{ id: "pedir_estacion", texto: "Cerca del metro" }, { id: "elegir_mapa", texto: "Elegir en el mapa" }];
const NOMBRE_DATO: Partial<Record<ClaveDato, string>> = { renta: "renta", pie: "pie", edad: "edad", deudas: "deuda" };
/** Después de la firma: Mis deptos (la pantalla lleva a /invierte, la dirección única del flujo) o seguir mirando. */
const OPC_TRAS_FIRMA: Opcion[] = [{ id: "mis_deptos", texto: "Ver Mis deptos" }, { id: "seguir", texto: "Seguir mirando" }];
/** La hoja de la cuenta (tras «Sí, avísame»): si la cierra, «Crear mi cuenta» la vuelve a abrir. */
const OPC_CUENTA_AVISO: Opcion[] = [{ id: "cuenta:aviso", texto: "Crear mi cuenta" }, { id: "seguir", texto: "Seguir mirando" }];
/** «Avísame» sin pie (05-dic-2026): responde la pregunta del aviso; el sí abre la hoja de la cuenta. */
const OPC_AVISAME: Opcion = { id: "aviso:si", texto: "Avísame" };
const valorTxt = (k: "pie" | "renta" | "edad" | "deudas", v: number) => (k === "pie" ? `UF ${miles(v)}` : k === "edad" ? `${v} años` : `$${miles(v)}`);

export function perfilTope(e: EstadoConversacion): PerfilTope {
  const fin = valorDe<string>(e, "financiamiento");
  return {
    rentaCLP: valorDe<number>(e, "renta"), pieUF: valorDe<number>(e, "pie"), edad: valorDe<number>(e, "edad"), deudasCLP: valorDe<number>(e, "deudas"),
    tipoRenta: valorDe<TipoRenta>(e, "tipoRenta"), financiamiento: fin && fin !== "nose" ? (Number(fin) as Financiamiento) : undefined,
    renta2CLP: valorDe<string>(e, "compra") === "dos" ? valorDe<number>(e, "renta2") : undefined, tipoRenta2: valorDe<TipoRenta>(e, "tipoRenta2"),
    preaprobadoUF: valorDe<number>(e, "preaprobadoUF"),
    // El plazo que dejó en su perfil desde una simulación del depto (parte 2, 06-dic-2026): el tope se calcula a ese plazo.
    plazoAnios: valorDe<number>(e, "plazo"),
  };
}
const perfilZona = (e: EstadoConversacion): PerfilZona | null => (e.tope ? { topeUF: e.tope.uf, plazo: e.tope.plazo } : null);
const verZona = (e: EstadoConversacion, ctx: Ctx, lugar = e.mirando.lugar, filtro: FiltroZona = e.mirando.filtro): Zona => medirZona(ctx.universo, lugar, perfilZona(e), filtro, ctx.uf);
const hayVista = (e: EstadoConversacion) => e.mirando.lugar != null || Object.keys(e.mirando.filtro).length > 0;
const filtroTxt = (f: FiltroZona) => etiquetaZona(null, f).replace(/ ?en todo el mapa ?/, " ").replace(/\s+/g, " ").trim();
/** El filtro que va en el conteo de la zona: «de 2 dormitorios», que se pagan solos, bajo UF X. */
const filtroDelConteo = (f: FiltroZona) => ({ dorm: f.dormitorios?.length ? etiquetaZona(null, { dormitorios: f.dormitorios }).replace(/ ?en todo el mapa ?/, "").trim() : null, solos: !!f.solos, minUF: f.minUF ?? null, maxUF: f.maxUF ?? null, rindeMin: f.rindeMin ?? null });
const subir = (e: EstadoConversacion, p: Peldano) => { e.peldano = p; if (p > e.peldanoMax) e.peldanoMax = p; };
function abrir(e: EstadoConversacion, b: B, pa: PreguntaAbierta | null, opciones: Opcion[] = [], campo: ClaveDato | null = null) {
  e.preguntaAbierta = pa; b.opciones = opciones; b.campo = campo;
  if (b.aclaraPendiente) { b.aclara = { pa, opciones, campo }; b.aclaraPendiente = false; }
}
/** UNA SOLA RESPUESTA POR TURNO (agregado a la cuarta prueba del recorrido, punto 7; 09-dic-2026): Franco responde, pregunta lo que le
 *  falta o dice que no sabe, nunca dos de esas. Si preguntó de cuál depto habla, no sale además la duda para el modelo («dejé tu pregunta
 *  anotada»), ni la pregunta del guion, ni el respaldo: queda esa pregunta con sus botones. Lo fija FRANCO-BASE §31.
 *  Estricta: tampoco sale una respuesta a otra cosa de la misma frase («¿cuánto se arrienda y qué comisión cobras?» con sus 3 a la vista
 *  contestaba la comisión y preguntaba de cuál); lo que quedó sin contestar, la persona lo vuelve a preguntar tras elegir el depto. */
const TRAS_ACLARA_FUERA = (p: string) => p === "duda" || p.startsWith("tema_") || p === "guion" || p === "guion_corto" || p === "retoma_guion" || p.startsWith("pedir_") || p === "donde_mapa" || p === "capacidades" || p === "retomar_corto" || p === "intro_dos_datos" || p === "ofrecer_alcance";
export function soloLaAclaracion<T extends { p: string }>(partes: readonly T[]): T[] | null {
  const i = partes.findIndex((x) => ACLARA.has(x.p));
  if (i < 0) return null;
  return partes.filter((x, k) => k <= i && (k === i || !TRAS_ACLARA_FUERA(x.p)));
}
export function unaSolaRespuesta(e: EstadoConversacion, e0: EstadoConversacion, b: Pick<B, "partes" | "opciones" | "campo" | "aclara">): void {
  if (!b.aclara) return;
  const solo = soloLaAclaracion(b.partes);
  if (!solo) return;
  // El retome que se saca no cuenta como hecho: la pregunta del guion vuelve cuando la persona responda.
  if (b.partes.some((x) => x.p === "retoma_guion")) { e.guionRetomado = e0.guionRetomado; e.modo = "libre"; }
  b.partes = solo;
  e.preguntaAbierta = b.aclara.pa; b.opciones = b.aclara.opciones; b.campo = b.aclara.campo;
}
/** Las partes que preguntan o retoman el guion. */
const PARTE_GUION = new Set<string>(["guion", "guion_corto", "retoma_guion", "retomar_corto", "intro_dos_datos", "intro_afinar", "pedir_renta", "pedir_pie", "pedir_edad", "pedir_deudas", "pedir_pie_otro", "pedir_deudas_monto", "pedir_tipo_renta", "aclarar_monto", "reencauce"]);
/** Las que no contestan nada: el acuse de un dato, su confirmación y lo que puede hacer Franco. */
const NO_CONTESTA = (p: string) => PARTE_GUION.has(p) || p.startsWith("acuse_") || p.startsWith("confirmar_") || p === "capacidades";
/** LA RESPUESTA VA SOLA (vara estricta, decisión de Fabrizio del 09-dic-2026). A mitad del guion, si el turno contestó otra cosa (un pedido
 *  del mapa, una duda, un tema) y la persona no dio el dato que se le pedía, la pregunta del guion no vuelve en el mismo turno: salen sus
 *  partes y sus botones, y queda uno solo, «Seguir con las preguntas». La pregunta sigue abierta: si la persona escribe el dato, se toma.
 *  Si la respuesta dejó su propia pregunta con sus botones (otra zona, de cuál depto), esa manda. Lo fija el banco de preguntas. */
export function respuestaSola(e: EstadoConversacion, e0: EstadoConversacion, b: Pick<B, "partes" | "opciones" | "campo">): void {
  const pa0 = e0.preguntaAbierta;
  if (pa0?.tipo !== "dato") return;
  // Si la persona dio o corrigió un dato (también uno que ya tenía: el pie de 0 a UF 300), el guion avanza: no es otra respuesta.
  const valores = (x: EstadoConversacion) => JSON.stringify(Object.entries(x.perfil).map(([k, v]) => [k, v?.valor]).sort());
  if (tiene(e, pa0.clave) !== tiene(e0, pa0.clave) || e.perfil[pa0.clave]?.valor !== e0.perfil[pa0.clave]?.valor) return;
  // Un dato fuera de turno («tengo 80 palos para el pie» cuando se preguntaba el sueldo) junto a una duda o un tema (tanda 5, el «experto»):
  // la respuesta va sola igual, con el acuse del dato. Sin duda ni tema, la pregunta pendiente se repite (06-dic-2026).
  if (valores(e) !== valores(e0) && !b.partes.some((x) => x.p === "duda" || x.p.startsWith("tema_"))) return;
  if (!b.partes.some((x) => !NO_CONTESTA(x.p))) return;
  const delGuion = b.opciones.length > 0 && b.opciones.every((o) => /^[gt]:/.test(o.id) || o.id === "pie:otro" || o.id.startsWith("pie:UF:"));
  const conGuion = b.partes.some((x) => PARTE_GUION.has(x.p));
  if (!conGuion && !delGuion && !b.campo) return;
  b.partes = b.partes.filter((x) => !PARTE_GUION.has(x.p));
  const pa = e.preguntaAbierta;
  if (b.opciones.length && !delGuion && pa?.tipo !== "dato") return;
  e.preguntaAbierta = pa?.tipo === "dato" ? pa : pa0;
  b.opciones = [OPC_SEGUIR_GUION];
  b.campo = null;
}

function setDato(e: EstadoConversacion, k: ClaveDato, valor: string | number, fuente: "dicho" | "opcion" | "accion") {
  e.perfil[k] = { valor, fuente, turno: e.turno };
  if (k === "renta" || k === "pie" || k === "edad" || k === "deudas") e.ultimoDato = k;
}

// ── El tope y su tarjeta ─────────────────────────────────────────────────────
/** Recalcula el tope; si cambió, dice la tarjeta. Devuelve si cambió. */
function tarjetaSiCambia(e: EstadoConversacion, b: B, ctx: Ctx): boolean {
  const antes = e.tope;
  e.tope = calcularTope(perfilTope(e), ctx);
  const t = e.tope;
  if (!t || (antes && antes.uf === t.uf && antes.tipo === t.tipo)) return false;
  // En el guion la tarjeta va al final de la cola, antes de «¿Dónde buscamos?» (pasoGuion), como hoy.
  if (e.modo === "guion") return true;
  const supuestos = t.supuestos.map((s) => SUPUESTO_TEXTO[s]);
  if (t.tipo === "estimado") b.di("tarjeta_estimado", datosTarjeta(t));
  else b.di("tarjeta_afinado", datosTarjeta(t));
  b.acciones.push({ tipo: "tarjeta_tope", tope: t.tipo, uf: t.uf, supuestos });
  if (t.tipo === "afinado" && e.peldano === 1) subir(e, 1);
  return true;
}

/** Lo que dice la tarjeta del tope: el tope, lo que prestaría el banco (Familia 2: las dos cifras) y lo que supuso. */
const datosTarjeta = (t: Tope) => ({ uf: t.uf, credito: t.creditoUF ?? null, pre: !!t.pre, supuestos: t.supuestos.map((s) => SUPUESTO_TEXTO[s]) });

// ── Mostrar ──────────────────────────────────────────────────────────────────
/** Muestra la vista actual. Devuelve false si no había nada que mostrar (y ya dijo qué hacer). */
function mostrar(e: EstadoConversacion, b: B, ctx: Ctx, o: { pregunta?: Clasificacion["preguntaZona"]; filtrado?: boolean; alternativa?: boolean } = {}): boolean {
  const z = verZona(e, ctx);
  if (z.convienen === 0) {
    // El mapa va a la zona que pidió aunque esté vacía (segunda pasada, ajuste 8): encuadra la zona, no la ciudad ni la vista de antes.
    if (z.lugar) b.acciones.push(comandoMostrar(z, { todos: !!e.mirando.sinLente }));
    // LA MISMA ZONA, LA MISMA ALTERNATIVA (tanda 6, B1): la más cercana con alguno, sin saltar las ya ofrecidas.
    const v = alternativa(ctx.universo, { ...z, leAlcanzan: null }, null, ctx.uf, []);
    const donde = `${dondeDe(e.mirando.lugar)}${Object.keys(e.mirando.filtro).length ? ` ${filtroTxt(e.mirando.filtro)}` : ""}`;
    if (v?.lugar) {
      e.alternativasPropuestas.push(v.lugar.nombre);
      b.di("zona_vacia_alternativa", { donde, vecina: dondeDe(v.lugar), n: v.convienen, distancia: e.mirando.lugar ? distanciaSimple(e.mirando.lugar, v.lugar) : "" });
      abrir(e, b, { tipo: "alternativa", lugar: v.lugar.nombre }, [{ id: `lugar:${v.lugar.nombre}`, texto: `Ver ${v.lugar.nombre}`, valor: "si" }, { id: "elegir_mapa", texto: "Elegir en el mapa" }]);
    } else { b.di("zona_vacia", { donde }); abrir(e, b, null, OPC_SALIDA); }
    return false;
  }
  subir(e, Math.max(2, e.peldano) as Peldano);
  b.acciones.push(comandoMostrar(z, { todos: !!e.mirando.sinLente }));
  const donde = dondeDe(z.lugar) + (z.filtro.cercaMetro && z.lugar?.tipo !== "estacion" ? " cerca del metro" : "");
  // «Te muestro los 0.» (tanda 7, al probar el punto 6): la estación ofrecida sin un perfil puede no tener ninguno que le alcance; ahí no
  // se dice «te muestro», y la línea que sigue (no le alcanza ninguno, con la más cercana donde sí) lo explica.
  if (o.alternativa && nDe(z) > 0) b.di("mostrar_alcanzan_alt", { n: nDe(z) });
  // EL NÚMERO DEL MENSAJE ES EL DEL MAPA (05-dic-2026, encargo de Fabrizio: «cerca de Tobalaba convienen 4» con 3 en el mapa, y «convienen
  // 12» con 0). Con tope, el mapa muestra los que le alcanzan (`comandoMostrar` › `ids`); al preguntar por la zona, Franco decía todos los
  // que convienen ahí, sin tope. Ahora dice los mismos que el mapa, también cuando no le alcanza ninguno (el mapa muestra 0 y la persona
  // preguntaba «¿no hay nada?»). Si el paso de después ya dice el conteo, aquí va solo el precio típico (`unConteo`).
  else if (o.pregunta && z.leAlcanzan != null) b.di("mostrar_zona_precio", { alcanzan: true, donde: etiquetaZona(z.lugar, z.filtro), lugar: donde, n: z.leAlcanzan, precio: tipicoDe(z).precio, rinde: tipicoDe(z).rinde, rindeConv: tipicoDe(z).rinde == null ? z.rindePct : null, pocosRinde: o.pregunta === "rinde" && tipicoDe(z).rinde == null && z.rindePct == null && z.convienen > 0 });
  else if (o.pregunta) b.di("mostrar_zona_precio", { donde, n: z.convienen, precio: z.precioMedianoUF, rinde: z.rindePct, pocosRinde: o.pregunta === "rinde" && z.rindePct == null && z.convienen > 0, ...filtroDelConteo(z.filtro) });
  else if (e.mirando.sinLente && z.leAlcanzan != null) b.di("lente_fuera", { donde: etiquetaZona(z.lugar, z.filtro), n: z.convienen, alcanzan: z.leAlcanzan });
  else if (z.leAlcanzan != null && z.leAlcanzan > 0) b.di("mostrar_alcanzan", { donde: etiquetaZona(z.lugar, z.filtro), n: z.leAlcanzan, convienen: z.convienen });
  else if (z.leAlcanzan != null) { /* le alcanzan 0: lo dice el paso (R7) */ }
  else if (o.filtrado) b.di("mostrar_filtrado", { n: z.convienen, etiqueta: filtroTxt(z.filtro) });
  else b.di("mostrar_zona", { donde, n: z.convienen, ...filtroDelConteo(z.filtro) });
  return true;
}

/** LO QUE PONDRÍA AL MES (paso 6, 19-dic-2026, decisión de Fabrizio): los 3 que elige Franco no exigen poner más que el aporte que dijo,
 *  con la misma regla que Mi perfil (aporte.ts › calzaCon). Sin aporte dicho, sin límite, como antes. */
function aporteDicho(e: EstadoConversacion): number | null {
  const v = valorDe<number>(e, "aporte");
  return typeof v === "number" && v >= 0 ? v : null;
}
/** LOS 3 DEL CHAT = LOS DE MI PERFIL (paso 6, 19-dic-2026): la misma elección (`elegirTres`) sobre el MISMO universo —el del día, para que
 *  el arriendo de fiar se mida igual (p90 por comuna y tipología)—, limitada a lo que muestra el mapa, y con el aporte dicho. Antes se
 *  elegía sobre lo que mostraba el mapa, y el p90 de ese recorte podía dejar fuera (o dentro) a un depto que Mi perfil trataba distinto. */
function elegidosDe(e: EstadoConversacion, ctx: Ctx) {
  const vista = new Set(verZona(e, ctx).mostrados.map((c) => c.id));
  const plazo = e.tope?.plazo ?? 30;
  return elegirTres(ctx.universo, { plazo, aporte: aporteDicho(e) ?? Number.MAX_SAFE_INTEGER, topeUF: Number.POSITIVE_INFINITY, comunas: [], enLugar: (c) => vista.has(c.id), uf: ctx.uf, rindeMaxTres: ctx.rindeMaxTres });
}
/** LAS COMUNAS DE «LO QUE HARÍA FRANCO» (lámina 23): las que va a tener su perfil al guardar este turno (perfil-guardado.ts ›
 *  perfilDeConversacion y el guardado): la comuna que mira; ninguna si mira una estación o dijo «todas» o «el mapa»; si no, las de su
 *  perfil guardado. Así el chat y Mi perfil recomiendan con las mismas comunas. */
export function comunasParaHaria(e: EstadoConversacion, ctx: Ctx): string[] {
  const l = e.mirando.lugar;
  if (l?.tipo === "comuna") return [l.nombre];
  if (l?.tipo === "estacion") return [];
  const d = valorDe<string>(e, "donde");
  if (d === "todas" || d === "mapa") return [];
  return [...(ctx.comunasPerfil ?? [])];
}
/** No dijo dónde: ni comuna ni estación en la conversación y, si no lo dijo aquí, tampoco en su perfil guardado (sin comunas ni metro). */
export function sinDondeParaHaria(e: EstadoConversacion, ctx: Ctx): boolean {
  const l = e.mirando.lugar;
  if (l) return false;
  const d = valorDe<string>(e, "donde");
  if (d === "todas" || d === "mapa") return true;
  return ctx.sinDondePerfil ?? true;
}
/** «¿Qué harías tú?»: la misma función y los mismos datos que Mi perfil (lo-que-haria.ts). Sin nada sólido, lo dice y no inventa. */
function decirHaria(e: EstadoConversacion, b: B, ctx: Ctx): void {
  const t = e.tope!;
  const entrada = { universo: ctx.universo, topeUF: t.uf, plazo: t.plazo, comunas: comunasParaHaria(e, ctx), aporte: aporteDicho(e), uf: ctx.uf, sinDonde: sinDondeParaHaria(e, ctx) };
  const h = loQueHariaFranco(entrada);
  abrir(e, b, null);
  const x = h ? textoLoQueHaria(h) : null;
  if (x) b.di("haria", { frase: x.frase, razones: x.razones.map((r) => `${r.t} ${r.c}`) });
  else b.di("haria_nada", {});
  // Sin comunas elegidas, Franco pregunta dónde (revisión de Claude, punto 2), con los botones de siempre.
  if (x?.accion?.k === "donde") { b.di("guion", { clave: "donde" }); abrir(e, b, { tipo: "dato", clave: "donde" }, OPC_GUION.donde ?? [], null); return; }
  pasoLibre(e, b, ctx, false);
}
/** Hay deptos en la vista que le alcanzan, pero ninguno calza con su aporte: Franco lo dice (no «Cuando quieras seguimos»). */
function sinNingunoPorAporte(e: EstadoConversacion, b: B, ctx: Ctx): boolean {
  const aporte = aporteDicho(e);
  if (aporte == null) return false;
  const z = verZona(e, ctx);
  if (!z.mostrados.length || z.mostrados.some((c) => calzaCon(c, e.tope?.plazo ?? 30, aporte))) return false;
  b.di("tres_sin_aporte", { clp: aporte });
  abrir(e, b, null, OPC_SALIDA);
  return true;
}
function mostrarTres(e: EstadoConversacion, b: B, ctx: Ctx) {
  // Con 5 o menos se muestran todos (segunda pasada, regla 1), no 3 de ellos.
  if (e.tope && nDe(verZona(e, ctx)) < UMBRAL_TRES && mostrarPocos(e, b, ctx, verZona(e, ctx))) return;
  const elegidos = elegidosDe(e, ctx);
  const tres = elegidos.map((x) => x.c);
  if (!tres.length) { if (!sinNingunoPorAporte(e, b, ctx)) sinNinguno(e, b, ctx); return; }
  e.mirando.tres = tres.map((c) => c.id);
  e.mirando.porQue = Object.fromEntries(elegidos.map((x) => [x.c.id, x.porQue]));
  subir(e, 3);
  e.propuestas[3] = "si";
  b.acciones.push({ tipo: "tres", ids: e.mirando.tres });
  const zt = verZona(e, ctx);
  b.di(e.tope ? "tres" : "tres_sin_tope", { razones: razonesDeTres(e, ctx), total: nDe(zt) > tres.length ? nDe(zt) : null });
  abrir(e, b, null);
}
/** LOS 3 QUE MÁS RINDEN (06-dic-2026, decisión de Fabrizio, ronda 13 experto): pedidos así, los 3 de mayor rinde bruto de lo que muestra
 *  el mapa (toda la ciudad si no hay zona; con tope, los que le alcanzan), bajo el tope de rinde de config (`asesoria_tres_rinde_max_pct`:
 *  más arriba suele ser un arriendo dudoso). Sin tope, Franco dice que todavía no sabe cuáles le alcanzan. Lo fija el tier FRANCO-BASE §28. */
function mostrarTresRinde(e: EstadoConversacion, b: B, ctx: Ctx) {
  const z = verZona(e, ctx);
  const tope = ctx.rindeMaxTres ?? RINDE_MAX_TRES_POR_DEFECTO;
  const rinde = (x: Candidato) => capRate(x, ctx.uf) ?? -1;
  // Con el aporte dicho, ninguno que exija poner más al mes (19-dic-2026: la misma regla que los 3).
  const aporte = aporteDicho(e), plazo = e.tope?.plazo ?? 30;
  const tres = z.mostrados.filter((x) => rinde(x) >= 0 && rinde(x) <= tope && !rechazado(e, x.id) && (aporte == null || calzaCon(x, plazo, aporte))).sort((a, c) => rinde(c) - rinde(a)).slice(0, 3);
  if (!tres.length) { if (!sinNingunoPorAporte(e, b, ctx)) sinNinguno(e, b, ctx); return; }
  e.mirando.tres = tres.map((c) => c.id);
  e.mirando.porQue = Object.fromEntries(tres.map((c) => [c.id, "rinde" as const]));
  subir(e, 3);
  e.propuestas[3] = "si";
  b.acciones.push({ tipo: "tres", ids: e.mirando.tres });
  b.di("tres_rinde", { donde: z.lugar ? dondeDe(z.lugar) : "en toda la ciudad", pcts: e.cuenta ? tres.map((c) => Math.round(rinde(c) * 1000) / 10) : null, sinTope: sinTopeUtil(e), tope: Math.round(tope * 1000) / 10 });
  abrir(e, b, null);
}
/** «el 1 es el que más rinde por arriendo de los 3, el 2 …»: la razón de cada uno de sus 3, con su número. */
function razonesDeTres(e: EstadoConversacion, ctx: Ctx): string[] {
  const cs = susTres(e, ctx);
  return cs.length > 1 ? cs.map((c, i) => `el ${i + 1} ${razonTres(e, ctx, cs, c) ?? `cuesta UF ${miles(c.precioUF)}`}`) : [];
}

// ── Proponer el peldaño siguiente (una vez por peldaño) ──────────────────────
function proponer(e: EstadoConversacion, b: B, ctx: Ctx, p: Peldano): boolean {
  // Una vez por peldaño: la que sigue abierta se puede repetir (el paso sigue siendo ese); la que tuvo respuesta, no.
  if (e.propuestas[p] != null && e.propuestas[p] !== "abierta") return false;
  if (p === 2) {
    if (!e.tope) return false;
    const z = verZona(e, ctx);
    if (!z.leAlcanzan) return false;
    b.di("proponer_2", { n: z.leAlcanzan, donde: dondeDe(z.lugar) });
    abrir(e, b, { tipo: "propuesta", peldano: 2 }, SI_NO("Muéstramelos", "Ahora no"));
  } else if (p === 3) {
    // Los 3 se ofrecen solo con tope (06-dic-2026, decisión de Fabrizio); sin tope, si los pide, se muestran igual (tres_sin_tope).
    if (!e.tope) return false;
    // «Los 3» se ofrecen desde 6 (punto 4 del 04-dic-2026): con 5 o menos ya están todos en el mapa y Franco propone el que miraría
    // primero (el respaldo, con su razón). Y la propuesta lleva su razón desde el principio (punto 1): de cuántos salen y qué es cada uno.
    const z = verZona(e, ctx);
    if (nDe(z) < UMBRAL_TRES) return false;
    const el = elegidosDe(e, ctx);
    // Le alcanzan, pero ninguno calza con lo que pondría al mes (19-dic-2026): lo dice en vez de pasar callado a «toca un punto».
    if (!el.length && sinNingunoPorAporte(e, b, ctx)) return true;
    if (el.length < UMBRAL_POCOS) return false;
    // Una sola pregunta (segunda pasada, regla 1): el conteo y «¿Te muestro los 3 que miraría primero?». Las razones de los 3 van al
    // mostrarlos y cuando pregunta por qué esos (explica_tres_antes).
    const dicho = b.partes.some((x) => x.p === "mostrar_alcanzan" || x.p === "mostrar_alcanzan_alt" || x.p === "mostrar_zona" || x.p === "mostrar_zona_precio" || x.p === "mostrar_filtrado" || x.p === "proponer_2");
    b.di("proponer_3", { n: nDe(z), alcanzan: z.leAlcanzan != null, dicho, donde: e.mirando.lugar ? dondeDe(e.mirando.lugar) : "" });
    abrir(e, b, { tipo: "propuesta", peldano: 3 }, [{ id: "si", texto: "Muéstrame los 3", valor: "si" }, { id: "tres:mapa", texto: "Verlos todos en el mapa" }]);
  } else if (p === 4) {
    // LA RECOMENDACIÓN DEL PUNTO MUERTO (segunda pasada, regla 2): una vez en la conversación, entre sus 3, con el criterio de los 3 y sin
    // sus puertas (no lo pidió): el «sí» cuenta de ese depto, y ahí, porque lo eligió, van las puertas.
    if (e.recomendo) return false;
    const r = recomendado(e, ctx);
    if (!r || r.n == null) return false;
    e.recomendo = true;
    b.di("proponer_4", { ref: refTres(susTres(e, ctx), r.c.id, e.mirando.lugar), razon: r.razon });
    abrir(e, b, { tipo: "propuesta", peldano: 4, id: r.c.id, recomienda: true }, [{ id: `tres:hablar:${r.n}`, texto: "Cuéntame de ese", valor: "si" }, { id: "no", texto: "Seguir mirando", valor: "no" }]);
  } else if (p === 5) {
    const id = e.mirando.deptoAbierto;
    if (!id) return false;
    b.di("proponer_5", { ref: refAbierto(e, ctx, id) });
    abrir(e, b, { tipo: "propuesta", peldano: 5, id }, opcionesInvertir(id));
  } else return false;
  e.propuestas[p] = "abierta";
  return true;
}
/** Sus 3, en el orden de sus números (los que siguen en el universo). */
const susTres = (e: EstadoConversacion, ctx: Ctx): Candidato[] => e.mirando.tres.map((id) => ctx.universo.find((c) => c.id === id)).filter((c): c is Candidato => !!c);
/** CÓMO SE NOMBRA UNO DE SUS 3 (segunda pasada de Fabrizio, 05-dic-2026, regla 4; antes, «el de Manquehue» si el metro no se repetía): por
 *  su número, que es lo que la persona ve en la tarjeta. Con una sola tarjeta, por lo que lo distingue (`nombreDistinto`). */
/** Un depto con su código, como lo dice Franco: «el de La Moneda (F-48213)» (el metro a menos de 1 km, o la comuna). null sin código. */
export function nombreConCodigo(c: Pick<Candidato, "id" | "lat" | "lng" | "comuna">, ctx: Pick<Ctx, "codigos">): string | null {
  const n = ctx.codigos?.[c.id];
  if (!esCodigo(n)) return null;
  return `el de ${metroCercano(c.lat, c.lng)?.nombre ?? c.comuna} (${textoCodigo(n)})`;
}
export function refTres(cs: readonly Candidato[], id: string, lugar: Lugar | null = null): string {
  const i = cs.findIndex((c) => c.id === id);
  if (i < 0) return "ese depto";
  return cs.length > 1 ? `el ${i + 1}` : nombreDistinto(cs[i], lugar);
}
/** El depto abierto, dicho como lo ve la persona: por su número si es uno de sus 3 (refTres), por lo que lo distingue si no. */
function refAbierto(e: EstadoConversacion, ctx: Ctx, id: string): string {
  if (e.mirando.tres.includes(id)) return refTres(susTres(e, ctx), id, e.mirando.lugar);
  const c = ctx.universo.find((x) => x.id === id);
  return c ? nombreDistinto(c, e.mirando.lugar) : "ese depto";
}
/** LAS RAZONES DE UN DEPTO FRENTE A OTROS (segunda prueba de Fabrizio, 04-dic-2026, punto 1): salen de los datos, no del modelo, y
 *  llevan la cifra que la persona ve en la tarjeta: el precio siempre; lo que le deja o le pide al mes, solo con cuenta (sin cuenta va
 *  borroso). Lo fija el tier FRANCO-BASE (§2 P16). */
export function razonesEntre(e: EstadoConversacion, ctx: Ctx, cs: readonly Candidato[], c: Candidato): string[] {
  const plazo = e.tope?.plazo ?? 30;
  const varios = cs.length > 1;
  const minP = Math.min(...cs.map((x) => x.precioUF));
  const maxF = Math.max(...cs.map((x) => x.flujo[plazo] ?? -Infinity));
  const f = c.flujo[plazo];
  const r: string[] = [];
  // El criterio de los 3 va primero (segunda pasada, regla 3): lo que rinde por arriendo, bajo el tope de rinde de la selección.
  const cap = capRate(c, ctx.uf);
  const bajoTope = (x: Candidato) => (capRate(x, ctx.uf) ?? 0) <= (ctx.rindeMaxTres ?? RINDE_MAX_TRES_POR_DEFECTO);
  const maxRBajo = Math.max(...cs.filter(bajoTope).map((x) => capRate(x, ctx.uf) ?? 0));
  if (varios && bajoTope(c) && (cap ?? -1) === maxRBajo) r.push(`es el que más rinde por arriendo${e.cuenta && cap != null ? ` (${pct(Math.round(cap * 1000) / 10)} al año, antes de gastos)` : ""}`);
  if (f != null && f >= 0) r.push(`se paga solo${e.cuenta ? ` (te deja $${miles(f)} al mes)` : ""}`);
  else if (varios && f != null && f === maxF) r.push(`es con el que menos pones al mes${e.cuenta ? ` ($${miles(-f)})` : ""}`);
  if (varios && c.precioUF === minP && r.length < 2) r.push(`es el más barato (UF ${miles(c.precioUF)})`);
  return r.slice(0, 2);
}
/** EL DEPTO QUE FRANCO RECOMIENDA (05-dic-2026, segunda pasada de Fabrizio, regla 3): el mismo criterio y los mismos límites que los 3 —el
 *  que más rinde por arriendo bajo el tope de rinde (config `asesoria_tres_rinde_max_pct`), el 1 de `elegirTres`—, nunca «el más barato» a
 *  secas, y la razón dicha con ese criterio. Con sus 3 a la vista, uno de ellos (`n`: su número); si no, el 1 de la vista (`n` null). Lo que
 *  ya rechazó o firmó no sale. Lo fija el tier FRANCO-BASE (§19). */
function recomendado(e: EstadoConversacion, ctx: Ctx): { c: Candidato; razon: string; n: number | null } | null {
  const fuera = (x: Candidato) => rechazado(e, x.id) || (e.mirando.firmados ?? []).includes(x.id);
  const tope = ctx.rindeMaxTres ?? RINDE_MAX_TRES_POR_DEFECTO;
  const rinde = (x: Candidato) => capRate(x, ctx.uf) ?? -1;
  const cs = susTres(e, ctx);
  const libres = cs.filter((x) => !fuera(x));
  if (libres.length) {
    const bajo = libres.filter((x) => rinde(x) <= tope);
    const c = libres.find((x) => e.mirando.porQue?.[x.id] === "rinde") ?? [...(bajo.length ? bajo : libres)].sort((a, b) => rinde(b) - rinde(a))[0];
    return { c, razon: razonDeRinde(e, ctx, cs.length === 3 ? "los 3" : cs.length > 1 ? `estos ${cs.length}` : "", c), n: cs.length > 1 ? cs.findIndex((x) => x.id === c.id) + 1 : null };
  }
  const el = elegidosDe(e, ctx).filter((x) => !fuera(x.c));
  if (!el.length) return null;
  const z = verZona(e, ctx);
  return { c: el[0].c, razon: razonDeRinde(e, ctx, `los ${miles(nDe(z))} que ${z.leAlcanzan != null ? "te alcanzan" : "convienen"}`, el[0].c), n: null };
}
/** «es el que más rinde por arriendo de los 3 (6,3 % al año, antes de gastos)»: la cifra solo con cuenta (sin cuenta va borrosa). */
function razonDeRinde(e: EstadoConversacion, ctx: Ctx, deCuantos: string, c: Candidato): string {
  const cap = capRate(c, ctx.uf);
  return `es el que más rinde por arriendo${deCuantos ? ` de ${deCuantos}` : ""}${e.cuenta && cap != null ? ` (${pct(Math.round(cap * 1000) / 10)} al año, antes de gastos)` : ""}`;
}
/** «¿Cuál me recomiendas?» (segunda pasada, regla 2: lo pidió): el recomendado, con su razón y las dos puertas. Entre sus 3, con lo que
 *  dice su tarjeta; si no, queda como su tarjeta. */
function recomendar(e: EstadoConversacion, b: B, ctx: Ctx): void {
  const r = recomendado(e, ctx);
  // Sin recomendado y con deptos a la vista (06-dic-2026, encargo de Fabrizio, punto 1: el chip respondía «Claro, sigo cuando me digas»):
  // ninguno tiene un arriendo de fiar bajo el tope de rinde de los 3, así que Franco no elige uno y dice por qué, con el paso siguiente.
  if (!r) {
    const n = verZona(e, ctx).mostrados.filter((x) => !rechazado(e, x.id)).length;
    if (n > 0) { b.di("sin_recomendado", { n }); abrir(e, b, null); return; }
    sinNinguno(e, b, ctx); return;
  }
  if (r.n != null) { hablarDeTres(e, b, ctx, { criterio: "recomienda" }); return; }
  const c = r.c;
  e.mirando.tres = [c.id]; e.mirando.porQue = {};
  b.acciones.push({ tipo: "tres", ids: [c.id] }, { tipo: "activo", id: c.id });
  b.di("recomienda", { ref: nombreDistinto(c, e.mirando.lugar), razon: r.razon, precio: c.precioUF });
  b.di("dos_puertas");
  subir(e, 4);
  e.propuestas[4] = "abierta";
  abrir(e, b, { tipo: "propuesta", peldano: 4, id: c.id }, puertas(e, ctx, c.id));
}
/** AL MOSTRAR UNA ZONA O UN FILTRO, UNA SOLA PREGUNTA (05-dic-2026, segunda pasada de Fabrizio, regla 1): con más de 200, acotar por zona
 *  o dormitorios (no recomienda); de 6 a 200, «¿Te muestro los 3 que miraría primero?»; con 5 o menos, todos. Ninguna recomienda un depto
 *  ni abre sus puertas. Lo fija el tier FRANCO-BASE (§19). */
function pasoTrasMostrar(e: EstadoConversacion, b: B, ctx: Ctx, z: Zona): boolean {
  const n = nDe(z);
  if (n <= 0) return false;
  const conDorm = !!z.filtro.dormitorios?.length;
  if (n > MAX_SIN_ACOTAR && !(z.lugar && conDorm)) {
    const ds = dormitoriosParaAfinar(z);
    const opsDorm = conDorm ? [] : (ds.length ? ds : [1, 2, 3]).map((d) => ({ id: `dorm:${d}`, texto: cap1(DORM_TXT(d, 1)) }));
    b.di("acotar", { zona: !z.lugar, dorm: !conDorm });
    abrir(e, b, { tipo: "afinar" }, [...opsDorm, ...(z.lugar ? [] : [{ id: "pedir_estacion", texto: "Cerca del metro" }, { id: "elegir_mapa", texto: "Elegir en el mapa" }])]);
    return true;
  }
  if (n >= UMBRAL_TRES) return proponer(e, b, ctx, 3);
  return mostrarPocos(e, b, ctx, z);
}
/** CON 5 O MENOS, TODOS (segunda pasada, regla 1): hasta 3, como sus tarjetas (lo que la pantalla muestra a la vez); 4 o 5 ya están en el
 *  mapa, y Franco lo dice. Sin recomendar ninguno. Una vez por vista: los mismos ya mostrados no se vuelven a mostrar. */
function mostrarPocos(e: EstadoConversacion, b: B, ctx: Ctx, z: Zona): boolean {
  const fuera = (x: Candidato) => rechazado(e, x.id) || (e.mirando.firmados ?? []).includes(x.id);
  const cs = z.mostrados.filter((x) => !fuera(x));
  if (!cs.length || cs.length >= UMBRAL_TRES) return false;
  const dicho = b.partes.some((x) => x.p.startsWith("mostrar") || x.p === "proponer_2");
  if (cs.length > MAX_TARJETAS) {
    if (e.respaldo === claveVista(e)) return false;
    e.respaldo = claveVista(e);
    b.di("pocos_mapa", { n: cs.length, dicho, donde: etiquetaZona(z.lugar, z.filtro) });
    abrir(e, b, null, [...(Object.keys(z.filtro).length ? [{ id: "filtro:quitar", texto: "Quitar el filtro" }] : [])]);
    return true;
  }
  const el = elegidosDe(e, ctx);
  const orden = [...el.map((x) => x.c).filter((c) => cs.some((y) => y.id === c.id)), ...cs.filter((c) => !el.some((x) => x.c.id === c.id))];
  const ids = orden.map((c) => c.id);
  if (ids.length === e.mirando.tres.length && ids.every((id) => e.mirando.tres.includes(id))) return false;
  e.mirando.tres = ids;
  e.mirando.porQue = Object.fromEntries(el.filter((x) => ids.includes(x.c.id)).map((x) => [x.c.id, x.porQue]));
  subir(e, 3);
  e.propuestas[3] = "si";
  b.acciones.push({ tipo: "tres", ids });
  // «Te muestro los 2. Te muestro los dos: toca uno…» (tanda 7, punto 6): al aceptar la oferta, la línea de pocos ya dice que los muestra.
  b.partes = b.partes.filter((x) => x.p !== "mostrar_alcanzan_alt");
  b.di("pocos", { n: ids.length, dicho, donde: etiquetaZona(z.lugar, z.filtro) });
  const quitar: Opcion[] = Object.keys(z.filtro).length ? [{ id: "filtro:quitar", texto: "Quitar el filtro" }] : [];
  abrir(e, b, null, [...(ids.length === 1 ? [{ id: "tres:hablar:1", texto: "Cuéntame de ese" }] : []), ...quitar]);
  return true;
}
/** La razón corta con que Franco ofrece «los 3» antes de mostrarlos: «el que más rinde», «el que menos te pide al mes», «uno en Macul». */
function razonCorta(pq: PorQue, c: Candidato, cs: readonly Candidato[], plazo: NonNullable<EstadoConversacion["tope"]>["plazo"] | 30 = 30): string {
  if (pq === "rinde") return "el que más rinde por arriendo";
  // «Pide» solo con el flujo negativo (tanda 2 del banco, punto 4): si deja plata, «el que más te deja al mes».
  if (pq === "pide_menos") return (c.flujo[plazo] ?? -1) >= 0 ? "el que más te deja al mes" : "con el que menos pones al mes";
  if (pq === "distinto") return cs.filter((x) => x.id !== c.id).every((x) => x.comuna !== c.comuna) ? `uno en ${c.comuna}` : c.dormitorios <= 0 ? "un estudio" : `uno de ${PLANTILLA_TIPO(c.dormitorios)}`;
  if (pq === "previo") return "uno que ya miraste";
  return "otro con buen puntaje";
}

// ── R6: el punto muerto ──────────────────────────────────────────────────────
function puntoMuerto(e: EstadoConversacion, b: B, ctx: Ctx, cierre: boolean): void {
  const sig = Math.min(5, e.peldano + 1) as Peldano;
  if (sig > e.peldano && proponer(e, b, ctx, sig)) return;
  if (ofrecerAviso(e, b, !cierre)) return;
  if (cierre) { b.di("despedida"); abrir(e, b, null); return; }
  // Nada que proponer en el peldaño (un solo depto, sin 3 que mostrar): el respaldo, una vez por vista (el reloj no lo repite).
  const k = claveVista(e);
  if (e.tope && e.respaldo !== k) respaldo(e, b, ctx);
  // Sin tope y sin zona (ronda 12, dice-no): el reloj ofrece dónde mirar, una vez por vista, en vez de quedarse callado.
  else if (!e.tope && !e.mirando.lugar && e.respaldo !== k) { e.respaldo = k; b.di("donde_mapa", { sinTope: sinTopeUtil(e) }); abrir(e, b, null, [{ id: "pedir_estacion", texto: "Cerca del metro" }, { id: "elegir_mapa", texto: "Elegir en el mapa" }]); }
}
/** El depto típico que se dice (tanda 6b, punto 4): con tope, el de los que le alcanzan (null si no hay suficientes); sin tope, el de los
 *  que convienen. Una respuesta que habla de los que le alcanzan nunca dice el típico de los que convienen. */
const tipicoDe = (z: Pick<Zona, "leAlcanzan" | "tipicoAlcanzan" | "precioMedianoUF" | "rindePct">) => (z.leAlcanzan != null ? { precio: z.tipicoAlcanzan?.precioUF ?? null, rinde: z.tipicoAlcanzan?.rindePct ?? null } : { precio: z.precioMedianoUF, rinde: z.rindePct });
/** UNA COLUMNA, UN GRUPO (13-dic-2026, decisión de Fabrizio; el 12-dic cada cifra caía por su cuenta y Las Condes mostraba el precio de los 7
 *  que le alcanzan con el rinde de los que convienen). Con tope, las dos cifras son de los que le alcanzan si llegan al mínimo para las dos
 *  (MIN_TIPICO para el precio, MIN_RINDE_ZONA con rinde); si no, las dos son de los que convienen, marcadas para que el pie y la respuesta
 *  lo digan. Si ni los que convienen alcanzan para una cifra, queda la raya y el pie dice por qué. */
export const tipicoConRespaldo = (z: Pick<Zona, "leAlcanzan" | "tipicoAlcanzan" | "precioMedianoUF" | "rindePct">) => {
  const t = tipicoDe(z);
  const deConvienen = z.leAlcanzan != null && (t.precio == null || t.rinde == null);
  return deConvienen ? { precio: z.precioMedianoUF, rinde: z.rindePct, deConvienen } : { precio: t.precio, rinde: t.rinde, deConvienen };
};
const claveVista = (e: EstadoConversacion) => JSON.stringify([e.mirando.lugar?.nombre ?? null, e.mirando.filtro, e.tope?.uf ?? null]);
/** COMPARAR DOS ZONAS (05-dic-2026, pasada de Fabrizio, punto 4): «¿Ñuñoa o Providencia?» lo contesta el código con las cifras de las dos
 *  —cuántos convienen, cuánto cuesta y rinde el típico, y cuántos le alcanzan si hay tope— y pregunta cuál muestra, con un botón por zona.
 *  El mapa no se mueve: elige la persona. Nunca «no tengo cifras a mano». */
// TANDA 8 (11-dic-2026, láminas 18 y 18a): en el chat, tres piezas —la frase corta, la tabla (el mismo bloque de la comparación de deptos)
// y la conclusión, que dice en qué gana cada una sin elegir—, con «Ver A» y «Ver B»; el mapa encuadra las dos con su borde y su nombre, con
// el lente del perfil (comandoZonas). Máximo dos: con tres lugares compara los dos primeros y lo dice. La comparación queda en el estado
// (`cmpZonas`) y Franco contesta sobre ella (sobreZonas). Lo fijan el banco (CZ2-*) y FRANCO-BASE.
function compararZonas(e: EstadoConversacion, b: B, ctx: Ctx, todas: readonly Lugar[], filtro: FiltroZona, duda: { texto: string; sobre: ClaveDato | null } | null, reabrir = false): void {
  const ls = todas.slice(0, 2);
  const f = { ...e.mirando.filtro, ...filtro };
  const medidas = ls.map((l) => medirZona(ctx.universo, l, perfilZona(e), f, ctx.uf));
  const zs = ls.map((l, i) => ({ nombre: l.nombre, tipo: l.tipo, convienen: medidas[i].convienen, alcanzan: medidas[i].leAlcanzan, ...tipicoConRespaldo(medidas[i]) })) as [ZonaCmp, ZonaCmp];
  const conTope = zs.every((z) => z.alcanzan != null);
  const comunas = ls.every((l) => l.tipo === "comuna");
  if (todas.length > 2) b.di("zonas_tres", { texto: ZONAS_COPY.tres(ls[0].nombre, ls[1].nombre) });
  const dorm = f.dormitorios?.length === 1 ? f.dormitorios[0] : null;
  const frase = ZONAS_COPY.frase(comunas).replace(/\.$/, dorm != null ? `, con ${dorm === 0 ? "estudios" : dorm === 1 ? "1 dormitorio" : `${dorm} dormitorios`}.` : ".");
  b.di("zonas_tabla", { texto: frase, ...tablaZonas(zs, conTope ? e.tope?.uf ?? null : null), zonas: ls.map((l) => ({ tipo: l.tipo, nombre: l.nombre })) });
  // Otra pregunta en la misma frase: su respuesta va entre la tabla y la conclusión.
  if (duda) b.partes.push({ p: "duda", pregunta: duda.texto, sobre: duda.sobre });
  const conclusion = conclusionZonas(zs, conTope);
  // Reabrir desde el bloque guardado en el hilo: solo el mapa y sus botones, sin repetir la tabla en el chat.
  if (reabrir) { b.partes = []; b.sola = true; } else b.di("zonas_conclusion", { texto: conclusion });
  b.acciones.push(comandoZonas(medidas, conclusion));
  e.cmpZonas = { zonas: zs, turno: e.turno, comunas };
  abrir(e, b, null, ls.map((l) => ({ id: `lugar:${l.nombre}`, texto: `Ver ${l.nombre}` })));
}
/** SOBRE LA COMPARACIÓN DE COMUNAS ABIERTA (tanda 8, punto A6): «¿cuál rinde más?», «¿en cuál me alcanzan más?», «¿y el precio?» los
 *  contesta el código con las cifras de la tabla, y la comparación sigue abierta. Una frase que nombra otro lugar, o trae un dato, no es
 *  sobre ella (la cierra). `reabrir`: el botón «Abrir la comparación» del bloque guardado en el hilo vuelve a encuadrar las dos. */
function sobreZonas(e: EstadoConversacion, b: B, c: Clasificacion, texto: string): boolean {
  const cz = e.cmpZonas;
  if (!cz || cz.turno !== e.turno - 1 || c.comparaZonas) return false;
  const q = preguntaZonas(texto);
  // Una frase que nombra un lugar («en Ñuñoa cuánto cuestan?») habla de ese lugar, no de la comparación: va allá.
  if (!q || !!c.lugar || Object.keys(c.datos).length > 0) return false;
  b.di("zonas_resp", { texto: respuestaZonas(q, cz.zonas, cz.zonas.every((z) => z.alcanzan != null)) });
  e.cmpZonas = { ...cz, turno: e.turno };
  abrir(e, b, null, cz.zonas.map((z) => ({ id: `lugar:${z.nombre}`, texto: `Ver ${z.nombre}` })));
  return true;
}
/** «COMPÁRAME LOS TRES» (sugerencia de sus 3, 06-dic-2026): lado a lado con lo que dicen sus tarjetas (tamaño y precio) y el dividendo
 *  aproximado de cada uno; termina preguntando de cuál cuenta más, con sus números. Lo que rechazó no sale. Lo fija el tier FRANCO-BASE (§25). */
function compararTres(e: EstadoConversacion, b: B, ctx: Ctx): void {
  const cs = susTres(e, ctx).filter((x) => !rechazado(e, x.id));
  if (cs.length < 2) { b.di("tres_ya"); abrir(e, b, null); return; }
  const filas = cs.map((x, i) => ({ n: e.mirando.tres.indexOf(x.id) + 1 || i + 1, tipologia: PLANTILLA_TIPO(x.dormitorios), m2: x.m2 ?? null, precio: x.precioUF, clp: dividendoDe(e, ctx, x).clp }));
  b.di("compara_tres", { filas, base: dividendoDe(e, ctx, cs[0]).base });
  abrir(e, b, null, filas.map((f) => ({ id: `tres:hablar:${f.n}`, texto: `El ${f.n}` })));
}
/** «¿Cuál es el más barato de esos 53?» (ronda 7, 05-dic-2026: salía «dejé tu pregunta anotada»): el más barato de lo que muestra el mapa,
 *  con su nombre y su precio, y las dos puertas para ese depto. Lo que ya rechazó no sale. */
function elMasBarato(e: EstadoConversacion, b: B, ctx: Ctx): void {
  const z = verZona(e, ctx);
  const pool = z.mostrados.filter((x) => !rechazado(e, x.id));
  if (!pool.length) { mostrar(e, b, ctx, { pregunta: "cuantos" }); return; }
  const c = pool.reduce((a, x) => (x.precioUF < a.precioUF ? x : a));
  e.respaldo = claveVista(e);
  const ref = nombreDistinto(c, z.lugar);
  b.di("el_mas_barato", { n: nDe(z), donde: dondeDe(z.lugar), ref, m2: ref.includes("m²") ? null : c.m2 ?? null, precio: c.precioUF });
  abrir(e, b, { tipo: "propuesta", peldano: 4, id: c.id }, puertas(e, ctx, c.id));
}
/** ⚠ ACTA 17-dic-2026 (ajustes de Fabrizio al paso 6, punto 4): «cuántos te alcanzan» solo con un tope MAYOR que cero. Sin tope, o con
 *  el tope en cero (no le alcanza ninguno), Franco habla de los que convienen. Toda burbuja «donde_mapa» y «tres_rinde» lo pasa por acá;
 *  lo vigila TC-01 del banco. */
function sinTopeUtil(e: EstadoConversacion): boolean { return !(Number(e.tope?.uf) > 0); }
/** R8 · EL RESPALDO: la decisión no tenía paso. Con tope y algo que le alcanza: abrir el que Franco miraría, o quitar el filtro. Con
 *  tope y nada: «Dónde me alcanza». Sin tope: la renta (o, si dijo que no a dar datos, dónde buscar). */
function respaldo(e: EstadoConversacion, b: B, ctx: Ctx, corto = false): void {
  e.respaldo = claveVista(e);
  // Recién firmó (las dos puertas): Franco no propone otro depto por su cuenta (clientes simulados, 04-dic-2026, ronda 3: «ya firmé, ¿y
  // ahora?» recibía «De tus 3, yo miraría primero el 1»). Mis deptos, o seguir mirando.
  if ((e.mirando.firmados?.length ?? 0) > 0 && e.propuestas[5] === "si") { b.di("tras_firma"); abrir(e, b, null, OPC_TRAS_FIRMA); return; }
  const z = verZona(e, ctx);
  const filtro = Object.keys(z.filtro).length > 0;
  // «Solo quiero mirar» (06-dic-2026, decisión de Fabrizio): la zona nueva se muestra sin volver a preguntar ni empujar al dato; el paso es
  // tocar un punto. Lo fija el tier FRANCO-BASE (§18p).
  if (!e.tope && e.noAlDato && z.lugar && z.convienen > 0) { b.di("toca_punto"); abrir(e, b, null); return; }
  if (e.tope) {
    const n = z.leAlcanzan ?? 0;
    if (n > 0) {
      // FRANCO YA NO ELIGE POR SU CUENTA (05-dic-2026, segunda pasada de Fabrizio, reglas 2 y 5): el respaldo recomendaba «el más barato»
      // con sus dos puertas pegado a cada conteo. Ahora elige la persona: con sus deptos a la vista, que toque uno o pregunte cuál
      // recomienda; si no, el mismo paso que al mostrar la zona; y si eso ya pasó, que toque un punto del mapa.
      const declino = e.propuestas[5] === "no" && e.mirando.deptoAbierto ? e.mirando.deptoAbierto : null;
      const firmados = e.mirando.firmados ?? [];
      // Lo que ya rechazó (Familia 1): ni verlo ni invertir en él vuelve a salir.
      const pool = z.mostrados.filter((x) => x.id !== declino && !firmados.includes(x.id) && !rechazado(e, x.id));
      if (!pool.length) { b.di("puerta_propuesta"); abrir(e, b, null); return; }
      const quitar: Opcion[] = filtro ? [{ id: "filtro:quitar", texto: "Quitar el filtro" }] : [];
      if (susTres(e, ctx).some((x) => pool.some((y) => y.id === x.id))) {
        b.di("elige_tu", { corto, uno: e.mirando.tres.length === 1 });
        abrir(e, b, null, [{ id: "seguir", texto: "Seguir mirando" }, ...quitar]);
        return;
      }
      if (pasoTrasMostrar(e, b, ctx, z)) return;
      b.di("toca_punto");
      abrir(e, b, null, quitar);
      return;
    }
    b.di("no_alcanza", { etiqueta: etiquetaZona(z.lugar, z.filtro), convienen: z.convienen, tope: e.tope?.uf ?? 0 });
    abrir(e, b, null, [OPC_CAMBIAR_PERFIL, OPC_DONDE_ALCANZA[0], ...(filtro ? [{ id: "filtro:quitar", texto: "Quitar el filtro" }] : [])]);
    return;
  }
  if (!e.noAlDato && !tiene(e, "renta") && !noLoDara(e, "renta")) { pedir(e, b, "renta"); return; }
  if (!e.noAlDato && !tiene(e, "pie") && !noLoDara(e, "pie")) { pedir(e, b, "pie"); return; }
  // Sin tope no hay «cuántos te alcanzan» (tanda 3, punto D: el pie solo, con la renta que no dará todavía): cuántos convienen.
  b.di("donde_mapa", { sinTope: sinTopeUtil(e) }); abrir(e, b, null, OPC_SALIDA);
}
/** ¿La decisión termina con un paso? Opciones, un campo, o el último mensaje es un paso (una pregunta o una instrucción). */
const terminaEnPaso = (b: B) => b.opciones.length > 0 || b.campo != null || (b.partes.length > 0 && b.partes[b.partes.length - 1].p !== "duda" && PASO.has(b.partes[b.partes.length - 1].p));
function ofrecerAviso(e: EstadoConversacion, b: B, reloj = false): boolean {
  if (e.cuenta || e.avisoOfrecido != null || !e.mirando.tres.length) return false;
  e.avisoOfrecido = "abierta";
  // Por el reloj nadie dijo nada: sin «Claro».
  b.di("ofrecer_aviso", { reloj });
  abrir(e, b, { tipo: "aviso" }, [{ id: "aviso:si", texto: "Sí, avísame", valor: "si" }, { id: "aviso:no", texto: "No por ahora", valor: "no" }]);
  return true;
}

// ── R7: el paso del peldaño ──────────────────────────────────────────────────
function pedir(e: EstadoConversacion, b: B, k: "renta" | "pie" | "edad" | "deudas") {
  if (k === "deudas") { b.di("pedir_deudas"); abrir(e, b, { tipo: "dato", clave: "deudas" }, [{ id: "deudas:no", texto: "No tengo" }, { id: "deudas:si", texto: "Sí" }]); return; }
  b.di(k === "renta" ? "pedir_renta" : k === "pie" ? "pedir_pie" : "pedir_edad");
  abrir(e, b, { tipo: "dato", clave: k }, [], k);
}
/** ¿Con contrato le alcanza justo? Con boletas dejaría de alcanzarle algo de lo que mira. */
function alcanzaJusto(e: EstadoConversacion, ctx: Ctx, z: Zona): boolean {
  if (tiene(e, "tipoRenta") || !e.tope || e.tope.limita === "pie" || !z.leAlcanzan) return false;
  const conBoletas = calcularTope(perfilTope(e), ctx, { tipoRenta: "boletas" });
  if (!conBoletas) return false;
  return medirZona(ctx.universo, z.lugar, { topeUF: conBoletas.uf, plazo: conBoletas.plazo }, z.filtro, ctx.uf).leAlcanzan! < z.leAlcanzan;
}
function pasoLibre(e: EstadoConversacion, b: B, ctx: Ctx, cambioTope: boolean): void {
  if (b.tienePaso()) return;
  // Pidió invertir en un depto y faltaba el perfil (las dos puertas): con el tope, sigue con ESE depto, no propone otro.
  const pend = e.mirando.invertirPendiente;
  if (pend && e.tope) { avanzar(e, b, ctx, pend); return; }
  // «Prefiero no decirlo» y después «solo quiero ver el mapa» (clientes simulados, ronda 5): el guion volvía a pedir la renta. Un no al dato
  // vale también en el guion: el mapa, y el botón para cuando quiera.
  // Ronda 7 (dice-no): con el botón ya a la vista, «solo quiero mirar» no vuelve a ofrecer lo mismo.
  // Sin el botón «Decirme cuáles me alcanzan» (06-dic-2026, decisión de Fabrizio: «Solo quiero mirar» no vuelve a preguntar; «¿Cuánto me
  // alcanza?» va como sugerencia, y las sugerencias no salen con botones a la vista).
  if (!e.tope && e.noAlDato) { if (!b.partes.length) b.di("mapa_libre", { yaOfrecido: e.ofrecido?.mapa_libre === "si" }); if (b.partes.some((x) => x.p === "mapa_libre")) e.ofrecido = { ...(e.ofrecido ?? {}), mapa_libre: "si" }; abrir(e, b, null); return; }
  if (e.modo === "guion") { pasoGuion(e, b, ctx); return; }
  // Ya le mostró algo (aunque sea todo el mapa): esa es la vista.
  const vista = hayVista(e) || e.peldano >= 2;
  const z = vista ? verZona(e, ctx) : null;
  if (!e.tope) {
    if (e.noAlDato) { abrir(e, b, null); return; }
    // AL MOSTRAR UNA ZONA SIN TOPE (06-dic-2026, decisión de Fabrizio): cuántos convienen y «¿Te digo cuáles te alcanzan?» · Sí / Solo
    // quiero mirar. Reemplaza la pregunta de los 3 sin tope y la de dormitorios como primera pregunta. El «sí» sigue con la renta y el pie;
    // «Solo quiero mirar» deja el mapa y no vuelve a preguntar. Ya dicho que sí, la zona nueva sigue con la renta (§18). Lo fija el tier
    // FRANCO-BASE (§21).
    if (z && z.convienen > 0 && e.ofrecido?.alcance !== "si" && b.partes.some((x) => x.p.startsWith("mostrar"))) {
      e.ofrecido = { ...(e.ofrecido ?? {}), alcance: "abierta" };
      // Saltando de zona en zona (§18p): la pregunta hecha el turno anterior no se repite; quedan sus botones y vuelve en el siguiente.
      if (e.alcanceEn !== e.turno - 1) { b.di("ofrecer_alcance"); e.alcanceEn = e.turno; }
      abrir(e, b, { tipo: "alcance" }, [{ id: "si", texto: "Sí", valor: "si" }, { id: "alcance:mirar", texto: "Solo quiero mirar" }]);
      return;
    }
    // Con preaprobación basta el monto (Familia 2, decisión de Fabrizio): no se pide la renta; el pie que necesita y si lo tiene.
    const pre = valorDe<number>(e, "preaprobadoUF");
    if (pre && !tiene(e, "pie")) {
      const fin = valorDe<string>(e, "financiamiento");
      const x = pieParaPreaprobado(pre, fin && fin !== "nose" ? (Number(fin) as Financiamiento) : undefined);
      b.di("preaprobado_pie", { credito: pre, precio: x.precioUF, pie: x.pieUF, conElla: b.partes.some((y) => y.p === "acuse_preaprobado") });
      abrir(e, b, { tipo: "dato", clave: "pie" }, [{ id: `pie:UF:${x.pieUF}`, texto: `Sí, UF ${miles(x.pieUF)}` }, { id: "pie:otro", texto: "Otro monto" }], "pie");
      return;
    }
    if (tiene(e, "pie") && (valorDe<number>(e, "pie") ?? 0) <= 0) { sinPie(e, b, ctx); return; }
    // Tras una duda va solo la pregunta (clientes simulados, 04-dic-2026): la conversación que parte con una duda recibía la respuesta y
    // además la introducción entera, 132 caracteres después de la duda.
    // La renta que dijo que no daría todavía no se vuelve a pedir aunque dé el pie (tanda 3, punto D): el mapa queda libre.
    if (noLoDara(e, "renta")) { abrir(e, b, null); return; }
    if (!tiene(e, "renta")) { if (!tiene(e, "pie") && !b.partes.some((x) => x.p === "duda")) b.di("intro_dos_datos"); pedir(e, b, "renta"); return; }
    if (pedirCompra(e, b)) return;
    pedir(e, b, "pie");
    return;
  }
  const zz = z ?? verZona(e, ctx, null, {});
  const n = zz.leAlcanzan ?? 0;
  if (n > 0) {
    // Si este mismo turno ya mostró la zona (el lugar y el tope llegaron en la misma frase), no se dice ni se muestra dos veces.
    const yaMostro = b.acciones.some((a) => a.tipo === "mostrar");
    if (cambioTope && z && !yaMostro) { b.acciones.push(comandoMostrar(z, { todos: !!e.mirando.sinLente })); b.di("mostrar_alcanzan", { donde: etiquetaZona(z.lugar, z.filtro), n }); subir(e, Math.max(2, e.peldano) as Peldano); }
    if (e.tope.tipo === "afinado" && z && alcanzaJusto(e, ctx, z)) { b.di("pedir_tipo_renta"); abrir(e, b, { tipo: "dato", clave: "tipoRenta" }, OPC_GUION.tipoRenta!.map((o) => ({ ...o, id: o.id.replace("g:", "t:") }))); return; }
    if (!z) { if (proponer(e, b, ctx, 2)) return; }
    else if (pasoTrasMostrar(e, b, ctx, z)) return;
    // R8 · sin propuesta posible (un solo depto, o los 3 ya no salen): el respaldo, nunca un mensaje sin paso.
    if (z && e.respaldo !== claveVista(e)) { respaldo(e, b, ctx); return; }
    if (cambioTope) abrir(e, b, null);
    return;
  }
  // No le alcanza ninguno: antes de decirlo, edad y deudas.
  if (e.tope.tipo === "estimado") {
    // Antes de pedir los datos, lo que ve con el estimado (segunda pasada, ajuste 9): «Cerca de Tobalaba, con el estimado no veo ninguno
    // que te alcance. Para confirmarlo necesito dos datos más.» Complementar renta antes que la edad (05-dic-2026, punto 10).
    const compra = !tiene(e, "compra") || (valorDe(e, "compra") === "dos" && !tiene(e, "renta2"));
    const faltan = (compra ? 1 : 0) + (tiene(e, "edad") ? 0 : 1) + (tiene(e, "deudas") ? 0 : 1);
    // Una vez por zona: el turno siguiente ya no lo repite, solo pide el dato que falta.
    const kEst = `estimado0:${etiquetaZona(zz.lugar, zz.filtro)}`;
    if (!e.ofrecido?.[kEst]) { b.di("no_alcanza_estimado", { etiqueta: etiquetaZona(zz.lugar, zz.filtro), faltan }); e.ofrecido = { ...(e.ofrecido ?? {}), [kEst]: "si" }; }
    if (pedirCompra(e, b)) return;
    pedir(e, b, !tiene(e, "edad") ? "edad" : "deudas");
    return;
  }
  if (!z || !z.lugar) { b.di("donde_mapa", { sinTope: sinTopeUtil(e) }); abrir(e, b, null, OPC_SALIDA); return; }
  noAlcanzaAqui(e, b, ctx, { ...z, lugar: z.lugar });
}
/** «Limpia (todos) los filtros» (tanda 6, B1 y A6): sin lugar ni filtros (también los del menú: el comando `limpiar`), todo Santiago;
 *  una línea de qué hizo y cuántos quedan. El perfil queda; «todos en color» no (tanda 6b, punto 3): vuelve el lente del perfil. */
function limpiarFiltros(e: EstadoConversacion, b: B, ctx: Ctx): void {
  irALugar(e, null, "dicho");
  delete e.mirando.sinLente;
  e.mirando.filtro = {}; e.mirando.filtroFuente = null;
  abrir(e, b, null);
  b.acciones.push({ tipo: "limpiar" });
  const z = verZona(e, ctx);
  b.di("filtros_limpios", { n: z.convienen, alcanzan: e.mirando.sinLente ? null : z.leAlcanzan });
}
/** EL PERFIL ES UN LENTE, NO UNA JAULA (tanda 6, A6): «muéstrame todos», «sin mi perfil» = todos en color, sin borrar el perfil, con
 *  «Solo los que me alcanzan» para volver; ese botón (o decirlo) vuelve al lente. */
function lente(e: EstadoConversacion, b: B, ctx: Ctx, fuera: boolean): void {
  if (!e.tope) { delete e.mirando.sinLente; abrir(e, b, null); b.di("lente_sin_perfil"); return; }
  if (fuera) e.mirando.sinLente = true; else delete e.mirando.sinLente;
  const z = verZona(e, ctx);
  // Donde hoy no conviene ninguno, «todos» no tiene a quién mostrar: la zona vacía, con su alternativa (tanda 7, «todos en Tobalaba»).
  if (fuera && z.convienen === 0) { mostrar(e, b, ctx); return; }
  b.acciones.push(comandoMostrar(z, { todos: fuera }));
  const donde = etiquetaZona(z.lugar, z.filtro);
  if (fuera) { b.di("lente_fuera", { donde, n: z.convienen, alcanzan: z.leAlcanzan ?? 0 }); abrir(e, b, null, [{ id: "lente:dentro", texto: "Solo los que me alcanzan" }]); return; }
  b.di("lente_dentro", { donde, n: z.leAlcanzan ?? 0, convienen: z.convienen });
  abrir(e, b, null);
}
/** «MUÉSTRAME LOS 30» (tanda 7, punto 5, grave: no había respuesta escrita, solo «Seguir mirando»). Si la cuenta es la de los que convienen
 *  aquí, es pedirlos todos: en color (sin el lente) y con su línea; si es la de los que le alcanzan, es el lente; otra cifra, Franco dice
 *  las dos cuentas que tiene y no inventa un grupo. */
function verLosN(e: EstadoConversacion, b: B, ctx: Ctx, n: number): void {
  const z = verZona(e, ctx);
  if (n === z.convienen) { if (e.tope) lente(e, b, ctx, true); else { b.acciones.push(comandoMostrar(z)); b.di("los_n", { n, donde: etiquetaZona(z.lugar, z.filtro) }); abrir(e, b, null); } return; }
  if (e.tope && z.leAlcanzan != null && n === z.leAlcanzan) { lente(e, b, ctx, false); return; }
  b.di("los_n_otra", { n, convienen: z.convienen, alcanzan: e.tope ? z.leAlcanzan ?? 0 : null, donde: etiquetaZona(z.lugar, z.filtro) });
  abrir(e, b, null, e.tope ? [{ id: "lente:fuera", texto: "Todos los que convienen" }, { id: "lente:dentro", texto: "Solo los que me alcanzan" }] : []);
}
/** «Cambiar mi perfil» (tanda 6, A5): lo que tiene guardado y qué cambia; el dato nuevo recalcula el tope y mueve el mapa. */
function cambiarPerfil(e: EstadoConversacion, b: B): void {
  const pt = perfilTope(e);
  b.di("perfil_hoy", { pie: pt.pieUF ?? null, renta: pt.rentaCLP ?? null });
  abrir(e, b, null, [{ id: "cambiar:pie", texto: "El pie" }, { id: "cambiar:renta", texto: "La renta" }]);
}
/** La zona más cercana donde sí le alcanza (corrección 3), con la distancia en simple; «rinde parecido» solo si es cierto. */
function noAlcanzaAqui(e: EstadoConversacion, b: B, ctx: Ctx, z: Zona & { lugar: Lugar }): void {
  // Donde hoy no conviene ninguno, el motivo no es el perfil (revisión visual del 10-dic-2026: tras «cambia mi pie a…» en San Pablo decía
  // «convienen 0, pero con tu perfil… ninguno te alcanza»): la zona vacía, con su estación cercana.
  if (z.convienen === 0) { mostrar(e, b, ctx); return; }
  // El mapa con el tope de ahora (tanda 6, A6: «cambia mi pie a…» recalcula y actualiza el mapa): los grises con el tope nuevo.
  if (!b.acciones.some((x) => x.tipo === "mostrar")) b.acciones.push(comandoMostrar(z, { todos: !!e.mirando.sinLente }));
  // LA MISMA ZONA Y EL MISMO PERFIL, LA MISMA ESTACIÓN (tanda 6, B1, grave: «cerca de Manuel Montt» y después «cerca de Salvador»): la más
  // cercana donde le alcance al menos uno, siempre; antes saltaba las ya ofrecidas y la segunda vez nombraba otra.
  const v = alternativa(ctx.universo, z, perfilZona(e), ctx.uf, []);
  if (v?.lugar) {
    e.alternativasPropuestas.push(v.lugar.nombre);
    b.di("no_alcanza_alternativa", { etiqueta: etiquetaZona(z.lugar, z.filtro), convienen: z.convienen, tope: e.tope?.uf ?? 0, vecina: dondeDe(v.lugar), n: nDe(v), distancia: distanciaSimple(z.lugar, v.lugar), parecido: rindeParecido(z, v) });
    abrir(e, b, { tipo: "alternativa", lugar: v.lugar.nombre }, [OPC_CAMBIAR_PERFIL, { id: `lugar:${v.lugar.nombre}`, texto: `Ver ${v.lugar.nombre}`, valor: "si" }]);
  } else {
    // Todo el mapa, el último recurso.
    b.di("no_alcanza", { etiqueta: etiquetaZona(z.lugar, z.filtro), convienen: z.convienen, tope: e.tope?.uf ?? 0 });
    abrir(e, b, null, [OPC_CAMBIAR_PERFIL, OPC_DONDE_ALCANZA[0]]);
  }
}
/** Pide que le recomiende y en la vista no queda ninguno (ronda 10, cambia-zona: con 0 que le alcanzan cerca de Tobalaba, «¿cuál me
 *  recomiendas? algo que sí me alcance cerca de ahí» recibía «Bueno. Cuando quieras seguimos.»): la zona más cercana donde sí. */
function sinNinguno(e: EstadoConversacion, b: B, ctx: Ctx): void {
  const z = verZona(e, ctx);
  if (z.convienen === 0) { mostrar(e, b, ctx); return; }
  if (e.tope && !(z.leAlcanzan ?? 0) && z.lugar) { noAlcanzaAqui(e, b, ctx, { ...z, lugar: z.lugar }); return; }
  b.di("puerta_propuesta"); abrir(e, b, null, OPC_SALIDA);
}
const cap1 = (s: string) => s[0].toUpperCase() + s.slice(1);
/** Complementar renta (agregado del 03-dic-2026): con la renta y sin saber si compra solo, se pregunta; si complementa, la otra renta.
 *  Si ya lo dijo en la frase («con mi pareja ganamos 4»), no se pregunta. El tipo de la otra renta queda supuesto (con contrato). */
function pedirCompra(e: EstadoConversacion, b: B): boolean {
  if (!tiene(e, "compra")) { b.di("guion", { clave: "compra" }); abrir(e, b, { tipo: "dato", clave: "compra" }, OPC_COMPRA_LIBRE); return true; }
  if (valorDe(e, "compra") === "dos" && !tiene(e, "renta2")) { b.di("guion", { clave: "renta2" }); abrir(e, b, { tipo: "dato", clave: "renta2" }, [], "renta2"); return true; }
  return false;
}

/** Sin pie (punto 4 de las correcciones, 03-dic-2026): los usados piden el pie al contado. Los nuevos con pie en cuotas de la vista,
 *  si hay; si no, la comuna con más. SIN NUEVOS (05-dic-2026, pasada de Fabrizio): no promete nuevos; dice con cuánto pie le alcanza un
 *  usado y, sin cuenta, ofrece avisarle cuando entre algo que le alcance (el botón abre la cuenta: el aviso la pide). */
function sinPie(e: EstadoConversacion, b: B, ctx: Ctx) {
  // Los nuevos se ofrecen una vez (ronda 7, sin-pie: «Ahora no» o «quiero un usado» volvía a recibir los mismos nuevos). Después, con
  // cuánto pie le alcanza un usado.
  const yaNuevos = e.ofrecido?.["sinpie:nuevos"] != null;
  const nuevos = yaNuevos ? [] : ctx.nuevos ?? [];
  if (nuevos.length) e.ofrecido = { ...(e.ofrecido ?? {}), "sinpie:nuevos": "si" };
  const lugar = e.mirando.lugar;
  const aqui = nuevos.filter((c) => !lugar || enLugar(c, lugar)).length;
  if (aqui > 0) {
    b.di("sin_pie_nuevos", { donde: dondeDe(lugar), n: aqui });
    abrir(e, b, null, [{ id: `nuevos:${lugar?.nombre ?? ""}`, texto: "Ver los nuevos", valor: "si" }, { id: "no", texto: "Ahora no", valor: "no" }]);
    return;
  }
  const porComuna = new Map<string, number>();
  for (const c of nuevos) porComuna.set(c.comuna, (porComuna.get(c.comuna) ?? 0) + 1);
  const [otra, n] = Array.from(porComuna.entries()).sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))[0] ?? [null, 0];
  if (otra && n > 0) {
    b.di("sin_pie_nuevos_otra", { donde: dondeDe(lugar), otra: `en ${otra}`, n });
    abrir(e, b, null, [{ id: `nuevos:${otra}`, texto: `Ver los de ${otra}`, valor: "si" }, { id: "no", texto: "Ahora no", valor: "no" }]);
    return;
  }
  // Sin nuevos (hoy el mapa no los muestra): con cuánto pie le alcanza algo, con un paso. Sin renta, primero la renta.
  if (!tiene(e, "renta")) { b.di("sin_pie_renta"); abrir(e, b, { tipo: "dato", clave: "renta" }, [], "renta"); return; }
  const m = pieMinimo(e, ctx);
  if (m) {
    if (!b.partes.some((x) => x.p === "duda")) b.di("sin_pie_contado", { yaNuevos });
    b.di("sin_pie_minimo", { yaNuevos, uf: m.uf, n: m.n, donde: m.donde, pesos: Math.round((m.uf * ctx.uf) / 100_000) * 100_000, aviso: !e.cuenta });
    abrir(e, b, { tipo: "dato", clave: "pie" }, [{ id: `pie:UF:${m.uf}`, texto: `Sí, UF ${miles(m.uf)}` }, { id: "pie:otro", texto: "Otro monto" }, ...(e.cuenta ? [] : [OPC_AVISAME])], "pie");
    return;
  }
  b.di("sin_pie", { yaNuevos, aviso: !e.cuenta });
  abrir(e, b, { tipo: "dato", clave: "pie" }, e.cuenta ? [] : [OPC_AVISAME], "pie");
}
/** «¿CON CUÁNTO PIE ME ALCANZA?» (sugerencia de sin pie, 06-dic-2026): el pie más chico con que le alcanza algo, con el mismo paso que el
 *  camino sin pie (juntar eso, otro monto o el aviso). Sin renta, primero la renta. Lo fija el tier FRANCO-BASE (§25). */
function conCuantoPie(e: EstadoConversacion, b: B, ctx: Ctx): void {
  if (!tiene(e, "renta")) { b.di("sin_pie_renta"); abrir(e, b, { tipo: "dato", clave: "renta" }, [], "renta"); return; }
  const m = pieMinimo(e, ctx);
  if (!m) { b.di("sin_pie", { yaNuevos: false, aviso: !e.cuenta }); abrir(e, b, { tipo: "dato", clave: "pie" }, e.cuenta ? [] : [OPC_AVISAME], "pie"); return; }
  b.di("sin_pie_minimo", { yaNuevos: false, uf: m.uf, n: m.n, donde: m.donde, pesos: Math.round((m.uf * ctx.uf) / 100_000) * 100_000, aviso: !e.cuenta });
  abrir(e, b, { tipo: "dato", clave: "pie" }, [{ id: `pie:UF:${m.uf}`, texto: `Sí, UF ${miles(m.uf)}` }, { id: "pie:otro", texto: "Otro monto" }, ...(e.cuenta ? [] : [OPC_AVISAME])], "pie");
}
/** El pie más chico (de a UF 50, hasta UF 3.000) con que le alcanza al menos uno de lo que mira; si en lo que mira no hay, en todo el mapa. */
export const PASO_PIE_MINIMO_UF = 50;
function pieMinimo(e: EstadoConversacion, ctx: Ctx): { uf: number; n: number; donde: string } | null {
  const vistas: Array<[Zona["lugar"], Zona["filtro"]]> = hayVista(e) ? [[e.mirando.lugar, e.mirando.filtro], [null, {}]] : [[null, {}]];
  for (const [lugar, filtro] of vistas) {
    for (let uf = 100; uf <= 3000; uf += PASO_PIE_MINIMO_UF) {
      const t = calcularTope({ ...perfilTope(e), pieUF: uf }, ctx);
      if (!t) continue;
      const z = medirZona(ctx.universo, lugar, { topeUF: t.uf, plazo: t.plazo }, filtro, ctx.uf);
      if ((z.leAlcanzan ?? 0) > 0) return { uf, n: z.leAlcanzan!, donde: etiquetaZona(lugar, filtro) };
    }
  }
  return null;
}

// ── El guion de quien toca «Empezar» ─────────────────────────────────────────
function siguienteGuion(e: EstadoConversacion): ClaveDato | null {
  for (const k of ORDEN_GUION) {
    if (noLoDara(e, k)) continue;
    if ((k === "renta2" || k === "tipoRenta2") && valorDe(e, "compra") !== "dos") continue;
    if (!tiene(e, k)) return k;
  }
  return null;
}
/** Un dato que dijo que no dará todavía y que no ha dado (tanda 3, punto D). */
const noLoDara = (e: EstadoConversacion, k: ClaveDato) => !tiene(e, k) && (e.noDara ?? []).includes(k);
/** Una frase que pregunta: con signo, o que empieza con una palabra de pregunta. */
const ES_PREGUNTA = /\?|^(?:y |pero |oye |ya |ok )?(?:que|cual|cuales|como|cuanto|cuanta|cuantos|cuantas|donde|por ?que|cuando|quien|es|hay|puedo|se puede|conviene|me recomiendas)\b/;
const TARJETA_PARTE = new Set<string>(["tarjeta_estimado", "tarjeta_afinado", "tarjeta_guion"]);
function pasoGuion(e: EstadoConversacion, b: B, ctx: Ctx) {
  if (b.tienePaso()) return;
  const k = siguienteGuion(e);
  // UNA CORRECCIÓN NO VUELVE A DECIR LA PREGUNTA (tanda 3b, punto 4, simulado «corrige»: tras «perdón, 2,2 líquido», «¿Compras solo o
  // complementas renta?» otra vez). Si la pregunta que sigue es la que ya estaba hecha y sin responder, quedan sus botones, sin decirla.
  const pa0 = b.previa;
  if (k && pa0?.tipo === "dato" && pa0.clave === k && b.partes.some((x) => x.p === "acuse_corrige")) { abrir(e, b, pa0, OPC_GUION[k] ?? [], MONTOS.has(k) ? k : null); return; }
  // Pie 0 (ronda 7, sin-pie): el guion seguía con «¿Cuánto te financia el banco?» después de cada respuesta. Sin pie, el financiamiento
  // no cambia nada: el camino sin pie (los nuevos con pie en cuotas, o con cuánto pie le alcanza).
  if (tiene(e, "pie") && (valorDe<number>(e, "pie") ?? 0) <= 0 && (!k || ORDEN_GUION.indexOf(k) > ORDEN_GUION.indexOf("pie"))) { e.modo = "libre"; sinPie(e, b, ctx); return; }
  if (k === "donde" && e.tope && !(e.preguntaAbierta?.tipo === "dato" && e.preguntaAbierta.clave === "donde")) {
    b.di("tarjeta_guion", datosTarjeta(e.tope));
    b.acciones.push({ tipo: "tarjeta_tope", tope: e.tope.tipo, uf: e.tope.uf, supuestos: e.tope.supuestos.map((x) => SUPUESTO_TEXTO[x]) });
  }
  // Con preaprobación el guion termina (punto 8): el tope sale de ella; no se piden renta, edad ni deudas, solo si tiene el pie que le falta.
  if (!k || (valorDe<number>(e, "preaprobadoUF") ?? 0) > 0) { e.modo = "libre"; pasoLibre(e, b, ctx, false); return; }
  b.di("guion", { clave: k });
  abrir(e, b, { tipo: "dato", clave: k }, OPC_GUION[k] ?? [], MONTOS.has(k) ? k : null);
}

// ── Aplicar lo que dijo ──────────────────────────────────────────────────────
function aplicarDatos(e: EstadoConversacion, b: B, c: Clasificacion, fuente: "dicho" | "opcion", texto = "", uf = 0) {
  const d = c.datos;
  // NÚMERO FUERA DE TURNO (06-dic-2026, pasada de Fabrizio): a «¿Qué edad tienes?», «25000000» quedaba como pie sin decirlo y el pie no se
  // volvía a pedir. Un dato que no es el que Franco preguntó no se guarda en silencio: se dice («Anoto $25.000.000 como pie») y la pregunta
  // pendiente sigue (la repite el paso del guion o el libre, porque ese dato todavía falta).
  const pk = e.preguntaAbierta?.tipo === "dato" ? e.preguntaAbierta.clave : null;
  const delTurno: Record<"renta" | "pie" | "edad" | "deudas", number | undefined> = { renta: d.renta, pie: d.pieUF, edad: d.edad, deudas: d.deudasCLP };
  const fueraDeTurno = pk && pk in delTurno && delTurno[pk as keyof typeof delTurno] == null
    ? (["renta", "pie", "edad", "deudas"] as const).filter((k) => delTurno[k] != null && !(c.corrige ?? []).includes(k)) : [];
  // Dar la renta o el pie después de «Solo quiero mirar» es pedirlo (06-dic-2026): Franco sigue con lo que falta.
  // Salvo el pie solo, si la renta es la que dijo que no daría todavía (tanda 3, punto D): sigue mirando sin que se la pidan.
  if (d && (d.renta != null || (d.pieUF != null && !noLoDara(e, "renta")))) e.noAlDato = false;
  const acuses: Array<[IdPlantilla, Record<string, unknown>?]> = [];
  // Todas las correcciones del turno en un solo acuse (ronda 7, 05-dic-2026: «ella gana 1,2 no 1,5. yo gano 2» cambiaba las dos rentas y
  // Franco decía solo la suya; la persona volvía a preguntar por la de ella).
  const corregidos: Array<{ n: string; v: string }> = [];
  for (const k of (c.corrige ?? []) as ClaveDato[]) {
    const v = k === "pie" ? d.pieUF : k === "renta" ? d.renta : k === "edad" ? d.edad : k === "deudas" ? d.deudasCLP : undefined;
    // El pie dicho en pesos se corrige en pesos (tanda 5), con la UF al lado.
    if (v != null) corregidos.push({ n: `tu ${NOMBRE_DATO[k] ?? k}`, v: k === "pie" ? (c.pieCLP ? `$${miles(c.pieCLP)}, unas UF ${miles(v)}` : `UF ${miles(v)}`) : k === "edad" ? `${v} años` : `$${miles(v)}` });
  }
  const renta2Antes = valorDe<number>(e, "renta2");
  // También la primera vez que la dice, si viene en la misma frase que otra corrección (ronda 8: «ella gana 1,2, no 1,5. yo 2»).
  if (d.renta2 != null && (renta2Antes != null ? Math.abs(renta2Antes - d.renta2) > Math.max(1, renta2Antes * 0.005) : corregidos.length > 0)) corregidos.push({ n: "la renta de quien complementa", v: `$${miles(d.renta2)}` });
  if (corregidos.length) acuses.push(["acuse_corrige", { items: corregidos }]);
  const corrige = new Set(c.corrige ?? []);
  if (d.tipoRenta) { setDato(e, "tipoRenta", d.tipoRenta, fuente); if (e.modo === "libre" || e.preguntaAbierta?.tipo !== "dato" || e.preguntaAbierta.clave !== "tipoRenta" || fuente === "dicho") acuses.push(["acuse_tipo_renta", { tipo: TXT_TIPO[d.tipoRenta] }]); }
  if (d.compra) setDato(e, "compra", d.compra, fuente);
  // La preaprobación se anota diciéndola (05-dic-2026, pasada de Fabrizio, punto 8): «Anotado, preaprobación por UF 4.000».
  if (d.preaprobadoUF != null) { setDato(e, "preaprobadoUF", d.preaprobadoUF, fuente); acuses.push(["acuse_preaprobado", { uf: d.preaprobadoUF }]); }
  if (d.renta2 != null) { setDato(e, "renta2", d.renta2, fuente); if (d.renta == null) acuses.push(["acuse_anotado"]); }
  if (d.renta != null) { setDato(e, "renta", d.renta, fuente); if (!corrige.has("renta")) acuses.push(e.modo === "guion" ? ["acuse_monto", { monto: `$${miles(d.renta)}` }] : ["acuse_anotado"]); }
  if (d.pieUF != null) { setDato(e, "pie", d.pieUF, fuente); if (!corrige.has("pie") && (c.piePesos || e.modo === "libre")) acuses.push(c.piePesos ? ["acuse_pie_uf", { uf: d.pieUF, clp: c.pieCLP ?? null }] : ["acuse_anotado"]); }
  if (d.edad != null) { setDato(e, "edad", d.edad, fuente); if (!corrige.has("edad")) acuses.push(["acuse_anotado"]); }
  if (d.deudasCLP != null) { setDato(e, "deudas", d.deudasCLP, fuente); if (!corrige.has("deudas")) acuses.push(d.deudasCLP === 0 ? ["acuse_sin_deudas"] : ["acuse_anotado"]); }
  // El aporte: sobre el tope técnico no se anota (un error de tipeo) y la pregunta sigue abierta con «Revisa el monto».
  if (d.aporteCLP != null) {
    if (d.aporteCLP > APORTE_MAX_CLP) acuses.push(["acuse_revisa_monto"]);
    else { setDato(e, "aporte", Math.round(d.aporteCLP), fuente); acuses.push(["acuse_aporte", { clp: Math.round(d.aporteCLP) }]); }
  }
  // Un solo acuse por turno: la corrección manda, después el tipo de renta y el pie en UF; «Anotado» una vez.
  const orden: IdPlantilla[] = ["acuse_corrige", "acuse_revisa_monto", "acuse_preaprobado", "acuse_tipo_renta", "acuse_pie_uf", "acuse_monto", "acuse_aporte", "acuse_sin_deudas", "acuse_anotado"];
  acuses.sort((a, x) => orden.indexOf(a[0]) - orden.indexOf(x[0]));
  if (fueraDeTurno.length && acuses[0]?.[0] !== "acuse_corrige") {
    const pesosDelTexto = (v: number) => (texto.match(/\d[\d.]*/g) ?? []).map((x) => Number(x.replace(/\./g, ""))).find((n) => n > 0 && Math.abs(n - v) <= v * 0.02);
    const txt = (k: (typeof fueraDeTurno)[number]): string => {
      const v = delTurno[k]!;
      if (k === "pie") { const n = c.pieCLP ?? (uf > 0 ? pesosDelTexto(v * uf) : undefined); return n ? `$${miles(n)}` : `UF ${miles(v)}`; }
      return k === "edad" ? `${v} años` : `$${miles(v)}`;
    };
    b.di("acuse_fuera_turno", { items: fueraDeTurno.map((k) => ({ v: txt(k), n: k === "deudas" ? "deudas al mes" : k })) });
    return;
  }
  if (acuses.length) b.di(acuses[0][0], acuses[0][1]);
}
/** Saca el «Anotado» si lo que sigue es la tarjeta (C1: «No tengo» → «Con eso lo afiné…»). */
function sinAnotadoAntesDeTarjeta(b: B) {
  const i = b.partes.findIndex((x) => x.p === "acuse_anotado" || x.p === "acuse_sin_deudas");
  if (i >= 0 && b.partes.some((x) => x.p === "tarjeta_estimado" || x.p === "tarjeta_afinado")) b.partes.splice(i, 1);
}

/** El lugar que la persona dijo entra TAL CUAL (con su tipo): buscarlo de nuevo por el nombre convertía «metro Ñuñoa» en la comuna
 *  (05-dic-2026, punto 2). Un nombre suelto (un botón, una alternativa) desde una estación es la estación de ese nombre, si existe. */
function irALugar(e: EstadoConversacion, lugar: string | Lugar | null, fuente: "dicho" | "opcion" | "accion"): boolean {
  e.mirando.invertirPendiente = null; // cambió de lugar: el depto que quería ya no es lo que mira
  // «Todos en color» vale solo donde se pidió (tanda 6b, punto 3): en otro lugar vuelve el lente del perfil.
  const antes = e.mirando.lugar?.nombre ?? null;
  const sinLenteSiCambia = () => { if ((e.mirando.lugar?.nombre ?? null) !== antes) delete e.mirando.sinLente; };
  if (lugar == null) { e.mirando.lugar = null; e.mirando.lugarFuente = fuente; sinLenteSiCambia(); return true; }
  if (typeof lugar !== "string") {
    e.mirando.lugar = lugar; e.mirando.lugarFuente = fuente; sinLenteSiCambia();
    if (lugar.tipo === "estacion" && e.mirando.filtro.cercaMetro) { const f = { ...e.mirando.filtro }; delete f.cercaMetro; e.mirando.filtro = f; }
    return true;
  }
  const comoEstacion = e.mirando.lugar?.tipo === "estacion" ? buscarLugar(`metro ${lugar}`)?.lugar : null;
  const r = comoEstacion?.tipo === "estacion" && comoEstacion.nombre === lugar ? { lugar: comoEstacion } : buscarLugar(lugar);
  if (!r?.lugar) return false;
  e.mirando.lugar = r.lugar; e.mirando.lugarFuente = fuente; sinLenteSiCambia();
  if (r.lugar.tipo === "estacion" && e.mirando.filtro.cercaMetro) { const f = { ...e.mirando.filtro }; delete f.cercaMetro; e.mirando.filtro = f; }
  return true;
}

/** «¿Por qué el 2?», «¿por qué ese?», «lo quiero», «ábrelo» sin un depto sobre la mesa (segunda pasada de Fabrizio, ajuste 10): pregunta a
 *  cuál se refiere. Con zona y sin sus 3 a la vista, «el 2» ofrece mostrarlos; sin zona, pide una. Lo fija el tier FRANCO-BASE (§20). */
function cualDepto(e: EstadoConversacion, b: B, ctx: Ctx, q: { tipo: "n" | "porque" | "invertir" | "ver"; n?: number }) {
  const hayZona = !!e.mirando.lugar || e.peldano >= 2;
  if (!hayZona) { b.di("cual_depto", { tipo: q.tipo, sinZona: true }); abrir(e, b, null, [{ id: "elegir_mapa", texto: "Elegir en el mapa" }, { id: "pedir_estacion", texto: "Cerca del metro" }]); return; }
  const antes = e.mirando.tresAntes;
  if (q.tipo === "n" && q.n != null && antes?.ids[q.n - 1]) {
    e.mirando.lugar = antes.lugar; e.mirando.filtro = antes.filtro; e.mirando.tres = antes.ids; e.mirando.porQue = antes.porQue; e.mirando.tresAntes = null;
    const z = verZona(e, ctx);
    b.di("vuelve_tres", { donde: dondeDe(antes.lugar) });
    b.acciones.push(comandoMostrar(z, { todos: !!e.mirando.sinLente }), { tipo: "tres", ids: antes.ids });
    if (explicar(e, b, ctx, "uno", q.n)) return;
  }
  const n = nDe(verZona(e, ctx));
  // Una zona sin deptos no tiene un «2» ni uno que tocar (ronda 12): como sin zona, con la salida para elegir otra.
  if (n === 0) { b.di("cual_depto", { tipo: q.tipo, sinZona: true }); abrir(e, b, null, [{ id: "elegir_mapa", texto: "Elegir en el mapa" }, { id: "pedir_estacion", texto: "Cerca del metro" }]); return; }
  if (q.tipo === "n" && n >= UMBRAL_POCOS) {
    b.di("cual_depto", { tipo: "n", n: q.n });
    abrir(e, b, { tipo: "propuesta", peldano: 3 }, [{ id: "si", texto: "Muéstrame los 3", valor: "si" }, { id: "tres:mapa", texto: "Verlos todos en el mapa" }]);
    return;
  }
  // Con pocos en la zona, «el 2» no tiene 3 a los que referirse: se pregunta cuál, sin el número (ronda 12: salía «el undefined»).
  b.di("cual_depto", { tipo: q.tipo === "n" ? "ver" : q.tipo, total: n });
  abrir(e, b, null);
}
/** «¿Te digo cuáles te alcanzan?»: el sí sigue con la renta y el pie; «Solo quiero mirar» deja el mapa y Franco no vuelve a preguntar. */
function alcance(e: EstadoConversacion, b: B, ctx: Ctx, si: boolean): void {
  e.ofrecido = { ...(e.ofrecido ?? {}), alcance: si ? "si" : "no" };
  abrir(e, b, null);
  if (si) { pasoLibre(e, b, ctx, false); return; }
  e.noAlDato = true; e.calla = true;
  b.di("mapa_libre", { yaOfrecido: false });
  e.ofrecido = { ...(e.ofrecido ?? {}), mapa_libre: "si" };
}
function siNo(e: EstadoConversacion, b: B, ctx: Ctx, si: boolean) {
  const pa = e.preguntaAbierta;
  // Un no a la pregunta de los botones que siguen en pantalla (sin pregunta abierta: «¿Te muestro dónde te alcanzan en todo el mapa?»)
  // se toma como el no a una propuesta, no se vuelve a decir lo mismo (preview del 06-dic-2026: «no» repetía el mensaje entero).
  if (!pa && !si && e.opciones.some((o) => o.id === "donde_alcanza")) { despuesDeNo(e, b); return; }
  if (!pa) { const n0 = b.partes.length; pasoLibre(e, b, ctx, false); if (si && !b.partes.slice(n0).some((x) => PASO.has(x.p))) cualDepto(e, b, ctx, { tipo: "ver" }); return; }
  if (pa.tipo === "propuesta") {
    e.propuestas[pa.peldano] = si ? "si" : "no";
    const k = claveDePregunta(pa, e);
    if (k) e.ofrecido = { ...(e.ofrecido ?? {}), [k]: si ? "si" : "no" };
    if (!si) { despuesDeNo(e, b); return; }
    if (pa.peldano === 2) { mostrar(e, b, ctx); pasoLibre(e, b, ctx, false); return; }
    if (pa.peldano === 3) { mostrarTres(e, b, ctx); return; }
    if (pa.peldano === 4 && pa.recomienda && pa.id) { const i = e.mirando.tres.indexOf(pa.id); if (i >= 0) { hablarDeTres(e, b, ctx, { n: i + 1 }); return; } }
    if (pa.peldano === 4) { tocaVer(e, b, ctx, (pa as { id?: string }).id ?? e.mirando.tres[0]); return; }
    if (pa.peldano === 5) { const id = pa.id ?? e.mirando.deptoAbierto; if (id) { avanzar(e, b, ctx, { id, nuevo: false }); return; } }
  }
  if (pa.tipo === "alcance") { alcance(e, b, ctx, si); return; }
  if (pa.tipo === "alternativa") {
    if (si) { irALugar(e, pa.lugar, "opcion"); abrir(e, b, null); mostrar(e, b, ctx, { alternativa: !!e.tope }); pasoLibre(e, b, ctx, false); return; }
    e.calla = true; abrir(e, b, null); b.di("puerta_propuesta"); return;
  }
  if (pa.tipo === "aviso") {
    e.avisoOfrecido = si ? "si" : "no";
    if (si) { b.di("hoja_cuenta", { tres: e.mirando.tres.length > 0 }); b.acciones.push({ tipo: "hoja", hoja: "cuenta" }); abrir(e, b, null, OPC_CUENTA_AVISO); }
    else { e.calla = true; b.di("despedida"); abrir(e, b, null); }
    return;
  }
  if (pa.tipo === "confirmar") {
    abrir(e, b, null);
    // Fuera de rango (punto 9): el sí lo anota y sigue donde iba (guion o libre); el no vuelve a pedir el dato.
    if (pa.rango) {
      // La deuda que era el total: se pide lo que paga al mes (una vez; no se vuelve a preguntar si es al mes).
      if (!si && pa.clave === "deudas") { b.di("pedir_deudas_monto"); abrir(e, b, { tipo: "dato", clave: "deudas" }, [], "deudas"); return; }
      if (si) { setDato(e, pa.clave, pa.valor, "dicho"); b.di("acuse_anotado"); }
      const cambio = si ? tarjetaSiCambia(e, b, ctx) : false;
      if (si) sinAnotadoAntesDeTarjeta(b);
      if (e.modo === "guion") pasoGuion(e, b, ctx); else pasoLibre(e, b, ctx, cambio);
      return;
    }
    if (si) {
      setDato(e, pa.clave, pa.valor, "dicho");
      b.di("acuse_corrige", { dato: NOMBRE_DATO[pa.clave] ?? pa.clave, valor: valorTxt(pa.clave, pa.valor) });
      const cambio = tarjetaSiCambia(e, b, ctx); pasoLibre(e, b, ctx, cambio); return;
    }
    const v = valorDe<number>(e, pa.clave);
    if (v != null) b.di("confirmar_no", { dato: NOMBRE_DATO[pa.clave] ?? pa.clave, valor: valorTxt(pa.clave, v) });
    pasoLibre(e, b, ctx, false); return;
  }
  if (pa.tipo === "consentimiento") {
    abrir(e, b, null);
    if (si) b.di("unidades"); else b.di("puerta_propuesta");
    return;
  }
  if (pa.tipo === "afinar") { abrir(e, b, null); if (si) pasoLibre(e, b, ctx, false); else pasoLibre(e, b, ctx, false); return; }
  if (pa.tipo === "dato" && !si) {
    e.noAlDato = true;
    e.noDara = Array.from(new Set([...(e.noDara ?? []), pa.clave]));
    e.modo = "libre"; // ronda 12 (dice-no): fuera del guion salen las sugerencias; sin ellas, el turno quedaba sin nada que tocar
    // EL NO AL ESTIMADO (06-dic-2026, decisión de Fabrizio, ronda 13 cambia-tema): con el estimado no le alcanza nada en la zona y no quiere
    // dar la edad o las deudas para confirmarlo: «Dónde me alcanza», una vez, con lo que ya dijo. Lo fija el tier FRANCO-BASE §28.
    if (e.tope?.tipo === "estimado" && e.ofrecido?.donde_alcanza_no == null && verZona(e, ctx).leAlcanzan === 0) {
      e.ofrecido = { ...(e.ofrecido ?? {}), donde_alcanza_no: "si", mapa_libre: "si" };
      b.di("no_al_estimado", { donde: e.mirando.lugar ? dondeDe(e.mirando.lugar) : null });
      abrir(e, b, null, OPC_DONDE_ALCANZA);
      return;
    }
    b.di("puerta_datos", { lugar: e.mirando.lugar?.nombre ?? null });
    e.ofrecido = { ...(e.ofrecido ?? {}), mapa_libre: "si" }; // ya dijo «cuando quieras saber cuáles te alcanzan»: no lo repite
    abrir(e, b, null); // sin el botón: «¿Cuánto me alcanza?» va como sugerencia (06-dic-2026)
    return;
  }
  pasoLibre(e, b, ctx, false);
}
/** R3 + R6b: después de un «no», puerta abierta; si ya vio sus 3 y no tiene cuenta, avisarle (una vez). */
/** «No me interesa ninguno» con los 3 a la vista (06-dic-2026): se anota como el no a esos 3 (no vuelven a proponerse), en una frase
 *  corta, y Franco no insiste (el reloj no ofrece otro). */
function ningunoDeLosTres(e: EstadoConversacion, b: B) {
  const nos: Record<string, "no"> = {};
  for (const id of e.mirando.tres) nos[`puertas:${id}`] = "no";
  e.ofrecido = { ...(e.ofrecido ?? {}), ...nos };
  e.calla = true;
  abrir(e, b, null);
  b.di("ninguno_tres");
}
function despuesDeNo(e: EstadoConversacion, b: B) {
  // Después de un no, el reloj no vuelve a ofrecer un depto (segunda pasada, ajuste 12).
  e.calla = true;
  abrir(e, b, null);
  if (ofrecerAviso(e, b)) return;
  b.di("puerta_propuesta");
}
/** «Sí», «ábrelo», «veámoslo» (punto 7 del 04-dic-2026): abrir un depto gasta un análisis, así que SIEMPRE lo toca la persona. Franco
 *  deja su tarjeta activa con el botón a la vista y dice cuántos análisis le quedan; nunca «Te lo abro», y el depto NO queda abierto
 *  (lo abre la pantalla cuando la persona toca, y avisa con el evento «abre»). «Quiero avanzar con este» sale recién con el depto abierto. */
function tocaVer(e: EstadoConversacion, b: B, ctx: Ctx, id: string) {
  // El respaldo propone un depto que no está entre sus 3 (no había 3): queda como el único de la vista «tres», con su tarjeta.
  if (!e.mirando.tres.includes(id)) { e.mirando.tres = [id]; e.mirando.porQue = {}; b.acciones.push({ tipo: "tres", ids: [id] }); }
  b.acciones.push({ tipo: "activo", id });
  subir(e, 4);
  e.propuestas[4] = "abierta";
  b.di("toca_ver", { creditos: e.cuenta ? ctx.creditos ?? null : null });
  abrir(e, b, { tipo: "propuesta", peldano: 4, id } as PreguntaAbierta, [{ id: `ver:${id}`, texto: "Ver este depto", valor: "si" }]);
}
/** La razón de `elegirTres`, en palabras (punto 5). «distinto» dice en qué es distinto. Lo que dice se mide entre SUS 3, no se copia de
 *  la etiqueta: «pide_menos» es el que menos pide de los que quedaban después del primero, y puede no ser el que menos pide de los 3. */
function razonTres(e: EstadoConversacion, ctx: Ctx, cs: readonly Candidato[], c: Candidato): string | null {
  const pq: PorQue | undefined = e.mirando.porQue?.[c.id];
  const otros = cs.filter((x) => x.id !== c.id);
  const plazo = e.tope?.plazo ?? 30;
  const n = cs.length === 3 ? "los 3" : `estos ${cs.length}`;
  // «¿Por qué el 1?» (05-dic-2026, pasada de Fabrizio, punto 7): la razón con su cifra si la persona la ve (con cuenta).
  const cap = capRate(c, ctx.uf);
  const cifraRinde = e.cuenta && cap != null ? ` (${pct(Math.round(cap * 1000) / 10)} al año, antes de gastos)` : "";
  if (pq === "rinde") return `${otros.every((x) => (capRate(x, ctx.uf) ?? -1) < (cap ?? -1)) ? `es el que más rinde por arriendo de ${n}` : "es de los que más rinden por arriendo"}${cifraRinde}`;
  const f = c.flujo[plazo];
  // La cifra solo con cuenta: sin cuenta, la tarjeta la muestra borrosa.
  const cifra = e.cuenta && f != null ? (f >= 0 ? ` (te deja $${miles(f)} al mes)` : ` (pones $${miles(-f)} al mes)`) : "";
  // «Deja» solo con el flujo positivo y «pide» solo con el negativo (tanda 2 del banco, punto 4): «de los que menos te piden (te deja $25.000)» se contradecía.
  if (pq === "pide_menos") { const unico = otros.every((x) => (x.flujo[plazo] ?? -Infinity) < (f ?? -Infinity)); const deja = f != null && f >= 0; return `${unico ? (deja ? `es el que más te deja al mes de ${n}` : `es con el que menos pones al mes de ${n}`) : deja ? "es de los que más te dejan al mes" : "es de los que menos te hacen poner al mes"}${e.cuenta && f != null ? ` ($${miles(Math.abs(f))} al mes)` : ""}`; }
  if (pq === "distinto" && otros.length) return otros.every((x) => x.comuna !== c.comuna) ? `está en ${c.comuna}, otra comuna que los otros${otros.length === 2 ? " dos" : ""}` : `es de ${PLANTILLA_TIPO(c.dormitorios)}, otro tamaño que los otros`;
  if (pq === "previo") return "ya lo habías mirado";
  if (cs.length === 1) return "es el que mejor calza con lo que buscas";
  if (pq === "otro") return "tiene el mejor puntaje de los que quedaban";
  // Sus 3 sin la razón con que se eligieron (los dejó la persona, no `elegirTres`): una razón que se cumpla entre sus 3, o ninguna. Antes
  // decía «el mejor puntaje de los que quedaban» de cualquiera, también del que más rinde (tanda 2 del banco, MG-54).
  if (otros.length && otros.every((x) => (capRate(x, ctx.uf) ?? -1) < (cap ?? -1))) return `es el que más rinde por arriendo de ${n}${cifraRinde}`;
  if (f != null && otros.length && otros.every((x) => (x.flujo[plazo] ?? -Infinity) < f)) return `${f >= 0 ? "es el que más te deja al mes" : "es en el que pones menos al mes"} de ${n}${cifra}`;
  if (otros.length && otros.every((x) => x.comuna !== c.comuna)) return `está en ${c.comuna}, otra comuna que los otros${otros.length === 2 ? " dos" : ""}`;
  return null;
}
/** «¿Cuál de estos rinde más?» (tanda 2 del banco, MG-54): la cifra del elegido contra la de los otros dos, en vez de una razón de por qué
 *  se eligió. El dinero y lo que rinde, solo con cuenta (sin cuenta, la tarjeta los muestra borrosos); el precio y los m², siempre. */
function comparaCriterio(e: EstadoConversacion, ctx: Ctx, cs: readonly Candidato[], c: Candidato, k: CriterioTres, plazo: NonNullable<EstadoConversacion["tope"]>["plazo"] | 30): string | null {
  const otros = cs.map((x, i) => ({ x, n: i + 1 })).filter((o) => o.x.id !== c.id);
  if (!otros.length) return null;
  const p1 = (v: number) => pct(Math.round(v * 1000) / 10);
  if (k === "rinde") {
    const cap = capRate(c, ctx.uf);
    if (!e.cuenta || cap == null || otros.some((o) => capRate(o.x, ctx.uf) == null)) return null;
    return `rinde ${p1(cap)} al año, antes de gastos, contra ${otros.map((o) => `${p1(capRate(o.x, ctx.uf)!)} del ${o.n}`).join(" y ")}`;
  }
  if (k === "flujo") {
    if (!e.cuenta || otros.some((o) => o.x.flujo[plazo] == null)) return null;
    return `${otros.map((o) => { const f = o.x.flujo[plazo]!; return `en el ${o.n} ${f >= 0 ? "te deja" : "pones"} $${miles(f)}`; }).join(" y ")} al mes`;
  }
  if (k === "precio") return `los otros cuestan ${otros.map((o) => `UF ${miles(o.x.precioUF)} el ${o.n}`).join(" y ")}`;
  if (otros.some((o) => o.x.m2 == null)) return null;
  return `los otros tienen ${otros.map((o) => `${miles(o.x.m2!)} m² el ${o.n}`).join(" y ")}`;
}
const PLANTILLA_TIPO = (d: number) => (d <= 0 ? "un estudio" : `${d} ${d === 1 ? "dormitorio" : "dormitorios"}`);
/** «Háblame del 1», «cuál tiene mejor flujo» (punto 5 del 04-dic-2026): lo que la TARJETA le muestra a esa persona —comuna, metro,
 *  tipología, m², precio; arriendo y flujo solo con cuenta, que es cuando los ve— y por qué lo eligió. Termina con «Ver este depto» a la
 *  vista y su tarjeta activa. Nunca «no tengo ese detalle»: lo que la tarjeta no muestra, no se dice. */
function hablarDeTres(e: EstadoConversacion, b: B, ctx: Ctx, s: { n: number } | { criterio: CriterioTres }) {
  const cs = susTres(e, ctx);
  const plazo = e.tope?.plazo ?? 30;
  let c: Candidato | undefined;
  let lead = "";
  let razonDada: string | null = null;
  let cmpDada: string | null = null;
  let sinRazon = false;
  if ("n" in s) c = cs[s.n - 1];
  else {
    // «¿Cuál me recomiendas?»: el recomendado, con el criterio y los límites de los 3 (segunda pasada, regla 3); antes, el mejor puntaje.
    const r = s.criterio === "recomienda" ? recomendado(e, ctx) : null;
    if (s.criterio === "recomienda" && (!r || r.n == null)) { recomendar(e, b, ctx); return; }
    const val = (x: Candidato): number => s.criterio === "flujo" ? x.flujo[plazo] ?? -Infinity : s.criterio === "precio" ? -x.precioUF : s.criterio === "rinde" ? capRate(x, ctx.uf) ?? -Infinity : x.m2 ?? -Infinity;
    c = r ? cs[r.n! - 1] : [...cs].sort((x, y) => val(y) - val(x))[0];
    if (c) {
      // «Deja» solo con el flujo positivo (tanda 2 del banco, punto 4): si en los 3 se pone plata, «en el que pones menos al mes».
      const fl = c.flujo[plazo];
      const sup = s.criterio === "flujo" ? (fl != null && fl >= 0 ? "el que más te deja al mes" : "en el que pones menos al mes") : s.criterio === "precio" ? "el más barato" : s.criterio === "rinde" ? "el que más rinde por arriendo" : "el más grande";
      lead = r ? `Si tuviera que quedarme con uno, sería ${refTres(cs, c.id, e.mirando.lugar)}` : `De tus 3, ${sup} es ${refTres(cs, c.id, e.mirando.lugar)}`;
    }
    if (r && c) razonDada = r.razon;
    else if (c) { cmpDada = comparaCriterio(e, ctx, cs, c, s.criterio, plazo); sinRazon = true; }
  }
  if (!c) { b.di("tres_cual", { n: cs.length }); abrir(e, b, null, cs.map((x, i) => ({ id: `tres:hablar:${i + 1}`, texto: `El ${i + 1}` }))); return; }
  const visible = e.cuenta;
  b.acciones.push({ tipo: "activo", id: c.id });
  b.di("tres_detalle", {
    lead, ref: "n" in s ? `el ${s.n}` : refTres(cs, c.id, e.mirando.lugar), conCodigo: nombreConCodigo(c, ctx), donde: dondeQueda(c, e.mirando.lugar, `${lead ?? ""} ${"n" in s ? "" : refTres(cs, c.id, e.mirando.lugar)}`),
    tipologia: PLANTILLA_TIPO(c.dormitorios), m2: c.m2, precio: c.precioUF,
    arriendo: visible ? c.arriendo : null, flujo: visible ? c.flujo[plazo] ?? null : null, razon: sinRazon ? null : razonDada ?? razonTres(e, ctx, cs, c), cmp: cmpDada,
  });
  subir(e, Math.max(3, e.peldano) as Peldano);
  b.di("dos_puertas");
  abrir(e, b, { tipo: "propuesta", peldano: 4, id: c.id }, puertas(e, ctx, c.id));
  e.propuestas[4] = "abierta";
}
/** LAS DOS PUERTAS DE UN DEPTO (04-dic-2026, lámina 07c): «Ver este depto» (lo que cuesta, con lo que le queda) e «Invertir con Franco»
 *  (sin costo: firma la orden). Las dos, del mismo depto, sin empujar ninguna. Lo fija el tier FRANCO-BASE §10. */
function puertas(e: EstadoConversacion, ctx: Ctx, id: string): Opcion[] {
  return [{ id: `ver:${id}`, texto: VER_ESTE_DEPTO, valor: "si", nota: notaVer({ cuenta: e.cuenta, creditos: ctx.creditos }) }, { id: `avanzar:${id}`, texto: INVERTIR_CON_FRANCO, nota: NOTA_INVERTIR }];
}
const opcionesInvertir = (id: string): Opcion[] => [{ id: `avanzar:${id}`, texto: INVERTIR_CON_FRANCO, valor: "si", nota: NOTA_INVERTIR }, { id: "no", texto: "Seguir mirando", valor: "no" }];
/** «Quiero invertir en el 2», «lo quiero», «cómo lo compro» (las dos puertas): la puerta 2 con su botón; nunca la abre sola. El depto: el
 *  que nombró de sus 3, el propuesto, el abierto o el único. Devuelve false si no hay depto del que hablar (entonces es una duda). */
function quiereInvertir(e: EstadoConversacion, b: B, ctx: Ctx, n?: number, idDado?: string): boolean {
  const cs = susTres(e, ctx);
  const pa = e.preguntaAbierta;
  const id = idDado ?? (n != null ? cs[n - 1]?.id : (pa?.tipo === "propuesta" ? pa.id : undefined) ?? e.mirando.deptoAbierto ?? (cs.length === 1 ? cs[0].id : undefined));
  if (!id || !ctx.universo.some((x) => x.id === id)) return false;
  b.di("ofrece_invertir", { ref: refAbierto(e, ctx, id) });
  subir(e, 5);
  e.propuestas[5] = "abierta";
  abrir(e, b, { tipo: "propuesta", peldano: 5, id }, opcionesInvertir(id));
  return true;
}
/** Firmó desde la hoja de «Invertir con Franco» (lámina B): Franco lo dice en una línea, con lo que pasó con Mis deptos. */
// Cerró la hoja de la cuenta sin crearla (05-dic-2026, encargo de Fabrizio «el evento que falta»): Franco lo dice en una línea y deja
// las dos salidas, «Crear mi cuenta» (vuelve a la misma hoja: la del depto, la de invertir o la del aviso) y «Seguir mirando».
// Con la cuenta ya creada no dice nada.
function cerroCuenta(e: EstadoConversacion, b: B, ev: { id?: string; motivo?: MotivoHojaCuenta }): boolean {
  if (e.cuenta) return false;
  const motivo: MotivoHojaCuenta = ev.motivo ?? (ev.id ? "ver" : "aviso");
  const crear = ev.id && motivo !== "aviso" ? `cuenta:${motivo === "invertir" ? "firma" : "ver"}:${ev.id}` : "cuenta:aviso";
  b.di("cerro_cuenta", { motivo });
  abrir(e, b, null, [{ id: crear, texto: "Crear mi cuenta" }, { id: "seguir", texto: "Seguir mirando" }]);
  return true;
}

function firmo(e: EstadoConversacion, b: B, ctx: Ctx, ev: { id?: string; sumado?: SumadoFirma }) {
  const id = ev.id ?? e.mirando.deptoAbierto ?? undefined;
  e.propuestas[5] = "si";
  if (id && ev.sumado !== "maximo") e.mirando.firmados = Array.from(new Set([...(e.mirando.firmados ?? []), id])).slice(-20);
  b.di("listo_mis_deptos", { ref: id && ctx.universo.some((x) => x.id === id) ? refAbierto(e, ctx, id) : null, sumado: ev.sumado ?? null });
  abrir(e, b, null);
}
/** «¿POR QUÉ ESE?», «¿por qué esos 3?» (segunda prueba de Fabrizio, 04-dic-2026, puntos 1 y 2): Franco siempre puede explicar lo que él
 *  mismo acaba de proponer, y lo explica el código con la misma razón y los datos de la selección: nunca el modelo, nunca «dejé tu
 *  pregunta anotada». La pregunta abierta y sus opciones quedan como estaban. Devuelve false si no había nada propuesto (entonces es una
 *  duda como cualquier otra). Lo fija el tier FRANCO-BASE (§2 P16 y el invariante «lo propio se explica»). */
function explicar(e: EstadoConversacion, b: B, ctx: Ctx, que: "uno" | "tres", n?: number): boolean {
  const pa = e.preguntaAbierta;
  const ops = e.opciones;
  const cs = susTres(e, ctx);
  const peldano = pa?.tipo === "propuesta" ? pa.peldano : null;
  if (peldano === 3) {
    const z = verZona(e, ctx), el = elegidosDe(e, ctx);
    if (el.length < UMBRAL_POCOS) return false;
    b.di("explica_tres_antes", { n: nDe(z), alcanzan: z.leAlcanzan != null, razones: el.map((x) => razonCorta(x.porQue, x.c, el.map((y) => y.c), e.tope?.plazo ?? 30)) });
    abrir(e, b, pa, ops);
    return true;
  }
  // «¿Por qué el 1?» (lámina 07c): el que nombró de sus 3.
  const idN = n != null ? cs[n - 1]?.id : undefined;
  const idPa = idN ?? (peldano === 4 ? (pa as { id?: string }).id : peldano === 5 ? (pa as { id?: string }).id ?? e.mirando.deptoAbierto ?? undefined : undefined);
  if (cs.length > 1 && (que === "tres" || !idPa)) {
    const z = verZona(e, ctx);
    b.di("explica_tres", { n: cs.length, total: nDe(z) > cs.length ? nDe(z) : null, alcanzan: z.leAlcanzan != null, razones: razonesDeTres(e, ctx) });
    abrir(e, b, pa, ops);
    return true;
  }
  const id = idPa ?? (cs.length === 1 ? cs[0].id : e.mirando.deptoAbierto ?? undefined);
  const c = id ? ctx.universo.find((x) => x.id === id) : undefined;
  if (!c) return false;
  let total: number | null = null;
  const razonesCon = (ee: EstadoConversacion): string[] => {
    if (cs.length > 1 && e.mirando.tres.includes(c.id)) { const r = razonTres(ee, ctx, cs, c); return r ? [r] : []; }
    const z = verZona(e, ctx);
    const pool = z.mostrados.some((x) => x.id === c.id) ? z.mostrados : [c];
    if (pool.length > 1) total = pool.length;
    const r = razonesEntre(ee, ctx, pool, c);
    return r.length ? r : [`cuesta UF ${miles(c.precioUF)}`];
  };
  const razones = razonesCon(e);
  // Sin cuenta, la razón que tiene cifra dice dónde verla (la tarjeta la muestra borrosa): la misma razón con cuenta traería la cifra.
  const sinCifra = !e.cuenta && razonesCon({ ...e, cuenta: true }).join("|") !== razones.join("|");
  // Con el depto abierto (peldaño 5), la misma pregunta de antes. Si no, las dos puertas de ESE depto (lámina 07c): explicarlo es
  // recomendarlo.
  const abierto = peldano === 5 && !idN;
  b.di("explica_uno", { ref: refAbierto(e, ctx, c.id), razones, total, alcanzan: !!e.tope, sinCifra, cierre: abierto && !e.ofrecido?.[`invertir:${c.id}`] ? "¿Quieres invertir en este con Franco?" : "" });
  if (abierto) { abrir(e, b, pa, ops); return true; }
  // Dijo que no a ese depto (Familia 1): la explicación va sola, sin volver a ofrecer sus dos puertas.
  if (rechazado(e, c.id)) { abrir(e, b, null, [{ id: "seguir", texto: "Seguir mirando" }]); return true; }
  b.di("dos_puertas");
  subir(e, Math.max(4, e.peldano) as Peldano);
  e.propuestas[4] = "abierta";
  abrir(e, b, { tipo: "propuesta", peldano: 4, id: c.id }, puertas(e, ctx, c.id));
  return true;
}
/** «Muéstrame todos», «quiero verlos todos» (punto 3 del 04-dic-2026): lo mismo que el botón «Verlos todos en el mapa». Pedir ver nunca
 *  se niega, y no pasa por el modelo. */
/** «Muéstrame todos» dicho (punto 5, 05-dic-2026): quita el filtro de dormitorios; si los quiere, los repite («todos los de 2 dormitorios»). */
function verTodos(e: EstadoConversacion, b: B, ctx: Ctx) {
  // «TODOS» ES EL GRUPO QUE SIGUE (tanda 7, punto 5): con 3 de los 15 que le alcanzan a la vista, son los 15 (P16); si ya están a la vista
  // todos los que le alcanzan, son todos los que convienen, en color («todos esos» tras «convienen 6 y te alcanzan 3»).
  if (e.tope && !e.mirando.filtro.dormitorios) { const z = verZona(e, ctx); if (z.leAlcanzan != null && e.mirando.tres.length >= z.leAlcanzan && z.convienen > z.leAlcanzan) { lente(e, b, ctx, true); return; } }
  if (e.mirando.filtro.dormitorios) { const { dormitorios: _sin, ...resto } = e.mirando.filtro; void _sin; e.mirando.filtro = resto; e.mirando.filtroFuente = "dicho"; }
  opcion(e, b, ctx, "tres:mapa");
}
/** «Muéstrame todo», «saca la zona» (punto 4): lo mismo que «Volver al mapa». Con un filtro en la frase, el filtro en todo el mapa. */
function salirDeZona(e: EstadoConversacion, b: B, ctx: Ctx, c: Clasificacion) {
  irALugar(e, null, "dicho");
  abrir(e, b, null);
  if (c.filtro) {
    e.mirando.filtro = { ...c.filtro }; e.mirando.filtroFuente = "dicho";
    if (mostrar(e, b, ctx, { filtrado: true })) pasoLibre(e, b, ctx, false);
    return;
  }
  e.mirando.filtro = {}; e.mirando.filtroFuente = null;
  b.acciones.push({ tipo: "volver" });
  b.di("volver_mapa", { n: verZona(e, ctx).convienen, tope: !!e.tope });
  abrir(e, b, null, e.tope ? OPC_DONDE_ALCANZA : [{ id: "pedir_estacion", texto: "Cerca del metro" }, { id: "elegir_mapa", texto: "Elegir en el mapa" }]);
}
function avanzar(e: EstadoConversacion, b: B, ctx: Ctx, depto: { id: string; nuevo: boolean }) {
  e.mirando.deptoAbierto = depto.id;
  subir(e, 5);
  e.propuestas[5] = "si";
  if (!e.tope) { e.mirando.invertirPendiente = { id: depto.id, nuevo: depto.nuevo }; b.di("avanzar_falta_perfil"); pedir(e, b, !tiene(e, "renta") ? "renta" : "pie"); return; }
  e.mirando.invertirPendiente = null;
  if (depto.nuevo) { b.di("consentimiento"); abrir(e, b, { tipo: "consentimiento" }, SI_NO("Sí, regístrame", "Ahora no")); return; }
  b.di("avanzar_usado", { cuenta: e.cuenta });
  b.acciones.push({ tipo: "hoja", hoja: "firma", id: depto.id });
  // Sin cuenta, la hoja de la cuenta va primero; si la cierra, el chat no queda mudo (BUG del 04-dic-2026): «Crear mi cuenta» la vuelve
  // a abrir y «Seguir mirando» es el no.
  if (!e.cuenta) abrir(e, b, { tipo: "propuesta", peldano: 5, id: depto.id }, [{ id: `cuenta:firma:${depto.id}`, texto: "Crear mi cuenta" }, { id: "no", texto: "Seguir mirando", valor: "no" }]);
  else abrir(e, b, null);
  void ctx;
}

function opcion(e: EstadoConversacion, b: B, ctx: Ctx, id: string) {
  const [tipo, a, x] = id.split(":");
  if (id === "si" || id === "no") { siNo(e, b, ctx, id === "si"); return; }
  // «Seguir con las preguntas» (vara estricta): vuelve la pregunta del guion que quedó pendiente, con sus botones.
  if (id === OPC_SEGUIR_GUION.id) {
    const pa = e.preguntaAbierta;
    // Con el pie en cero (ya dijo que no tiene), no se le pregunta cuánto tiene hoy (ronda 8, sin-pie; §18).
    if (pa?.tipo === "dato" && pa.clave === "pie" && tiene(e, "pie") && (valorDe<number>(e, "pie") ?? 0) <= 0) { b.di("sin_pie_despues"); abrir(e, b, pa, [], "pie"); return; }
    if (pa?.tipo === "dato") { e.modo = "guion"; b.di("guion", { clave: pa.clave }); abrir(e, b, pa, OPC_GUION[pa.clave] ?? [], MONTOS.has(pa.clave) ? pa.clave : null); return; }
    e.modo = "guion"; pasoGuion(e, b, ctx); return;
  }
  const op = e.opciones.find((o) => o.id === id);
  if (tipo === "g" || tipo === "t") {
    const k = a as ClaveDato;
    if (k === "tipoRenta") aplicarDatos(e, b, { datos: { tipoRenta: x as TipoRenta } }, "opcion");
    else if (k === "aporte") aplicarDatos(e, b, { datos: { aporteCLP: Number(x) } }, "opcion");
    else {
      setDato(e, k, x, "opcion");
      if (k === "experiencia") b.di("acuse_experiencia", { primera: x === "primera" });
      if (k === "financiamiento" && x === "nose") b.di("acuse_financiamiento_nose");
    }
    abrir(e, b, null);
    const cambio = tarjetaSiCambia(e, b, ctx);
    if (e.modo === "guion") pasoGuion(e, b, ctx); else pasoLibre(e, b, ctx, cambio);
    return;
  }
  if (id === OPC_CAMBIAR_PERFIL.id) { cambiarPerfil(e, b); return; }
  if (id === "lente:dentro") { lente(e, b, ctx, false); return; }
  if (id === "lente:fuera") { lente(e, b, ctx, true); return; }
  // «Dos comunas» (tanda 7, punto 1): con cuál compara la zona que mira, con las más cercanas como botones; tocar una las pone lado a lado.
  if (id === OPC_DOS_COMUNAS.id) {
    const actual = e.mirando.lugar;
    const vecinas = actual ? cercanas(actual).slice(0, 3) : [];
    if (!actual || !vecinas.length) { b.di("cuales_zonas"); abrir(e, b, null); return; }
    b.di("con_cual_zona", { donde: actual.nombre });
    abrir(e, b, null, vecinas.map((l) => ({ id: `cmpz:${l.nombre}`, texto: l.nombre })));
    return;
  }
  // «Abrir la comparación» en el bloque de dos comunas guardado en el hilo (tanda 8): vuelve a encuadrar las dos en el mapa.
  if (tipo === OPC_ABRIR_ZONAS) {
    const ls = id.slice(OPC_ABRIR_ZONAS.length + 1).split("|").map((z) => buscarLugar(z.startsWith("e~") ? `metro ${z.slice(2)}` : z.slice(2))?.lugar).filter((l): l is Lugar => !!l);
    if (ls.length === 2) { compararZonas(e, b, ctx, ls, {}, null, true); return; }
  }
  if (tipo === "cmpz") {
    const actual = e.mirando.lugar;
    const otro = buscarLugar(id.slice(5))?.lugar;
    if (actual && otro && otro.nombre !== actual.nombre) { compararZonas(e, b, ctx, [actual, otro], {}, null); return; }
  }
  if (id === "cambiar:pie" || id === "cambiar:renta") { const k = a as "pie" | "renta"; b.di("cambiar_dato", { clave: k }); abrir(e, b, { tipo: "dato", clave: k }, [], k); return; }
  if (id === "filtro:quitar") { e.mirando.filtro = {}; e.mirando.filtroFuente = "opcion"; abrir(e, b, null); if (mostrar(e, b, ctx)) pasoLibre(e, b, ctx, false); return; }
  if (tipo === "donde_alcanza") { irALugar(e, null, "opcion"); abrir(e, b, null); if (mostrar(e, b, ctx)) pasoLibre(e, b, ctx, false); return; }
  if (id === "pie:otro") { b.di("pedir_pie_otro"); abrir(e, b, { tipo: "dato", clave: "pie" }, [], "pie"); return; }
  if (tipo === "dorm") { e.mirando.filtro = { ...e.mirando.filtro, dormitorios: [Number(a)] }; e.mirando.filtroFuente = "opcion"; abrir(e, b, null); if (mostrar(e, b, ctx, { filtrado: true })) pasoLibre(e, b, ctx, false); return; }
  if (tipo === "filtro") {
    abrir(e, b, null);
    if (a === "solos") { e.mirando.filtro = { ...e.mirando.filtro, solos: true }; if (mostrar(e, b, ctx, { filtrado: true })) pasoLibre(e, b, ctx, false); return; }
    if (a === "dormitorios") { const ds = dormitoriosParaAfinar(verZona(e, ctx)); b.di("ofrecer_afinar"); abrir(e, b, { tipo: "afinar" }, (ds.length ? ds : [1, 2]).map((d) => ({ id: `dorm:${d}`, texto: cap1(DORM_TXT(d, 1)) }))); return; }
    b.di("ofrecer_filtros"); abrir(e, b, { tipo: "afinar" }, OPC_FILTROS); return;
  }
  if (tipo === "lugar") { e.alternativasPropuestas.push(a); if (op?.valor === "si" && e.preguntaAbierta?.tipo === "alternativa") { siNo(e, b, ctx, true); return; } irALugar(e, a, "opcion"); abrir(e, b, null); if (mostrar(e, b, ctx)) pasoLibre(e, b, ctx, false); return; }
  if (tipo === "donde_conviene") { irALugar(e, null, "opcion"); setDato(e, "donde", "todas", "opcion"); abrir(e, b, null); if (mostrar(e, b, ctx)) pasoLibre(e, b, ctx, false); return; }
  if (tipo === "elegir_mapa") { if (e.modo === "guion") setDato(e, "donde", "mapa", "opcion"); b.di("donde_mapa", { sinTope: sinTopeUtil(e) }); abrir(e, b, null); e.modo = "libre"; return; }
  if (tipo === "pedir_estacion") { b.di("pedir_estacion"); abrir(e, b, { tipo: "dato", clave: "donde" }); return; }
  if (id === "ciudad") { salirDeZona(e, b, ctx, {} as Clasificacion); return; }
  // «Verlos todos en el mapa» (revisión visual del 05-dic-2026): «Claro, sigo cuando me digas.» no decía qué hacer con el mapa.
  if (tipo === "tres" && a === "mapa") { e.propuestas[3] = "no"; e.calla = true; abrir(e, b, null); mostrar(e, b, ctx); b.di("seguir_mirando"); return; }
  if (id === "alcance:mirar") { alcance(e, b, ctx, false); return; }
  // «¿Cuál me recomiendas?» (segunda pasada, regla 2): lo pidió.
  if (id === "recomienda") { abrir(e, b, null); recomendar(e, b, ctx); return; }
  if (tipo === "nuevos") {
    if (a) irALugar(e, a, "opcion");
    const l = a ? e.mirando.lugar : null;
    const n = (ctx.nuevos ?? []).filter((c) => !l || enLugar(c, l)).length;
    abrir(e, b, null);
    b.acciones.push({ tipo: "mostrar_nuevos", lugar: l ? { tipo: l.tipo, nombre: l.nombre, lat: l.lat, lng: l.lng, radioM: l.tipo === "estacion" ? RADIO_ESTACION_M : null } : null, n });
    b.di("nuevos_mostrados", { n });
    return;
  }
  // Escribió «Ver este depto» tal cual (la pantalla intercepta el botón y abre el depto ella): igual, lo toca la persona.
  if (tipo === "ver") { tocaVer(e, b, ctx, a); return; }
  if (tipo === "tres" && a === "hablar") {
    const tq = (id.split(":")[3] ?? "").split(",").filter((t): t is TemaDepto => TEMAS_DEPTO.has(t));
    if (tq.length) { const c = susTres(e, ctx)[Number(x) - 1]; if (c && responderDepto(e, b, ctx, { id: c.id, n: Number(x), temas: tq })) return; }
    hablarDeTres(e, b, ctx, { n: Number(x) }); return;
  }
  if (tipo === "avanzar") { avanzar(e, b, ctx, { id: a, nuevo: false }); return; }
  if (tipo === "aviso") { e.preguntaAbierta = { tipo: "aviso" }; siNo(e, b, ctx, a === "si"); return; }
  // «Crear mi cuenta» (la pantalla lo intercepta y abre la hoja; escrito tal cual, llega acá): la misma hoja otra vez.
  if (tipo === "cuenta") {
    if (a === "firma" && x) { avanzar(e, b, ctx, { id: x, nuevo: false }); return; }
    if (a === "ver" && x) { tocaVer(e, b, ctx, x); return; }
    b.di("hoja_cuenta"); b.acciones.push({ tipo: "hoja", hoja: "cuenta" }); abrir(e, b, null, OPC_CUENTA_AVISO); return;
  }
  // «Seguir mirando» (ronda 10, apurado y barrio): «Bueno. Cuando quieras seguimos.» lo dejaba sin saber qué hacer; ahora, cómo sigue.
  if (id === "seguir") { delete e.propuestas[5]; e.calla = true; e.ofrecido = { ...(e.ofrecido ?? {}), "cuenta:seguir": "no" }; abrir(e, b, null); b.di("seguir_mirando"); return; }
  if (id === "mis_deptos") { b.di("tema_despues_firma"); abrir(e, b, null, OPC_TRAS_FIRMA); return; }
  if (tipo === "deudas") {
    if (a === "no") { aplicarDatos(e, b, { datos: { deudasCLP: 0 } }, "opcion"); abrir(e, b, null); const cambio = tarjetaSiCambia(e, b, ctx); sinAnotadoAntesDeTarjeta(b); pasoLibre(e, b, ctx, cambio); return; }
    b.di("pedir_deudas_monto"); abrir(e, b, { tipo: "dato", clave: "deudas" }, [], "deudas"); return;
  }
  if (tipo === "pie") { aplicarDatos(e, b, { datos: { pieUF: a === "UF" ? Number(x) : Math.round(Number(x) / ctx.uf) }, piePesos: a === "$", ...(a === "$" ? { pieCLP: Number(x) } : {}) }, "opcion"); abrir(e, b, null); const cambio = tarjetaSiCambia(e, b, ctx); sinAnotadoAntesDeTarjeta(b); pasoLibre(e, b, ctx, cambio); return; }
  if (tipo === "tope") { e.noAlDato = false; subir(e, 1); abrir(e, b, null); pasoLibre(e, b, ctx, false); return; }
  // Una opción desconocida: se trata como «sí» si lo es.
  if (op?.valor) { siNo(e, b, ctx, op.valor === "si"); return; }
  pasoLibre(e, b, ctx, false);
}

/** Los deptos de los que la persona puede estar hablando por su nombre («el de Cumming», «ese de Manuel Montt»): sus 3, el abierto y el
 *  propuesto (clientes simulados, ronda 3: «ese de Manuel Montt» movía el mapa a la estación en vez de hablar del depto). */
export function deptosEnPantalla(e: EstadoConversacion, ctx: Ctx): Array<{ id: string; nombres: string[]; precioUF: number }> {
  const pa = e.preguntaAbierta;
  const ids = Array.from(new Set([...e.mirando.tres, ...(e.mirando.deptoAbierto ? [e.mirando.deptoAbierto] : []), ...(pa?.tipo === "propuesta" && pa.id ? [pa.id] : [])]));
  return ids.map((id) => ctx.universo.find((c) => c.id === id)).filter((c): c is Candidato => !!c)
    .map((c) => ({ id: c.id, nombres: Array.from(new Set([nombreDelDepto(c), metroCercano(c.lat, c.lng)?.nombre ?? ""].filter(Boolean))), precioUF: c.precioUF }));
}
/** UNA RENTA O UN PIE FUERA DE RANGO (05-dic-2026, pasada de Fabrizio, punto 9): renta bajo $200.000 o sobre $50.000.000 al mes, o un pie
 *  de menos de UF 10 o de más de UF 20.000. Franco confirma antes de anotar («¿Son $4.000.000 al mes, líquido?»). */
export const RANGO_RENTA = { min: 200_000, max: 50_000_000 } as const;
export const RANGO_PIE_UF = { min: 10, max: 20_000 } as const;
function fueraDeRango(d: Clasificacion["datos"], e: EstadoConversacion): { clave: "renta" | "pie" | "deudas"; valor: number } | null {
  if (d.renta != null && (d.renta < RANGO_RENTA.min || d.renta > RANGO_RENTA.max)) return { clave: "renta", valor: d.renta };
  if (d.pieUF != null && d.pieUF > 0 && (d.pieUF < RANGO_PIE_UF.min || d.pieUF > RANGO_PIE_UF.max)) return { clave: "pie", valor: d.pieUF };
  // DEUDA IMPOSIBLE (06-dic-2026, pasada de Fabrizio): con renta de $2.400.000, «$25.000.000 de deudas al mes» quedaba «Anotado». Una deuda
  // al mes mayor que la renta (con la de quien complementa) se pregunta una vez: ¿es lo que paga al mes o lo que debe en total?
  const rentaTotal = (d.renta ?? valorDe<number>(e, "renta") ?? 0) + (d.renta2 ?? valorDe<number>(e, "renta2") ?? 0);
  if (d.deudasCLP != null && d.deudasCLP > 0 && rentaTotal > 0 && d.deudasCLP > rentaTotal) return { clave: "deudas", valor: d.deudasCLP };
  return null;
}
/** La respuesta escrita a «¿al mes o en total?» de la deuda imposible. Null si no dice cuál. */
function deudaAlMes(texto: string): boolean | null {
  const t = texto.toLowerCase().normalize("NFD").replace(/[^a-z0-9 ]/g, " ");
  const total = /\b(total|debo|adeudo|lo que debo|saldo)\b/.test(t), mes = /\b(al mes|mensual\w*|cada mes|pago al mes|lo pago)\b/.test(t);
  return total === mes ? null : mes;
}
function dicho(e: EstadoConversacion, b: B, ctx: Ctx, texto: string) {
  // «Es lo que debo en total» / «al mes» a la pregunta de la deuda imposible: contesta los botones.
  const paD = e.preguntaAbierta;
  if (paD?.tipo === "confirmar" && paD.rango && paD.clave === "deudas") { const m = deudaAlMes(texto); if (m != null) { siNo(e, b, ctx, m); return; } }
  const reglas = clasificar(texto, e, ctx.uf, deptosEnPantalla(e, ctx));
  let c = ctx.ficha ? clasificacionDeFicha(ctx.ficha, reglas, e, ctx.uf, texto) : reglas;
  // Lo fuera de rango no se anota todavía: lo demás de la frase sí, y después la pregunta de confirmación.
  const rango = fueraDeRango(c.datos, e);
  if (rango) { const datos = { ...c.datos }; delete datos[rango.clave === "pie" ? "pieUF" : rango.clave === "deudas" ? "deudasCLP" : "renta"]; c = { ...c, datos }; }
  // UNA OFERTA DE SÍ O NO SOLO SE ACEPTA CON UNA AFIRMACIÓN CORTA (tanda 6, B2, grave: con «¿Te lo muestro?» pendiente, «Muéstrame en metro
  // moneda» se tomó como un sí y mostró Inés de Suárez). Una frase con contenido propio (un lugar, un filtro, una pregunta, un dato) se
  // lee completa y la oferta se descarta: ni la acepta ni vuelve a preguntarla después.
  // «¿Por qué ese?» o «¿cuántos metros tiene?» preguntan por la oferta misma (el depto ofrecido): se contestan y la oferta sigue abierta
  // (C5, P37 y K35 de FRANCO-BASE). `sobreDepto` no cuenta como contenido propio.
  if (e.preguntaAbierta && OFERTAS.has(e.preguntaAbierta.tipo) && !c.porQue && !c.cualDepto) {
    const contenido = !!(c.lugar || c.lugarFuera || c.filtro || c.barrio || c.duda || Object.keys(c.datos).length || c.temas?.length || c.pideTope || c.pideTres || c.comparaZonas || c.preguntaZona || c.quitarFiltros || c.verTodos || c.lente);
    if (contenido) { delete c.si; delete c.no; e.preguntaAbierta = null; e.opciones = []; b.descarto = true; }
    else if (c.si && !esAfirmacionCorta(texto)) delete c.si;
  }
  if (c.temas?.includes("pesos")) b.datosTema.pesos = montosEnPesos(e, ctx.uf, texto);
  if (c.temas?.includes("mis_datos")) { const pt = perfilTope(e); b.datosTema.mis_datos = { renta: pt.rentaCLP ?? null, pie: pt.pieUF ?? null, edad: pt.edad ?? null, deudas: pt.deudasCLP ?? null, tope: e.tope?.uf ?? null, plazo: e.tope?.plazo ?? null }; }
  if (c.temas?.includes("precio_ver")) b.datosTema.precio_ver = { cuenta: e.cuenta, creditos: typeof ctx.creditos === "number" ? ctx.creditos : null };
  b.clasificacion = c;
  if (sobreZonas(e, b, c, texto)) return;
  if (c.opcion) { opcion(e, b, ctx, c.opcion.id); return; }
  // «Comparar» a secas con una zona a la vista (tanda 7, punto 1): qué compara, con dos botones.
  if (c.queComparar) { b.di("que_comparar"); abrir(e, b, null, [{ ...OPC_DOS_DEPTOS }, { ...OPC_DOS_COMUNAS }]); return; }
  if (c.quitarFiltros) { limpiarFiltros(e, b, ctx); return; }
  if (c.cambiarPerfil) { cambiarPerfil(e, b); return; }
  // «Sin mi perfil, en Ñuñoa»: primero el lugar, después el lente (que vale para ese lugar).
  if (c.lente) { if (c.lugar) irALugar(e, c.lugar, "dicho"); lente(e, b, ctx, c.lente === "fuera"); return; }
  if (c.verLosN != null) { verLosN(e, b, ctx, c.verLosN); return; }
  const pideAlgo = !!(c.lugar || c.filtro || c.pideTope || c.pideTres || c.lugarFuera);
  // En el guion, nombrar un lugar cuando la pregunta es «¿Dónde buscamos?» es la respuesta; cualquier otro pedido lo saca del guion.
  const respondeDonde = e.modo === "guion" && e.preguntaAbierta?.tipo === "dato" && e.preguntaAbierta.clave === "donde" && !!c.lugar;
  if (e.modo === "guion" && pideAlgo && !respondeDonde) { e.modo = "libre"; b.salioPorPedido = true; }
  if (respondeDonde) setDato(e, "donde", c.lugar!.nombre, "dicho");
  const huboDatos = Object.keys(c.datos).length > 0;
  if (c.ambiguo) {
    b.di("aclarar_monto", { a: c.ambiguo.opciones[0].texto, b: c.ambiguo.opciones[1].texto, pieCero: !!c.ambiguo.pieCero });
    abrir(e, b, { tipo: "aclarar", clave: c.ambiguo.clave }, c.ambiguo.opciones);
    return;
  }
  // Repetir una cifra que Franco acaba de decir es un acuse (Familia 4): no cambia el perfil.
  if (c.eco != null && !huboDatos) b.di("acuse_eco", { valor: c.eco });
  b.previa = e.preguntaAbierta;
  // La negativa de la misma frase (tanda 3b, punto 3): lo que dice que no dará todavía no se vuelve a pedir, aunque traiga otro dato.
  const niega = (c.niega ?? []).filter((k) => !tiene(e, k));
  if (niega.length) { e.noDara = Array.from(new Set([...(e.noDara ?? []), ...niega])); if (huboDatos) e.modo = "libre"; }
  if (huboDatos) { aplicarDatos(e, b, c, "dicho", texto, ctx.uf); if (!pideAlgo) abrir(e, b, null); }
  if (rango) {
    b.di("confirmar_rango", { clave: rango.clave, valor: rango.valor });
    abrir(e, b, { tipo: "confirmar", clave: rango.clave, valor: rango.valor, rango: true }, rango.clave === "deudas"
      ? [{ id: "si", texto: "Lo pago al mes", valor: "si" }, { id: "no", texto: "Es lo que debo", valor: "no" }]
      : [{ id: "si", texto: "Sí", valor: "si" }, { id: "no", texto: "No, otro monto", valor: "no" }]);
    return;
  }
  const cambioTope = huboDatos ? tarjetaSiCambia(e, b, ctx) : false;
  if (huboDatos) sinAnotadoAntesDeTarjeta(b);
  e.infoSeguidas = c.duda && !huboDatos && !pideAlgo && !c.si && !c.no ? e.infoSeguidas + 1 : 0;

  // R1b · un barrio (corrección 2): el no primero y la salida (la estación más cercana y su comuna); si no lo conoce, dónde queda.
  if (c.barrio && !c.lugar) {
    if ("desconocido" in c.barrio) { b.di("no_conozco_lugar", { nombre: c.barrio.desconocido }); abrir(e, b, null, OPC_NO_UBICO); return; }
    const { barrio, estacion, comuna } = c.barrio;
    b.di("barrio", { barrio, estacion: estacion?.nombre ?? null, comuna: comuna?.nombre ?? null });
    abrir(e, b, null, [...(estacion ? [{ id: `lugar:${estacion.nombre}`, texto: `Cerca de ${estacion.nombre}` }] : []), ...(comuna ? [{ id: `lugar:${comuna.nombre}`, texto: `En ${comuna.nombre}` }] : []), ...(!estacion && !comuna ? OPC_NO_UBICO : [])]);
    return;
  }
  // R1 · fuera de cobertura.
  if (c.lugarFuera && !c.lugar) {
    b.di(c.lugarFuera.motivo === "otra_ciudad" ? "fuera_otra_ciudad" : "fuera_comuna", { nombre: c.lugarFuera.nombre });
    abrir(e, b, null, OPC_SALIDA);
    return;
  }
  // Un monto sin etiqueta que pisaría un dato ya dado (Familia 4): se confirma antes de cambiarlo.
  if (c.confirmar && !pideAlgo) {
    b.di("confirmar_dato", { dato: NOMBRE_DATO[c.confirmar.clave] ?? c.confirmar.clave, valor: valorTxt(c.confirmar.clave, c.confirmar.valor) });
    abrir(e, b, { tipo: "confirmar", clave: c.confirmar.clave, valor: c.confirmar.valor }, SI_NO("Sí", "No"));
    return;
  }
  // «¿QUÉ COMUNA ME RECOMIENDAS?» (tanda 5, punto 7): lo contesta el código, no la duda.
  if (!pideAlgo && esComunaRecomienda(texto) && comunaRecomienda(e, b, ctx)) return;
  // Lo que Franco sabe de un depto (Familia 2): lo contesta el código con los datos de su tarjeta.
  if (c.porQueTres && porQueDeTres(e, b, ctx, c.porQueTres)) return;
  if (c.sobreDepto) { temas(b, c.temas); if (responderDepto(e, b, ctx, c.sobreDepto)) return; }
  if (c.porQue && explicar(e, b, ctx, c.porQue, c.porQueN)) return;
  if (c.invertir && quiereInvertir(e, b, ctx, c.invertir.n)) return;
  if (c.verTodos) { verTodos(e, b, ctx); return; }
  if (c.sobreTres) {
    hablarDeTres(e, b, ctx, c.sobreTres);
    // Con un porqué sobre ese depto (lectura › PREGUNTA_SOBRE_UNO), la duda lo contesta después de mostrarlo.
    if (c.duda) { const i = b.partes.findIndex((x) => x.p === "tres_detalle"); b.partes.splice(i < 0 ? b.partes.length : i + 1, 0, { p: "duda", pregunta: c.duda.texto, sobre: c.duda.sobre }); }
    return;
  }
  if (c.cualDepto || ((c.porQue === "uno" || c.invertir) && !e.mirando.tres.length && !e.mirando.deptoAbierto && !b.partes.some((x) => PASO.has(x.p)))) { cualDepto(e, b, ctx, c.cualDepto ?? { tipo: c.invertir ? "invertir" : "porque" }); return; }
  if (c.masBarato) { elMasBarato(e, b, ctx); return; }
  if (c.recomienda) { recomendar(e, b, ctx); return; }
  // Lo que aparta al mes (ronda 10, sin-pie): en cuántos meses junta el pie con que le alcanza algo, con la UF de hoy.
  if (c.ahorroMes != null && c.ahorroMes > 0) {
    temas(b, c.temas);
    const m = tiene(e, "renta") ? pieMinimo(e, ctx) : null;
    const tiene0 = Math.max(0, valorDe<number>(e, "pie") ?? 0);
    if (m && m.uf > tiene0) {
      const falta = (m.uf - tiene0) * ctx.uf;
      b.di("ahorro_meses", { ahorro: c.ahorroMes, uf: m.uf, pesos: Math.round(falta / 100_000) * 100_000, meses: Math.ceil(falta / c.ahorroMes), conPie: tiene0 > 0 });
    } else b.di("ahorro_anio", { ahorro: c.ahorroMes, anio: c.ahorroMes * 12, sinRenta: !tiene(e, "renta") });
    if (!tiene(e, "renta")) { abrir(e, b, { tipo: "dato", clave: "renta" }, [], "renta"); return; }
    abrir(e, b, null, e.cuenta ? [] : [OPC_AVISAME]);
    return;
  }
  if (c.santiagoDuda && !c.lugar) { b.di("santiago_cual"); abrir(e, b, null, [{ id: "ciudad", texto: "Toda la ciudad" }, { id: "lugar:Santiago", texto: "Santiago Centro" }]); return; }
  if (c.comparaTres) { temas(b, c.temas); compararTres(e, b, ctx); return; }
  if (c.pidePieMinimo) { conCuantoPie(e, b, ctx); return; }
  if (c.dondeAlcanza) {
    // Sin tope todavía: lo mismo que «¿cuánto me alcanza?» (los datos que faltan).
    if (!e.tope) { e.noAlDato = false; abrir(e, b, null); pasoLibre(e, b, ctx, false); return; }
    opcion(e, b, ctx, "donde_alcanza");
    return;
  }
  if (c.comparaZonas) {
    temas(b, c.temas);
    compararZonas(e, b, ctx, c.comparaZonas, c.filtro ?? {}, c.duda ?? null);
    return;
  }
  // TODO SANTIAGO (06-dic-2026, pasada de Fabrizio): «los 3 que más rinden en todo Santiago» volvía al mapa entero sin mostrar los 3. Salir
  // de la zona con ese pedido es mostrar los 3 de toda la ciudad, como «en toda la ciudad».
  if (c.salirZona && !c.lugar && c.tresRinde) {
    irALugar(e, null, "dicho"); abrir(e, b, null);
    e.mirando.filtro = c.filtro ? { ...c.filtro } : {}; e.mirando.filtroFuente = c.filtro ? "dicho" : null;
    b.acciones.push({ tipo: "volver" });
    mostrarTresRinde(e, b, ctx);
    return;
  }
  if (c.salirZona && !c.lugar) { salirDeZona(e, b, ctx, c); return; }
  if (c.ningunoTres) { ningunoDeLosTres(e, b); return; }
  if (c.si || c.no) { siNo(e, b, ctx, !!c.si); return; }
  // «Ok, gracias» con una propuesta abierta es un «no» a esa propuesta (R3); sin propuesta, un punto muerto (R6).
  if (c.cierre) { if (e.preguntaAbierta?.tipo === "propuesta") { siNo(e, b, ctx, false); return; } e.calla = true; abrir(e, b, null); puntoMuerto(e, b, ctx, true); return; }
  // «¿Qué harías tú?» (lámina 23): con tope, la misma frase de Mi perfil. Sin tope sigue el camino de siempre, que pide lo que falta.
  if (c.pideHaria) {
    if (!e.tope) e.tope = calcularTope(perfilTope(e), ctx);
    if (e.tope) { decirHaria(e, b, ctx); return; }
  }
  if (c.pideTope) {
    subir(e, e.peldano > 1 ? e.peldano : 1);
    e.noAlDato = false;
    abrir(e, b, null);
    // Con el perfil sembrado de la fila (Mi perfil de inversión, corrección 4 de Fabrizio del 15-dic-2026) no hubo ningún dato en la
    // conversación que calculara el tope: se calcula aquí, con la misma regla, para darlo de inmediato.
    if (!e.tope) e.tope = calcularTope(perfilTope(e), ctx);
    // Una sola tarjeta (tanda 3b, punto 2, simulado «preguntón» t12): si el dato de la misma frase ya la mostró, no se repite.
    const yaTarjeta = b.partes.some((x) => TARJETA_PARTE.has(x.p));
    if (e.tope && !yaTarjeta) { b.di(e.tope.tipo === "estimado" ? "tarjeta_estimado" : "tarjeta_afinado", datosTarjeta(e.tope)); b.acciones.push({ tipo: "tarjeta_tope", tope: e.tope.tipo, uf: e.tope.uf, supuestos: e.tope.supuestos.map((s) => SUPUESTO_TEXTO[s]) }); }
    pasoLibre(e, b, ctx, !!e.tope);
    // Sin tope, si lo único que sale es la pregunta que ya estaba (prioridad cero, 09-dic-2026): dice para qué la necesita.
    if (!e.tope && b.partes.every((x) => x.p === "guion" || x.p.startsWith("pedir_"))) b.partes.unshift({ p: "tope_falta", d: {} } as Parte);
    return;
  }
  // R5 · pidió ver un lugar o un filtro.
  if (c.lugar || c.filtro) {
    if (c.lugar) irALugar(e, c.lugar, "dicho");
    if (c.filtro) { e.mirando.filtro = rangoCoherente({ ...e.mirando.filtro, ...c.filtro }, c.filtro); e.mirando.filtroFuente = "dicho"; }
    abrir(e, b, null);
    const hay = mostrar(e, b, ctx, { pregunta: c.preguntaZona, filtrado: !c.lugar && !!c.filtro });
    // Dos comunas en una frase (Familia 2): todavía una a la vez; la otra, en un botón.
    if (hay && c.lugar && c.otroLugar) b.di("una_zona", { a: c.lugar.nombre, b: c.otroLugar });
    // Lo que preguntó en la misma frase no se pierde (clientes simulados, ronda 3: «¿qué vacancia asumes?» junto a «Santiago centro»).
    // Con el piso de rinde, qué es «rinde» (en bruto, antes de gastos).
    temas(b, hay && c.filtro?.rindeMin != null ? Array.from(new Set([...(c.temas ?? []), "rinde" as const])) : c.temas);
    if (hay && c.duda) b.partes.push({ p: "duda", pregunta: c.duda.texto, sobre: c.duda.sobre });
    // R2 · un filtro que no existe: en qué paso lo va a tener, y los que sí hay.
    if (hay && c.sinDato) { b.di("filtro_mas_adelante", { que: c.sinDato }); b.di("ofrecer_filtros"); abrir(e, b, { tipo: "afinar" }, OPC_FILTROS); return; }
    if (hay) pasoLibre(e, b, ctx, cambioTope);
    if (hay && c.lugar && c.otroLugar) b.opciones = [...b.opciones.filter((o) => o.id !== `lugar:${c.otroLugar}`), { id: `lugar:${c.otroLugar}`, texto: `Ver ${c.otroLugar}` }];
    return;
  }
  if (c.sinDato) { b.di("filtro_mas_adelante", { que: c.sinDato }); b.di("ofrecer_filtros"); abrir(e, b, { tipo: "afinar" }, OPC_FILTROS); return; }
  // Los mismos 3 ya en pantalla (clientes simulados, ronda 4: «dame el cap rate de cada uno de los 3» repetía las tarjetas y el texto, dos
  // y tres veces): no se vuelven a mostrar; lo que preguntó en la misma frase va a la duda, y lo que el código sabe, a sus temas.
  if (c.pideTres && e.mirando.tres.length && elegidosDe(e, ctx).every((x) => e.mirando.tres.includes(x.c.id))) {
    b.di("tres_ya");
    // «Son los 3 de arriba» tiene que ser cierto: si los sacó de la vista («Verlos todos en el mapa», 05-dic-2026), la pantalla los
    // vuelve a poner. Solo entonces: el comando también cuelga las tarjetas del mensaje, y con los 3 a la vista eso las repetía (ronda 4).
    if (e.propuestas[3] === "no") { e.propuestas[3] = "si"; b.acciones.push({ tipo: "tres", ids: e.mirando.tres }); }
    temas(b, c.temas);
    if (c.duda) b.partes.push({ p: "duda", pregunta: c.duda.texto, sobre: c.duda.sobre });
    abrir(e, b, null, e.mirando.tres.map((_, i) => ({ id: `tres:hablar:${i + 1}`, texto: `El ${i + 1}` })));
    return;
  }
  if (c.tresRinde) { mostrarTresRinde(e, b, ctx); return; }
  if (c.pideTres) { mostrarTres(e, b, ctx); return; }
  // Lo que el código sabe responder (Familia 2): comisión, después de firmar, vacancia, la cuenta, el estado. Sigue como una duda.
  const conTemas = temas(b, c.temas);
  // Sin la renta (tanda 4, punto C): no se vuelve a pedir; el guion sigue con lo demás y la persona la da cuando quiera.
  if (c.temas?.includes("sin_renta")) {
    e.noDara = Array.from(new Set([...(e.noDara ?? []), "renta" as const]));
    if (e.preguntaAbierta?.tipo === "dato" && e.preguntaAbierta.clave === "renta") e.preguntaAbierta = null;
  }
  // R4 · la duda: la contesta el modelo; «Volvamos a…» solo si era sobre la pregunta abierta.
  if (c.duda || conTemas) {
    if (c.duda) b.partes.push({ p: "duda", pregunta: c.duda.texto, sobre: c.duda.sobre });
    else e.infoSeguidas += 1;
    const pa = e.preguntaAbierta;
    if (c.duda && pa?.tipo === "dato" && !huboDatos && (c.duda.sobre === pa.clave || (pa.clave === "tipoRenta" && c.duda.sobre === "renta"))) {
      // Ronda 10 (sin-pie): ya dijo que no tiene pie; «¿cuánto tienes hoy?» le pregunta lo que contestó.
      b.di("reencauce", { clave: pa.clave, sinPie: pa.clave === "pie" && valorDe<number>(e, "pie") === 0 });
      abrir(e, b, pa, OPC_GUION[pa.clave] ?? [], MONTOS.has(pa.clave) ? pa.clave : null);
      return;
    }
    // R8 · después de la respuesta, el código retoma LA ÚLTIMA pregunta abierta (sin «Volvamos»), corta: lo último que quedó en
    // pantalla fueron opciones sin pregunta guardada (un barrio, un «no» con salida) → una pregunta corta y esas mismas opciones; nunca
    // se vuelve a escribir entero un mensaje anterior (detalle 1 del 03-dic-2026).
    // Ronda 8 (preaprobado): el dato del turno contestó la pregunta de esos botones («Sí, UF 1.200» con «tengo 45 millones»); retomarlos
    // dejaba «¿Cómo seguimos?» bajo botones ya contestados. Con datos nuevos sigue el paso.
    // La oferta descartada por esta pregunta (tanda 6, B2) no se cambia por otra cosa: la respuesta va sola.
    if (b.descarto && !huboDatos) return;
    // Y la pregunta que sigue a esa (MG-62: «¿y el banco cuánto cobra?» después del notario): sin oferta ni botones en pantalla, la
    // respuesta también va sola; el guion no se mete en el turno.
    if (c.duda && !pa && !huboDatos && e.modo === "guion" && !e.opciones.length) return;
    // UNA RESPUESTA SIN BOTONES PROPIOS NO ARRASTRA LOS DEL TURNO ANTERIOR (tanda 8, punto B2: tras «¿qué perfil tengo guardado?» seguían
    // «Ver Macul» y «Ver Ñuñoa»). Antes, lo último que quedó en pantalla volvía con «¿Con cuál seguimos?»: ahora la respuesta va sola. El
    // banco lo vigila en todas las situaciones (caso.ts › «arrastra los botones del turno anterior»).
    if (!pa && e.opciones.length > 0 && !huboDatos) { b.sola = true; return; }
    if (pa) { retomar(e, b, ctx, pa); if (terminaEnPaso(b)) return; }
    // Tras una duda, la respuesta va sola (vara estricta; tanda 3: «¿y el banco?» después del notario traía «Si me pides uno, yo miraría el 3»).
    if (e.infoSeguidas >= 2 && !b.partes.some((x) => x.p === "duda")) { puntoMuerto(e, b, ctx, false); if (terminaEnPaso(b)) return; }
  }
  // NUNCA SOLO LA PREGUNTA (prioridad cero del recorrido, 09-dic-2026): una frase que el código no atendió no se contesta repitiendo la
  // pregunta del guion como si nada; Franco dice que no la entendió (o qué sabe hacer, si era un pedido) y la pregunta sigue.
  if (e.modo === "guion" && !b.partes.length && !huboDatos) b.di("no_entendi", { pide: PIDE_EN_FRASE.test(normal(texto)) });
  // Fuera del guion, una duda va sola (vara estricta, tanda 3): «¿cuánto cobra un notario?» no trae detrás «Mueve el mapa a la zona…».
  if (e.modo !== "guion" && b.partes.some((x) => x.p === "duda") && !huboDatos && !pideAlgo && !cambioTope) return;
  if (e.modo === "guion") pasoGuion(e, b, ctx); else pasoLibre(e, b, ctx, cambioTope);
}

/** Las respuestas fijas del código (Familia 2). Devuelve si dijo alguna. */
function temas(b: B, ts: Clasificacion["temas"]): boolean {
  if (!ts?.length) return false;
  for (const t of ts) if (!b.partes.some((x) => x.p === `tema_${t}`)) b.di(`tema_${t}` as IdPlantilla, b.datosTema[t]);
  return true;
}
/** El conteo de la zona una sola vez (05-dic-2026): la respuesta a «¿cuánto cuestan cerca de X?» con tope dice «te alcanzan N» y el paso de
 *  después (la propuesta, el respaldo, el no alcanza) lo vuelve a decir: la respuesta se queda con el precio típico. */
function unConteo(b: B, turno: number) {
  const i = b.partes.findIndex((x) => x.p === "mostrar_zona_precio" && !!x.d?.alcanzan);
  if (i < 0) return;
  const x = b.partes[i] as { p: IdPlantilla; d: Record<string, unknown> };
  const n = Number(x.d.n);
  const otra = n > 0 ? new RegExp(`\\balcanzan? ${miles(n).replace(/\./g, "\\.")}\\b`, "i") : /\bno te alcanza\b|ninguno que te alcance|ninguno te alcanza/i;
  if (!b.partes.slice(i + 1).some((y) => y.p !== "duda" && otra.test(textoDe(y, turno)))) return;
  // Lo dice el paso de después: aquí queda el precio típico, o nada si no hay típico que decir (punto 4: «no te alcanza ninguno» dos veces).
  if (x.d.precio != null) b.partes[i] = { p: x.p, d: { ...x.d, soloPrecio: true } };
  else b.partes.splice(i, 1);
}
/** NO REPETIR EL MISMO TEXTO EN TURNOS SEGUIDOS (05-dic-2026, encargo de Fabrizio; ronda 6: «El 1 es de 2 dormitorios y 60 m²…» dos
 *  veces seguidas a quien preguntaba otra cosa). Lo que ya dijo tal cual en su turno anterior no se vuelve a decir; la pregunta del paso sí
 *  (es la que retoma después de una duda). Si todo lo que iba a decir era repetido, lo dice en una línea y pregunta qué no quedó claro. */
function noRepetir(b: B, turno: number, antes: readonly string[], sinCuenta = false, vistaNueva = true) {
  if (!antes.length || !b.partes.length) return;
  const ya = new Set(antes);
  const conDuda = b.partes.some((x) => x.p === "duda");
  // Un paso que se repetiría tal cual (cerrar la hoja de la cuenta dos veces seguidas) se dice con su otra versión, si la tiene.
  b.partes = b.partes.map((x) => (x.p !== "duda" && PASO.has(x.p) && ya.has(textoDe(x, turno)) ? ({ ...x, d: { ...(x as { d?: Record<string, unknown> }).d, otraVez: true } } as Parte) : x));
  const esPaso = (x: Parte) => x.p !== "duda" && PASO.has(x.p);
  // Lo que describe el mapa que se acaba de mostrar se dice aunque sea igual: es la respuesta a lo que pidió. Si el mapa no cambió, no
  // y lo que pidió va a la duda (ronda 9, fuera: «En Maipú te alcanzan 53… El depto típico cuesta UF 1.664» abrió tres turnos seguidos sobre el mismo mapa).
  // La comparación de dos comunas (tanda 8) se dice entera cada vez: su frase corta es la misma para todas las comparaciones.
  const repetida = (x: Parte) => x.p !== "duda" && !x.p.startsWith("zonas_") && (!x.p.startsWith("mostrar") || (!vistaNueva && conDuda)) && !x.p.startsWith("acuse") && !esPaso(x) && ya.has(textoDe(x, turno));
  const habia = b.partes.filter((x) => x.p === "duda" || !esPaso(x));
  if (!habia.some(repetida)) return;
  const quitadas = b.partes.filter(repetida);
  b.partes = b.partes.filter((x) => !repetida(x));
  // Todo lo que iba a decir (sin el paso) ya lo había dicho: una línea que lo reconoce, con la pregunta solo si no hay otro paso.
  if (!b.partes.some((x) => x.p === "duda" || !esPaso(x))) {
    const conPaso = b.partes.some(esPaso) || b.opciones.length > 0 || b.campo != null;
    // Insiste por un dato que pide cuenta (ronda 8, mezcla: «¿y el arriendo aprox?» recibía «Eso es lo que tengo por ahora»): por qué no.
    const pideCuenta = sinCuenta && quitadas.some((x) => x.p === "depto_datos" && (x as { d?: { flujoCuenta?: unknown } }).d?.flujoCuenta);
    const solo = pideCuenta && quitadas.some((x) => x.p === "depto_datos" && (x as { d?: { solo?: unknown } }).d?.solo === true);
    b.partes.unshift({ p: "ya_dicho", d: { conPaso, pideCuenta, solo } });
  }
}
/** UF A PESOS (05-dic-2026, encargo de Fabrizio): las UF que nombra la frase («UF 200 son como cuánto?») o, si no nombra ninguna, las que
 *  Franco acaba de decir («¿y eso en pesos?»), con la UF del día. Hasta tres. */
export function montosEnPesos(e: EstadoConversacion, uf: number, texto: string): { uf: number; montos: Array<{ uf: number; clp: number }> } {
  const deFrase: number[] = [];
  for (const m of Array.from(texto.toLowerCase().matchAll(/\bu\.?f\.?\s*(\d[\d.,]*)|(\d[\d.,]*)\s*u\.?f\b/g))) {
    const crudo = (m[1] ?? m[2]).replace(/[.,]$/, "");
    const n = /^\d{1,3}(\.\d{3})+$/.test(crudo) ? Number(crudo.replace(/\./g, "")) : Number(crudo.replace(/\./g, "").replace(",", "."));
    if (Number.isFinite(n) && n > 0) deFrase.push(n);
  }
  const ufs = Array.from(new Set(deFrase.length ? deFrase : e.ufDichas ?? [])).slice(0, 3);
  return { uf: Math.round(uf), montos: ufs.map((x) => ({ uf: x, clp: Math.round(x * uf) })) };
}
/** EL DIVIDENDO APROXIMADO DE UN DEPTO (Familia 2, decisión de Fabrizio): el precio publicado, el pie de la persona (al menos el del
 *  financiamiento: el banco no presta más), su plazo y la tasa del día. Sin pie dicho, el del financiamiento. */
export function dividendoDe(e: EstadoConversacion, ctx: Ctx, c: Candidato): { clp: number; base: string } {
  const fin = valorDe<string>(e, "financiamiento");
  const piePct = piePctDe(fin && fin !== "nose" ? (Number(fin) as Financiamiento) : 80) / 100;
  const pie = valorDe<number>(e, "pie");
  const pieUF = pie != null && pie > 0 ? Math.min(c.precioUF, Math.max(pie, c.precioUF * piePct)) : c.precioUF * piePct;
  const plazo = e.tope?.plazo ?? plazoMascara(valorDe<number>(e, "edad"));
  const clp = Math.round(cuota((c.precioUF - pieUF) * ctx.uf, ctx.tasaPct, plazo) / 100) * 100;
  const pieTxt = pie != null && pie > 0 ? `tu pie de UF ${miles(Math.min(pie, c.precioUF))}` : `un pie de ${Math.round(piePct * 100)} %`;
  return { clp, base: `con ${pieTxt}, a ${plazo} años y la tasa de hoy (${pct(ctx.tasaPct)})` };
}
/** UNA PREGUNTA SOBRE UN DEPTO (Familia 2): lo que dice su tarjeta, el dividendo aproximado, lo que le queda al mes solo si ya lo ve (con
 *  cuenta), y el estado (lo revisa al invertir). Termina con las dos puertas de ese depto (si ya las ofreció, quedan los botones). Devuelve
 *  false si no sabe de qué depto habla y no hay a quién preguntarle (entonces sigue como duda). */
/** EL PORQUÉ SOBRE SUS 3 (tanda contra el banco, 10-dic-2026): el mismo porqué por metro de la comparación (comparar-mapa-charla ›
 *  porQueCmp), con sus 3 nombrados por su número. Con un depto nombrado, sobre ese; sin nombre, sobre el que está en el extremo. */
function porQueDeTres(e: EstadoConversacion, b: B, ctx: Ctx, s: NonNullable<Clasificacion["porQueTres"]>): boolean {
  const cs = susTres(e, ctx);
  if (cs.length < 2) return false;
  const plazo = e.tope?.plazo ?? 30;
  const cols: DeptoCmpMapa[] = cs.map((x) => {
    const cr = capRate(x, ctx.uf);
    return { avisoId: x.id, nombre: nombreDelDepto(x), dormitorios: x.dormitorios, m2: x.m2, precioUF: x.precioUF, arriendo: x.arriendo, rindePct: cr == null ? null : Math.round(cr * 1000) / 10, flujo: x.flujo[plazo], clase: "comprar", score: x.score };
  });
  const ref = s.id ? cols.find((c) => c.avisoId === s.id) ?? null : null;
  const nombrar = (d: DeptoCmpMapa, may: boolean) => `${may ? "El" : "el"} ${cols.indexOf(d) + 1}`;
  const { texto } = porQueCmp(s.q, cols, ref, false, s.porPrecio, nombrar);
  if (ref) b.acciones.push({ tipo: "activo", id: ref.avisoId });
  b.di("por_que_tres", { texto });
  abrir(e, b, null, cs.map((_, i) => ({ id: `tres:hablar:${i + 1}`, texto: `El ${i + 1}` })));
  return true;
}
function responderDepto(e: EstadoConversacion, b: B, ctx: Ctx, s: NonNullable<Clasificacion["sobreDepto"]>): boolean {
  const cs = susTres(e, ctx);
  // El dividendo de sus 3 a la vez (ronda 11, pregunton): «¿y los otros 2 cuánto salen al mes?».
  if (s.todos && cs.length > 1) {
    b.di("dividendo_tres", { filas: cs.map((x, i) => ({ n: i + 1, clp: dividendoDe(e, ctx, x).clp })), base: dividendoDe(e, ctx, cs[0]).base, cuenta: e.cuenta });
    abrir(e, b, null, cs.map((_, i) => ({ id: `tres:hablar:${i + 1}`, texto: `El ${i + 1}` })));
    return true;
  }
  const pa = e.preguntaAbierta;
  const ultimaTarjeta = e.mirando.tarjetasAbiertas[e.mirando.tarjetasAbiertas.length - 1];
  const id = s.id ?? (s.n != null ? cs[s.n - 1]?.id : undefined) ?? (pa?.tipo === "propuesta" ? pa.id : undefined) ?? e.mirando.deptoAbierto ?? (ultimaTarjeta && cs.some((x) => x.id === ultimaTarjeta) ? ultimaTarjeta : undefined) ?? (cs.length === 1 ? cs[0].id : undefined);
  const c = id ? ctx.universo.find((x) => x.id === id) : undefined;
  if (!c) {
    // Lo que preguntó viaja en el botón (ronda 8, mezcla: «¿cuánto sale el dividendo y el arriendo?» → «El 1» → su ficha, sin el dividendo).
    if (cs.length > 1) { const tq = s.temas.length ? `:${s.temas.join(",")}` : ""; b.di("tres_cual", { n: cs.length }); abrir(e, b, null, cs.map((x, i) => ({ id: `tres:hablar:${i + 1}${tq}`, texto: `El ${i + 1}` }))); return true; }
    return false;
  }
  const t = new Set<TemaDepto>(s.temas.length ? s.temas : ["ficha"]);
  // «¿Cuánto tendría que poner al mes?» sin cuenta (clientes simulados, ronda 4): el dividendo aproximado sí se dice; lo que queda, con la cuenta.
  if (t.has("mes") && !e.cuenta) t.add("dividendo");
  // Sin cuenta, lo que pide la cuenta (el arriendo, lo que rinde) va con lo público: el precio y el dividendo (tanda 3, punto C de
  // Fabrizio, 10-dic-2026: «nada del depto» que pida la cuenta, pero sí si se paga solo, el precio y el dividendo).
  const publico = !e.cuenta && (t.has("arriendo") || t.has("rinde")) && !t.has("ficha");
  if (publico) t.add("dividendo");
  const plazo = e.tope?.plazo ?? 30;
  const ref = e.mirando.tres.includes(c.id) ? refTres(cs, c.id, e.mirando.lugar) : nombreDistinto(c, e.mirando.lugar);
  const div = t.has("dividendo") ? dividendoDe(e, ctx, c) : null;
  const f = c.flujo[plazo];
  if (cs.some((x) => x.id === c.id)) b.acciones.push({ tipo: "activo", id: c.id });
  // La frase de la cuenta, UNA vez por conversación (tanda 3, punto C; simulado «mezcla» de la capa con gasto: salía en cada depto que
  // preguntaba). Después queda el botón «Crear mi cuenta» y lo público (el precio, el dividendo, si se paga solo). Se mira por depto: si
  // insiste por el MISMO depto, la parte sale igual y la toma «ya dicho» («Ese número es de cada depto…», MG-66).
  const cuentaYaDicha = Object.keys(e.ofrecido ?? {}).some((k) => k.startsWith("cuenta:dicha:") && k !== `cuenta:dicha:${c.id}`);
  b.di("depto_datos", {
    ref,
    ficha: t.has("ficha") ? `de ${PLANTILLA_TIPO(c.dormitorios)}${c.m2 ? ` y ${miles(c.m2)} m²` : ""}, a UF ${miles(c.precioUF)}${dondeQueda(c, e.mirando.lugar, ref) ? `, ${dondeQueda(c, e.mirando.lugar, ref)}` : ""}` : null,
    dividendo: div?.clp ?? null, base: div?.base ?? null, precioUF: publico ? c.precioUF : null,
    flujo: t.has("mes") && e.cuenta && f != null ? f : null,
    arriendo: t.has("arriendo") && e.cuenta && c.arriendo ? c.arriendo : null,
    rinde: t.has("rinde") && e.cuenta && capRate(c, ctx.uf) != null ? Math.round(capRate(c, ctx.uf)! * 1000) / 10 : null,
    flujoCuenta: (t.has("mes") || t.has("arriendo") || t.has("rinde")) && !e.cuenta && !cuentaYaDicha ? (t.has("arriendo") ? "arriendo" : t.has("rinde") ? "rinde" : "mes") : null,
    // SE PAGA SOLO, SIN CUENTA (06-dic-2026, decisión de Fabrizio, ronda 13 mezcla): el filtro es público, así que se dice; el número, con la cuenta.
    solo: (t.has("mes") || t.has("arriendo") || t.has("rinde")) && !e.cuenta && f != null && f >= 0,
    estado: t.has("estado"),
    razon: t.has("porque") ? (cs.length > 1 && e.mirando.tres.includes(c.id) ? razonTres(e, ctx, cs, c) : (razonesEntre(e, ctx, verZona(e, ctx).mostrados, c)[0] ?? `cuesta UF ${miles(c.precioUF)}`)) : null,
  });
  if ((t.has("mes") || t.has("arriendo") || t.has("rinde")) && !e.cuenta) e.ofrecido = { ...(e.ofrecido ?? {}), [`cuenta:dicha:${c.id}`]: "si" };
  subir(e, Math.max(3, e.peldano) as Peldano);
  const firmado = e.mirando.firmados?.includes(c.id);
  // Ronda 9 (preaprobado, mezcla): tras «Seguir mirando», el botón «Crear mi cuenta» volvía en la respuesta siguiente. El texto dice cómo
  // verlo y «Ver este depto» sigue ahí.
  const crear: Opcion[] = (t.has("mes") || t.has("arriendo") || t.has("rinde")) && !e.cuenta && !e.ofrecido?.["cuenta:seguir"] ? [{ id: `cuenta:ver:${c.id}`, texto: "Crear mi cuenta" }] : [];
  // El depto que tiene abierto: la misma pregunta de antes, con sus botones (nunca «Ver este depto» sobre lo que ya ve).
  if (e.mirando.deptoAbierto === c.id && !!e.ofrecido?.[`invertir:${c.id}`]) { abrir(e, b, e.preguntaAbierta, [...crear, ...e.opciones.filter((o) => !o.id.startsWith("cuenta:"))]); return true; }
  if (firmado) { abrir(e, b, null, [...crear, ...OPC_TRAS_FIRMA]); return true; }
  if (rechazado(e, c.id)) { abrir(e, b, null, crear.length ? crear : [{ id: "seguir", texto: "Seguir mirando" }]); return true; }
  b.di("dos_puertas");
  abrir(e, b, { tipo: "propuesta", peldano: 4, id: c.id }, [...crear, ...puertas(e, ctx, c.id)]);
  if (!e.propuestas[4] || e.propuestas[4] === "abierta") e.propuestas[4] = "abierta";
  return true;
}

// ── FAMILIA 1 · UNA VEZ POR PROPUESTA Y POR DEPTO (04-dic-2026, decisión de Fabrizio) ──────────────────────────────────────────────
/** La identidad de lo que propone una parte: «puertas:<id>» (verlo o invertir), «invertir:<id>», «tres:<vista>», «mapa:<vista>», «trasfirma».
 *  `pa`: la pregunta que la propuesta deja abierta (de ahí sale el depto). */
export function clavePropuesta(parte: Parte, pa: PreguntaAbierta | null, e: EstadoConversacion): string | null {
  const id = pa?.tipo === "propuesta" ? pa.id : undefined;
  switch (parte.p) {
    case "proponer_2": return `mapa:${claveVista(e)}`;
    case "proponer_3": return `tres:${claveVista(e)}`;
    case "proponer_4": return id ? `recomienda:${id}` : null;
    // «Yo miraría el de…» es la respuesta a «¿cuál me recomiendas?», no una oferta: se dice cada vez que lo pregunta (tanda 4, perfil completo:
    // con el depto ya propuesto, la segunda vez quedaba sin texto). Las puertas sí, una vez.
    case "dos_puertas": return id ? `puertas:${id}` : null;
    case "proponer_5": return id ? `invertir:${id}` : null;
    case "tras_firma": return "trasfirma";
    default: return null;
  }
}
/** La identidad de la propuesta que una pregunta abierta está esperando. */
export function claveDePregunta(pa: PreguntaAbierta, e: EstadoConversacion): string | null {
  if (pa.tipo !== "propuesta") return null;
  if (pa.peldano === 2) return `mapa:${claveVista(e)}`;
  if (pa.peldano === 3) return `tres:${claveVista(e)}`;
  if (pa.peldano === 4) return pa.id ? `${pa.recomienda ? "recomienda" : "puertas"}:${pa.id}` : null;
  if (pa.peldano === 5) return pa.id ? `invertir:${pa.id}` : null;
  return null;
}
/** Dijo que no a verlo o a invertir en él. */
const rechazado = (e: EstadoConversacion, id: string) => e.ofrecido?.[`puertas:${id}`] === "no" || e.ofrecido?.[`invertir:${id}`] === "no";
/** EL PASO «UNA VEZ»: lo que esta decisión vuelve a proponer y ya estaba propuesto antes de este turno no se dice de nuevo (quedan sus
 *  botones); lo nuevo queda anotado. La explicación larga de las dos puertas va solo la primera vez. Y la misma pregunta de un dato, justo
 *  después de que la persona contestó otra cosa sin preguntar nada (corrigió la renta), no se repite: quedan sus opciones. */
function unaVez(e: EstadoConversacion, e0: EstadoConversacion, b: B, trasDuda = false): void {
  const antes = e0.ofrecido ?? {};
  const pa = e.preguntaAbierta;
  const nuevas: string[] = [];
  b.partes = b.partes.filter((x) => {
    const k = clavePropuesta(x, pa, e);
    if (!k) return true;
    if (antes[k]) return false;
    nuevas.push(k);
    return true;
  });
  if (nuevas.length) { e.ofrecido = { ...(e.ofrecido ?? {}) }; for (const k of nuevas) if (!e.ofrecido[k]) e.ofrecido[k] = "abierta"; }
  for (const x of b.partes) if (x.p === "dos_puertas" || x.p === "proponer_5") { x.d = { ...(x.d ?? {}), larga: !e.largaDicha }; e.largaDicha = true; }
  const pa0 = e0.preguntaAbierta;
  const ultima = b.partes[b.partes.length - 1];
  // La misma pregunta del turno anterior no se repite (queda su campo). Solo si se hizo EN el turno anterior (ronda 10 de simulados, 05-dic-2026:
  // «cambia-tema» preguntó por cinco zonas seguidas y Franco contestó solo «En Vitacura convienen 124.», con el campo del sueldo sin pregunta).
  const recien = pa?.tipo === "dato" && e0.preguntoEn?.clave === pa.clave && e0.preguntoEn.turno === e0.turno;
  // Tras un dato fuera de turno («Anoto $25.000.000 como pie», 06-dic-2026) la pregunta pendiente sí se repite: si no, queda el acuse solo.
  if (!trasDuda && recien && pa0?.tipo === "dato" && pa?.tipo === "dato" && pa0.clave === pa.clave && ultima && !b.partes.some((x) => x.p === "duda" || x.p === "acuse_fuera_turno") && (b.opciones.length > 0 || b.campo != null)
    && (ultima.p === "guion" || ultima.p === "pedir_renta" || ultima.p === "pedir_pie" || ultima.p === "pedir_edad" || ultima.p === "pedir_deudas") && b.partes.some((x) => x !== ultima && x.p !== "intro_dos_datos")) { b.partes.pop(); b.partes = b.partes.filter((x) => x.p !== "intro_dos_datos"); }
}

/** D · EL GUION SE RETOMA UNA VEZ (el recorrido de la página, tercera prueba, 09-dic-2026). Un pedido a mitad del guion («Muéstrame en
 *  metro Los Leones» con «¿Cómo recibes tus ingresos?» pendiente) lo saca del guion y se atiende; después Franco retoma su pregunta UNA
 *  vez, en vez de ofrecer otra cosa («¿Te digo cuáles te alcanzan?»). Si en vez de contestarla pide otra cosa, ya no la retoma: queda en el
 *  modo libre, como antes. Nunca contesta SOLO con la pregunta pendiente (la matriz de §30 lo vigila). */
function retomarGuionUnaVez(e: EstadoConversacion, e0: EstadoConversacion, b: B, ev: Evento): void {
  const pa0 = e0.preguntaAbierta;
  if (ev.tipo !== "dice" || !b.salioPorPedido || e0.modo !== "guion" || e.modo !== "libre" || pa0?.tipo !== "dato" || e0.guionRetomado === pa0.clave || tiene(e, pa0.clave)) return;
  // Algo se atendió (no solo la pregunta), y no quedó otra pregunta en curso (una duda para el modelo, un monto que confirmar, una propuesta).
  const atendio = b.partes.some((x) => x.p !== "ofrecer_alcance" && x.p !== "guion" && x.p !== "guion_corto");
  if (!atendio || b.partes.some((x) => x.p === "duda" || x.p === "guion" || x.p.startsWith("pedir_") || x.p === "aclarar_monto" || x.p.startsWith("confirmar_"))) return;
  if (e.preguntaAbierta && e.preguntaAbierta.tipo !== "alcance" && e.preguntaAbierta.tipo !== "afinar") return;
  // La respuesta que termina en su propia pregunta con sus botones («Cerca de Vicuña Mackenna hoy no hay ninguno que convenga. ¿Te muestro
  // dónde más conviene?») la conserva: el guion no le pisa los botones (tanda contra el banco, 10-dic-2026). Con la vara estricta, la
  // pregunta del guion ya no vuelve en el mismo turno (`respuestaSola`): esto solo deja la pregunta del guion abierta para su botón.
  const ultima = b.partes.filter((x) => x.p !== "ofrecer_alcance" && x.p !== "intro_dos_datos").at(-1);
  if (b.opciones.length && ultima && b.partes.at(-1)?.p !== "ofrecer_alcance" && /\?\s*$/.test(textoDe(ultima, e.turno))) return;
  b.partes = b.partes.filter((x) => x.p !== "ofrecer_alcance" && x.p !== "intro_dos_datos");
  e.modo = "guion";
  e.guionRetomado = pa0.clave;
  b.di("retoma_guion", { clave: pa0.clave });
  abrir(e, b, pa0, OPC_GUION[pa0.clave] ?? [], MONTOS.has(pa0.clave) ? pa0.clave : null);
}

/** EL GUION QUE VUELVE A LO PENDIENTE (paso 6, 19-dic-2026; la fase 0 del mismo día y las reglas de Fabrizio). La marca: la conversación
 *  pasó del guion al modo libre con preguntas por hacer, sin que la persona dijera que no (`noAlDato` o el dato que no dará), sin pie (el
 *  camino sin pie) y sin preaprobación con monto (ahí el guion termina). El punto de retome, uno solo, al final del turno:
 *  · Franco responde primero lo que le preguntaron, completo: el retome va después, como el botón «Seguir con las preguntas»;
 *  · una sola vez por pregunta pendiente (`retomados`): si la persona lo deja pasar y cambia de tema, no insiste;
 *  · nunca en medio de una comparación ni de una respuesta que dejó su propia pregunta, sus botones o su campo: espera a un turno que
 *    termine sin ellos;
 *  · solo en un turno de la persona (escribió o tocó algo), nunca por el reloj ni por mover el mapa.
 *  Si el turno no trae otra respuesta («Cuando quieras, aquí estoy»), la frase dice cuántas preguntas quedan. Lo fijan el banco
 *  (situación «El guion que vuelve», un caso por camino) y el tier FRANCO-BASE §32. */
const CIERRA_SIN_RESPUESTA = new Set<string>(["despedida", "retomar_corto"]);
function faltanDelGuion(e: EstadoConversacion): ClaveDato[] {
  return ORDEN_GUION.filter((k) => !noLoDara(e, k) && !tiene(e, k) && !((k === "renta2" || k === "tipoRenta2") && valorDe(e, "compra") !== "dos"));
}
function marcarPendiente(e: EstadoConversacion, e0: EstadoConversacion): void {
  const termino = (tiene(e, "pie") && (valorDe<number>(e, "pie") ?? 0) <= 0) || (valorDe<number>(e, "preaprobadoUF") ?? 0) > 0;
  if (e.modo === "guion" || e.noAlDato || termino || !siguienteGuion(e)) { delete e.guionPendiente; return; }
  if (e0.modo === "guion" && e.modo === "libre") e.guionPendiente = siguienteGuion(e);
}
function retomarPendiente(e: EstadoConversacion, e0: EstadoConversacion, b: B, ev: Evento, ctx: Ctx): void {
  // Contestó la pregunta retomada escribiendo el dato (en vez de tocar «Seguir con las preguntas»): el guion sigue, con el acuse y la
  // pregunta que viene, como si hubiera tocado el botón.
  const pa0 = e0.preguntaAbierta;
  if (pa0?.tipo === "dato" && e0.modo === "libre" && (e0.retomados ?? []).includes(pa0.clave) && !tiene(e0, pa0.clave) && tiene(e, pa0.clave) && e.modo === "libre") {
    b.partes = b.partes.filter((x) => x.p.startsWith("acuse_") || TARJETA_PARTE.has(x.p));
    b.opciones = []; b.campo = null;
    e.preguntaAbierta = null;
    e.modo = "guion";
    delete e.guionPendiente;
    pasoGuion(e, b, ctx);
    return;
  }
  marcarPendiente(e, e0);
  const k = e.guionPendiente ? siguienteGuion(e) : null;
  if (!k || (ev.tipo !== "dice" && ev.tipo !== "toca")) return;
  if ((e.retomados ?? []).includes(k)) return;
  if (!b.partes.length || b.opciones.length || b.campo || e.preguntaAbierta) return;
  if (e.cmpMapa?.turno === e.turno || e.cmpZonas?.turno === e.turno) return;
  e.retomados = [...(e.retomados ?? []), k];
  e.preguntaAbierta = { tipo: "dato", clave: k };
  b.opciones = [OPC_SEGUIR_GUION];
  const n = faltanDelGuion(e).filter((x) => x !== "donde").length;
  if (n > 0 && b.partes.every((x) => CIERRA_SIN_RESPUESTA.has(x.p))) { b.partes = []; b.di("retoma_pendiente", { n }); }
}

/** Lo que Franco dijo en los últimos turnos (`decidir` lo guarda al final de cada turno). */
const e0dichos = (e: EstadoConversacion): readonly string[] => e.dichos ?? [];
/** La pregunta del guion dicha corta, para retomarla sin repetirla entera. */
const NOMBRE_CORTO: Partial<Record<ClaveDato, string>> = { renta: "cuánto recibes al mes, líquido", pie: "cuánto tienes para el pie", edad: "tu edad", deudas: "cuánto pagas al mes en otras deudas" };
const TEMAS_DEPTO = new Set<string>(["dividendo", "mes", "arriendo", "rinde", "ficha", "estado", "porque"]);
/** R8 · Retomar la pregunta abierta después de una duda: la misma pregunta, con sus opciones, sin «Volvamos». */
function retomar(e: EstadoConversacion, b: B, ctx: Ctx, pa: PreguntaAbierta): void {
  const ops = e.opciones;
  switch (pa.tipo) {
    // Ronda 8 (sin-pie): ya dijo que no tiene pie; tras su duda, «¿Cuánto tienes hoy para el pie?» le preguntaba lo que ya contestó.
    case "dato":
      // Ronda 9 (sin-pie): «no puedo juntar 8 millones» y seguían los botones «Sí, UF 200»: lo que ya dijo que no tiene no se le vuelve a ofrecer.
      if (pa.clave === "pie" && tiene(e, "pie") && (valorDe<number>(e, "pie") ?? 0) <= 0) { b.di("sin_pie_despues"); abrir(e, b, pa, ops.filter((o) => !o.id.startsWith("pie:UF:")), "pie"); return; }
      {
        // Ronda 8 (pregunton): cuatro dudas seguidas recibían cuatro veces «¿Cuánto recibes al mes, líquido?». Dicha ya dos veces, corta;
        // después, el campo sigue abierto sin decirla otra vez.
        const ya = e0dichos(e);
        const larga = textoDe({ p: "guion", d: { clave: pa.clave } } as Parte, e.turno);
        const corta = NOMBRE_CORTO[pa.clave] ? textoDe({ p: "guion_corto", d: { que: NOMBRE_CORTO[pa.clave] } } as Parte, e.turno) : null;
        if (corta && ya.filter((t) => t === larga).length >= 2) { if (!ya.includes(corta)) b.di("guion_corto", { que: NOMBRE_CORTO[pa.clave] }); abrir(e, b, pa, ops, MONTOS.has(pa.clave) ? pa.clave : null); return; }
      }
      b.di("guion", { clave: pa.clave }); abrir(e, b, pa, ops, MONTOS.has(pa.clave) ? pa.clave : null); return;
    case "aclarar": if (ops.length >= 2) { b.di("aclarar_monto", { a: ops[0].texto, b: ops[1].texto }); abrir(e, b, pa, ops); } return;
    case "propuesta": {
      const id = (pa as { id?: string }).id;
      // Ya lo propuso (Familia 1): después de contestar, quedan sus botones a la vista, sin volver a decirlo.
      const k = claveDePregunta(pa, e);
      if (k && e.ofrecido?.[k]) { abrir(e, b, pa, ops); return; }
      if (id && pa.peldano === 4 && !e.mirando.tres.includes(id)) { e.respaldo = null; respaldo(e, b, ctx, true); return; }
      // «Invertir con Franco» ofrecido para un depto que no abrió: se vuelve a ofrecer el mismo.
      if (id && pa.peldano === 5 && id !== e.mirando.deptoAbierto && quiereInvertir(e, b, ctx, undefined, id)) return;
      e.propuestas[pa.peldano] = "abierta";
      if (!proponer(e, b, ctx, pa.peldano)) respaldo(e, b, ctx);
      return;
    }
    case "alternativa": b.di("retomar_alternativa", { lugar: pa.lugar }); abrir(e, b, pa, ops); return;
    case "aviso": b.di("ofrecer_aviso"); abrir(e, b, pa, ops); return;
    // Ronda 7 (05-dic-2026, experto): «¿Buscas algo en especial?» salía después de cada respuesta. Ya se preguntó: quedan los botones.
    case "afinar": abrir(e, b, pa, ops); return;
    case "consentimiento": b.di("consentimiento"); abrir(e, b, pa, ops); return;
    case "confirmar": b.di("confirmar_dato", { dato: NOMBRE_DATO[pa.clave] ?? pa.clave, valor: valorTxt(pa.clave, pa.valor) }); abrir(e, b, pa, ops); return;
  }
}

// ── EL ESTADO NO SE PEGA (05-dic-2026, pasada de Fabrizio, punto 1) ─────────────────────────────────────────────────────────────────
/** Cambió de zona sin pedir sus 3: la vista de los 3 se cierra (el mapa muestra la zona nueva, con su pastilla). Un filtro sobre la
 *  misma zona no la cierra: con sus 3 en pantalla, «que se paguen solos» recomienda entre esos 3 (P27). */
function cerrarTresSiCambioLaVista(e: EstadoConversacion, e0: EstadoConversacion, b: B): void {
  if (!e.mirando.tres.length || (e.mirando.lugar?.nombre ?? null) === (e0.mirando.lugar?.nombre ?? null) || b.acciones.some((a) => a.tipo === "tres")) return;
  if (e0.mirando.lugar) e.mirando.tresAntes = { lugar: e0.mirando.lugar, filtro: e0.mirando.filtro, ids: e.mirando.tres, porQue: e.mirando.porQue ?? {} };
  e.mirando.tres = []; e.mirando.porQue = {};
}
/** Las partes que hablan de un depto: las únicas que pueden llevar debajo los botones de ese depto. */
const HABLA_DEL_DEPTO = new Set<string>(["dos_puertas", "recomienda", "proponer_4", "pocos", "elige_tu", "ofrece_invertir", "proponer_5", "explica_tres", "explica_tres_antes", "tres", "tres_ya", "tres_cual", "tres_detalle", "depto_datos", "el_mas_barato", "explica_uno", "toca_ver", "puerta_datos", "puerta_propuesta", "tras_firma", "cerro_cuenta", "avanzar_usado", "listo_mis_deptos", "hoja_cuenta", "ya_dicho", "consentimiento", "unidades"]);
/** Un botón de un depto: verlo, invertir, la cuenta para verlo o para firmarlo. */
export const OPCION_DE_DEPTO = /^(?:ver|avanzar):|^cuenta:(?:ver|firma):/;
/** LAS OPCIONES SON DEL ÚLTIMO MENSAJE Y DE SU DEPTO: si el mensaje no habla de ese depto («UF 200 en pesos», el notario, la tasa), sus
 *  botones no van. Salen solo en la respuesta que habla de ese depto (tanda 3, punto A2, decisión de Fabrizio del 10-dic-2026); antes, si el
 *  depto seguía a la vista, el mensaje terminaba con «¿Seguimos con el 1?» o «Cuando quieras, seguimos con el 1.» y los botones quedaban:
 *  era la vara estricta rota (la respuesta va sola, también con un depto pendiente; punto A3).
 *  La propuesta se cierra: si quedara abierta, la pregunta siguiente la retomaría con otra recomendación. Lo fija el tier FRANCO-BASE §18. */
function opcionesDelMensaje(e: EstadoConversacion, b: B): void {
  // «Te alcanza 1» habla de ese uno.
  const deUno = (x: Parte) => x.p.startsWith("mostrar") && (x as { d?: { n?: unknown } }).d?.n === 1;
  if (!b.opciones.some((o) => OPCION_DE_DEPTO.test(o.id)) || b.partes.some((x) => HABLA_DEL_DEPTO.has(x.p) || deUno(x))) return;
  b.opciones = b.opciones.filter((o) => !OPCION_DE_DEPTO.test(o.id));
  if (e.preguntaAbierta?.tipo === "propuesta" && e.preguntaAbierta.id) e.preguntaAbierta = null;
  // A mitad del guion, la pregunta pendiente sigue abierta con su botón «Seguir con las preguntas» (sin él, la pregunta siguiente la
  // volvía a decir en el mismo turno: «¿y el banco?» después del notario traía «Para partir: ¿es tu primera inversión?»).
  const k = e.modo === "guion" && !e.preguntaAbierta ? siguienteGuion(e) : null;
  if (k) { e.preguntaAbierta = { tipo: "dato", clave: k }; b.opciones = [OPC_SEGUIR_GUION]; }
}

/** Las ofertas de sí o no (tanda 6, B2): ver la estación cercana, ver o gestionar un depto, decir cuáles le alcanzan, el aviso. */
const OFERTAS = new Set<PreguntaAbierta["tipo"]>(["alternativa", "propuesta", "alcance", "aviso"]);
const SI_PALABRAS = new Set("si sii sip sipo ya ok okay oka bueno buena claro obvio dale perfecto vale sale listo genial excelente porfa por favor de una muestramelo muestramelos muestrame muestralo muestralos ensenamelo ensenamelos ensenalo abrelo abrela abramoslo veamoslo veamosla veamoslos verlo verlos veamos me interesa po pues hagamoslo vamos va quiero".split(" "));
/** «sí», «dale», «muéstramelo», «ya, muéstramelo porfa»: cinco palabras o menos, todas de afirmar. */
export function esAfirmacionCorta(texto: string): boolean {
  const w = normal(texto).replace(/[^a-zñ ]/g, " ").split(/\s+/).filter(Boolean);
  return w.length > 0 && w.length <= 5 && w.every((x) => SI_PALABRAS.has(x));
}
/** «¿Qué comuna me recomiendas?», «¿qué comuna rinde más?», «¿en qué comuna me conviene invertir?». No: cuánto subió (plusvalía por comuna,
 *  apagada), «para arrendar rápido» (va a la duda) ni dos comunas nombradas (las compara compararZonas). */
function esComunaRecomienda(texto: string): boolean {
  const t = normal(texto);
  return /\bcomunas?\b/.test(t) && /recomiend|recomendar|mejor para invertir|conviene mas|me conviene|rinde mas|mas rinde|mas rentable|es (la )?mejor|mejor comuna|cual comuna|que comuna/.test(t)
    && !/subid|subio|plusval|rapido/.test(t);
}
/** Las tres que más rinden (la misma mediana que recibe la duda: rinde-comunas.ts) y, con tope (el de la conversación o el que sale de lo
 *  que sabe, también del perfil guardado), las tres comunas
 *  con más deptos que le alcanzan y convienen (el mismo criterio que medirZona: Comprar al plazo del tope y precio bajo el tope). */
function comunaRecomienda(e: EstadoConversacion, b: B, ctx: Ctx): boolean {
  const r = ctx.rinde ?? rindeComunas(ctx.universo, ctx.uf);
  const tres = Object.entries(r.porComuna).filter(([, v]) => v.capRatePct != null).sort((a, x) => x[1].capRatePct! - a[1].capRatePct!).slice(0, 3)
    .map(([comuna, v]) => ({ comuna, pct: `${v.capRatePct!.toFixed(1).replace(".", ",")} %` }));
  if (tres.length < 3) return false;
  let alcanzan: Array<{ comuna: string; n: number }> | null = null;
  // CON TOPE, LA PARTE DEL PERFIL (tanda 5, punto 7 bis, decisión de Fabrizio): el perfil guardado no viene con el guion marcado como
  // terminado (inv_perfiles no trae financiamiento, preaprobación ni dónde), y a veces la conversación todavía no calculó el tope. Si con
  // lo que sabe hay tope, la respuesta lo lleva.
  const tope = e.tope ?? calcularTope(perfilTope(e), ctx);
  if (tope) {
    const n = new Map<string, number>();
    for (const c of ctx.universo) if (c.comprar[tope.plazo] && c.precioUF <= tope.uf) n.set(c.comuna, (n.get(c.comuna) ?? 0) + 1);
    alcanzan = Array.from(n).sort((a, x) => x[1] - a[1]).slice(0, 3).map(([comuna, k]) => ({ comuna, n: k }));
  }
  b.di("comuna_recomienda", { tres, alcanzan });
  // Una respuesta sola (como la duda): sin «elige tú» ni «no te alcanza» detrás. A mitad del guion, la pregunta pendiente sigue abierta
  // con «Seguir con las preguntas».
  if (e.modo === "guion" && e.preguntaAbierta?.tipo === "dato") b.opciones = [OPC_SEGUIR_GUION];
  else abrir(e, b, null);
  return true;
}

/** EL PASO SIGUIENTE. No muta el estado de entrada. */
/** Las opciones que no son una pregunta en espera: las dos puertas de un depto (van en su tarjeta) y quitar el filtro. */
const NO_ESPERA = (id: string) => OPCION_DE_DEPTO.test(id) || id === "filtro:quitar";
/** SUGERENCIAS DE PREGUNTAS (06-dic-2026): solo cuando Franco no espera respuesta (sin opciones ni campo, y sin una pregunta suya al final),
 *  según lo que hay en pantalla: un depto, sus 3, sin pie o sin alcance, la zona con o sin tope, o el mapa sin zona. Lo fija el tier
 *  FRANCO-BASE (§25). */
export function sugerenciasDelTurno(e: EstadoConversacion, b: B, ctx: Ctx): { estado: EstadoSugerencias | null; lista: string[] } {
  const no = { estado: null, lista: [] as string[] };
  if (e.modo === "guion" || b.campo || b.opciones.some((o) => !NO_ESPERA(o.id))) return no;
  const pa = e.preguntaAbierta;
  if (pa && pa.tipo !== "propuesta") return no;
  const conPuertas = b.opciones.some((o) => OPCION_DE_DEPTO.test(o.id));
  const ult = [...b.partes].reverse().find((x) => x.p !== "duda");
  if (ult && !conPuertas && /\?\s*$/.test(textoDe(ult, e.turno))) return no;
  const lugar = e.mirando.lugar;
  let estado: EstadoSugerencias | null = null;
  if (e.mirando.deptoAbierto || (pa?.tipo === "propuesta" && !!pa.id) || e.mirando.tres.length === 1) estado = "depto";
  else if (e.mirando.tres.length >= 2) estado = "tres";
  else if (valorDe<number>(e, "pie") === 0 || (e.tope && lugar && (verZona(e, ctx).leAlcanzan ?? 0) === 0)) estado = "sin_pie";
  else if (lugar && e.tope) estado = "zona_tope";
  else if (lugar && e.noAlDato) estado = "zona_mirar";
  else if (!lugar) estado = "mapa";
  if (!estado) return no;
  // La vecina con deptos que le alcanzan (o que convienen), entre las seis más cercanas.
  const vecina = estado === "zona_tope" && lugar ? cercanas(lugar).slice(0, 6).find((l) => nDe(verZona(e, ctx, l)) > 0)?.nombre ?? null : null;
  const lista = sugerenciasDe({ estado, vecina, hayRecomendado: estado === "zona_tope" && !!recomendado(e, ctx), preguntadas: e.preguntadas ?? [] })
    .filter((s) => s !== "Compárame los tres" || e.mirando.tres.length >= 3);
  return { estado, lista };
}

export function decidir(e0: EstadoConversacion, ev: Evento, ctx: Ctx): { estado: EstadoConversacion; decision: Decision } {
  const e: EstadoConversacion = JSON.parse(JSON.stringify(e0));
  e.turno += 1;
  const b = new B();
  const opcionesAntes = e.opciones;
  let tocoPantalla = false;
  // Escribir o tocar algo levanta la marca de silencio (la vuelven a poner el no y «Seguir mirando» de este turno).
  if (ev.tipo === "dice" || ev.tipo === "toca") delete e.calla;
  switch (ev.tipo) {
    case "empezar": e.modo = "guion"; pasoGuion(e, b, ctx); break;
    case "toca": opcion(e, b, ctx, ev.id); break;
    case "dice": dicho(e, b, ctx, ev.texto); break;
    case "mapa":
      tocoPantalla = true;
      if (ev.lugar !== undefined) irALugar(e, ev.lugar, "accion");
      if (ev.filtro) { e.mirando.filtro = { ...ev.filtro }; e.mirando.filtroFuente = "accion"; }
      subir(e, Math.max(2, e.peldano) as Peldano);
      break;
    case "abre": tocoPantalla = true; if (!e.mirando.tarjetasAbiertas.includes(ev.id)) e.mirando.tarjetasAbiertas.push(ev.id); break;
    // La persona ABRIÓ el depto (tocó «Ver este depto» y gastó el análisis): recién ahí «Quiero avanzar con este» (punto 7).
    // Abrió OTRO depto (desde el mapa o desde sus 3; revisión del preview, 04-dic, punto 3): Franco lo dice y vuelve a ofrecer avanzar,
    // aunque antes haya dicho «Seguir mirando» con el anterior. El mismo depto otra vez (la pantalla reenvía el aviso al volver del informe)
    // no dice nada.
    case "abrio":
      if (e.mirando.deptoAbierto === ev.id) { tocoPantalla = true; break; }
      e.mirando.deptoAbierto = ev.id;
      subir(e, 4);
      e.propuestas[4] = "si";
      // Firmó este depto (las dos puertas): sus detalles se abren sin costo y Franco ya lo dijo; no vuelve a ofrecer invertir.
      if (e.mirando.firmados?.includes(ev.id)) { e.propuestas[5] = "si"; tocoPantalla = true; break; }
      delete e.propuestas[5];
      if (!proponer(e, b, ctx, 5)) tocoPantalla = true;
      break;
    case "quieto":
      tocoPantalla = true;
      if (ev.escribiendo || ev.moviendo || ev.s < ctx.puntoMuertoS) break;
      if (e.preguntaAbierta && (e.preguntaAbierta.tipo === "dato" || e.preguntaAbierta.tipo === "aclarar")) break;
      if (e.preguntaAbierta?.tipo === "propuesta" || e.preguntaAbierta?.tipo === "aviso" || e.preguntaAbierta?.tipo === "alternativa") break;
      // Dijo que no o «Seguir mirando» (segunda pasada, ajuste 12): el reloj no vuelve a ofrecer un depto ni sus puertas.
      if (e.calla) break;
      puntoMuerto(e, b, ctx, false);
      break;
    case "avanzar": avanzar(e, b, ctx, ev.depto); break;
    case "firma": firmo(e, b, ctx, ev); break;
    case "cuenta":
      tocoPantalla = true; e.cuenta = true;
      // Ronda 12 (sin-pie): creó la cuenta desde «Avísame» y seguían «Crear mi cuenta» y «Seguir mirando», sin una palabra. Franco lo dice
      // y deja una salida; la cuenta para ver o firmar un depto abre ese depto y no necesita la línea.
      if (e.opciones.some((o) => o.id === "cuenta:aviso") || e.preguntaAbierta?.tipo === "aviso") { tocoPantalla = false; b.di("cuenta_lista"); abrir(e, b, null); }
      break;
    case "cerro": if (!cerroCuenta(e, b, ev)) tocoPantalla = true; break;
  }
  cerrarTresSiCambioLaVista(e, e0, b);
  retomarGuionUnaVez(e, e0, b, ev);
  // R8 · la red: una decisión que dijo algo y no terminó con un paso recibe el respaldo (el reloj quieto sin nada que decir sigue en nada).
  // Una duda no lleva respaldo: la respuesta va sola (vara estricta, tanda 3; «¿cuánto cobra un notario?» traía «Mueve el mapa…»).
  if ((b.partes.length > 0 || b.acciones.length > 0) && !terminaEnPaso(b) && !b.partes.some((x) => x.p === "duda") && !(b.descarto && b.partes.some((x) => x.p.startsWith("tema_"))) && !b.sola) respaldo(e, b, ctx);
  unaVez(e, e0, b, !!ctx.trasDuda);
  unConteo(b, e.turno);
  noRepetir(b, e.turno, e0.dichos ?? [], !e.cuenta, claveVista(e) !== claveVista(e0));
  opcionesDelMensaje(e, b);
  unaSolaRespuesta(e, e0, b);
  respuestaSola(e, e0, b);
  // «¿Cuál me recomiendas?» ya no es una píldora (06-dic-2026): es una sugerencia, y solo sale si Franco tiene a quién recomendar. Lo fija el
  // tier FRANCO-BASE (§25).
  // Lo que dijo la persona no queda sin respuesta: si todo lo que había era una propuesta ya hecha, una pregunta corta con sus botones.
  // «TE MOSTRÉ TRES. ¿DE CUÁL TE CUENTO?» NO SE REPITE (tanda 5, simulado «experto»: pidió el cap rate neto y el arriendo de los 3, insistió
  // «dame los 3 de una vez» y Franco repitió la pregunta hasta que se fue). Si la persona pide los tres, o Franco ya lo preguntó el turno
  // anterior, la pregunta va a la duda (con sus 3 en contexto) en vez de volver a preguntar de cuál.
  if (ev.tipo === "dice" && b.partes.some((x) => x.p === "tres_cual")) {
    const losTres = /\b(los (3|tres)|cada uno|de una vez|todos|uno x uno|uno por uno)\b/.test(normal(ev.texto));
    if (losTres || e0.cualEn === e0.turno) {
      b.partes = b.partes.filter((x) => x.p !== "tres_cual");
      b.opciones = b.opciones.filter((o) => !o.id.startsWith("tres:hablar:"));
      if (!b.partes.some((x) => x.p === "duda")) b.partes.push({ p: "duda", pregunta: ev.texto.trim(), sobre: null });
      delete e.cualEn;
    } else e.cualEn = e.turno;
  }
  // UNA PREGUNTA NUNCA QUEDA SIN RESPUESTA ESCRITA (tanda 4, punto A1): si los filtros de no repetir dejaron el turno sin texto (un depto ya
  // propuesto se vuelve a pedir), la pregunta va a la duda y no se abre ninguna tarjeta en silencio.
  // Y NINGUNA FRASE ESCRITA TERMINA EN SILENCIO (tanda 7, punto 5, grave: «Muéstrame los 30» no era una pregunta y quedó sin respuesta, con
  // el «Seguir mirando» de antes): sin botones que retomar, lo que no supo leer el código va a la duda, que lo contesta con el contexto.
  if (ev.tipo === "dice" && b.partes.length === 0 && (ES_PREGUNTA.test(normal(ev.texto)) || b.opciones.length === 0)) {
    b.acciones = b.acciones.filter((a) => a.tipo !== "activo" && a.tipo !== "tres");
    b.partes.push({ p: "duda", pregunta: ev.texto.trim(), sobre: null });
  }
  if (ev.tipo === "dice" && b.partes.length === 0 && b.opciones.length > 0) b.di("retomar_corto");
  retomarPendiente(e, e0, b, ev, ctx);
  // SUGERENCIAS DE PREGUNTAS (06-dic-2026, encargo de Fabrizio; sugerencias.ts): la que tocó o escribió igual ya no vuelve a salir.
  if (ev.tipo === "dice" && esSugerencia(ev.texto)) e.preguntadas = Array.from(new Set([...(e.preguntadas ?? []), claveSugerencia(ev.texto)])).slice(-24);
  const sug = b.partes.length === 0 ? { estado: null, lista: [] as string[] } : sugerenciasDelTurno(e, b, ctx);
  // La primera vez que muestra un resultado, dice una vez lo que puede hacer.
  if (sug.lista.length && !e.capacidades && sug.estado !== "mapa" && sug.estado !== "depto") { b.di("capacidades"); e.capacidades = true; }
  // Las cifras que Franco dijo en este turno (Familia 4): con ellas, «UF 756 entonces» es un acuse. Las del modelo no cuentan.
  const dichas = b.partes.filter((x) => x.p !== "duda").map((x) => textoDe(x, e.turno));
  if (dichas.length) e.cifras = cifrasDeTextos(dichas, (e0.cifras ?? []).slice(0, 8));
  // Las UF de este turno: «¿y eso en pesos?» habla de lo último que Franco dijo en UF.
  const ufd = ufDeTextos(dichas);
  if (ufd.length) e.ufDichas = ufd;
  const nada = b.partes.length === 0 && b.acciones.length === 0;
  // Lo que dijo este turno, para no repetirlo tal cual en el siguiente (un turno sin texto no lo borra).
  // Lo dicho en los últimos turnos, no solo en el anterior (ronda 7: la explicación del rinde bruto volvía dos turnos después).
  const pregunta = b.partes.find((x) => x.p === "guion" || x.p === "pedir_renta" || x.p === "pedir_pie" || x.p === "pedir_edad" || x.p === "pedir_deudas");
  if (pregunta && e.preguntaAbierta?.tipo === "dato") e.preguntoEn = { clave: e.preguntaAbierta.clave, turno: e.turno };
  if (dichas.length) e.dichos = [...dichas.map((t) => t.slice(0, 600)), ...(e0.dichos ?? [])].slice(0, 12);
  // Lo que no dijo nada deja en pantalla las opciones de antes.
  if (nada && tocoPantalla) e.opciones = opcionesAntes; else e.opciones = b.opciones;
  return {
    estado: e,
    decision: { partes: b.partes, opciones: nada && tocoPantalla ? opcionesAntes : b.opciones, acciones: b.acciones, campo: b.campo, nada, modelo: b.partes.some((x) => x.p === "duda"), clasificacion: b.clasificacion, sugerencias: sug.lista },
  };
}
