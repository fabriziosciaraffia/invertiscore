// ─────────────────────────────────────────────────────────────────────────────
// BANCO DE PREGUNTAS · LA CAPA GRATIS (fase 0, 09-dic-2026). Todo por código, con el lector simulado: cero modelo, cero red.
//   node --import tsx scripts/eval/banco/correr.ts            → corre y escribe la página (salida/banco.md) y salida/banco.json
//   node --import tsx scripts/eval/banco/correr.ts --gate     → además falla si un caso suma un tipo de falla que no está en rojas.json, o si
//                                                               una falla de rojas.json ya no sale (hay que sacarla de la lista: el banco no afloja)
//   node --import tsx scripts/eval/banco/correr.ts --anotar   → escribe rojas.json con los rojos de hoy (el punto de partida)
// Cada caso corre:
//   · «mapa, a mitad del guion»: en cada paso del guion, con cuenta y sin cuenta (y con sus 3 a la vista si el caso lo pide);
//   · «comparación abierta»: en la comparación de dos, de tres, en renta corta o con pie 30 %, según el caso.
// Un caso pasa si pasa en TODAS sus corridas. La nota de la situación es la parte de casos que pasan, en escala de 1 a 7.
// Además corre todo SIN LECTOR (las reglas solas, como cuando el lector falla o se pasa del tope) y cuenta solo las graves.
// ─────────────────────────────────────────────────────────────────────────────
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { execSync } from "node:child_process";
import { decidir, dividendoDe, type Ctx } from "../../../src/lib/franco-conversa/base/decidir";
import { estadoInicial, OPC_SEGUIR_GUION, type EstadoConversacion, type Evento } from "../../../src/lib/franco-conversa/base/estado";
import { buscarLugar } from "../../../src/lib/franco-conversa/base/zona";
import { COMPARAR_MAPA_COPY as K_CMP, COMPARAR_MAPA_MAX, conCifrasDelServidor, nombresComparar, type DeptoCmpMapa } from "../../../src/lib/explorar/comparar-mapa";
import { tarjetaCmpMapa } from "../../../src/lib/franco-conversa/base/comparar-mapa-charla";
import { columnasComparar } from "../../../src/lib/explorar/comparar-mapa-columnas";
import { claseDePin } from "../../../src/lib/explorar/capa-negociar";
import type { PinMapa } from "../../../src/lib/explorar/portal";
import { ctxBanco } from "./universo";
import { fichaDe, turno, type Pantalla, type SalidaTurno } from "./turno";
import { cifrasDe, GRAVES, juzgar, NOMBRE_CATEGORIA, textoAntes, type Antes, type Caso, type Categoria, type Falla } from "./caso";
import { CASOS_MAPA_GUION, type CasoMapa } from "./situaciones/mapa-guion";
import { CASOS_COMPARACION, COL_A, COL_B, COL_C, type CasoCmp, type Variante } from "./situaciones/comparacion";
import { familia, VEREDICTO_GUARDADO } from "./caso";
import { cruzar, revisar, type DatoDepto, type Escenario } from "./coherencia";
import { arriendoConfiable, capRate, p90ArriendoM2 } from "../../../src/lib/asesoria/tres";
import { controlesDuda, variableDuda } from "../../../src/lib/franco-conversa/base/prompt-duda";
import { CRITERIO_MD } from "../../../src/lib/franco-conversa/criterio-md";
import { CASOS_DUDA, type CasoDuda } from "./situaciones/duda";
import { sembrarDesdeFila } from "../../../src/lib/franco-conversa/base/perfil-guardado";
import { CARTEL_COPY } from "../../../src/lib/franco-conversa/base/comandos";
import { CASOS_PERFIL, type CasoPerfil, type EstadoPerfil } from "./situaciones/perfil-completo";
import { CASOS_LENTE, type CasoLente, type EstadoLente } from "./situaciones/perfil-lente";
import { ctxTope, ctxZonas } from "./universo";
import { revisarSugerencias } from "./sugerencias";
import { CASOS_ZONAS, type CasoZonas, type EstadoZonas } from "./situaciones/zonas";
import { CASOS_CODIGOS, CODIGOS_BANCO, CODIGOS_FUERA, CODIGO_MARCADO, CODIGO_SIN_PINES, type CasoCodigos, type EstadoCodigos } from "./situaciones/codigos";
import { codigoConMarca, type CodigoResuelto } from "../../../src/lib/franco-conversa/base/codigos-charla";
import { AVISO_MARCADO, AVISO_SANO, CASOS_PRECIO_BAJO, SIT_PRECIO_BAJO } from "./situaciones/precio-bajo";
import { precioBajoRadio, PRECIO_BAJO_RADIO_COPY } from "../../../src/lib/avisos/precio-bajo-radio";
import { avisarPrecioBajo } from "../../../src/lib/guia/analizar-una-vez";
import { pasoAntesDeMedirStr } from "../../../src/lib/guia/semanal-str";
import { textoBurbujaFranco } from "../../../src/lib/explorar/codigo";
import { aceptosDelPedido, INFORME_COPY, informeGenerando, informePrecioBajo } from "../../../src/lib/guia/informe-en-camino";
import { guardadoDeFilas, lineaGuardado, tablaComparacion } from "../../../src/lib/explorar/guardados";
import { metroCercano } from "../../../src/lib/explorar/lugar";
import { accionIncumplida } from "../../../src/lib/explorar/accion-pantalla";
import { METRO_STATIONS } from "../../../src/lib/metro-stations";
import { RINDE_BANCO } from "./universo";
import type { Candidato } from "../../../src/lib/asesoria/aporte";
import { CASOS_DEPTO, loQueMuestra, type CasoDepto, type LoQueMuestra, type PantallaDepto } from "./situaciones/depto";
import { CASOS_ENLACES_MAPA, SIT_ENLACES_MAPA } from "./situaciones/enlaces-mapa";
import { CASOS_MIS_DEPTOS, SIT_MIS_DEPTOS } from "./situaciones/mis-deptos";
import { CASOS_MI_PERFIL, SIT_MI_PERFIL } from "./situaciones/mi-perfil";
import { CASOS_HARIA, SIT_HARIA } from "./situaciones/lo-que-haria";
import { comunasDeFila, sinDondeDeFila } from "../../../src/lib/asesoria/lo-que-haria";
import { comunasVecinas } from "../../../src/lib/comunas-vecinas";
import { CASOS_GUION_VUELVE, SIT_GUION_VUELVE } from "./situaciones/guion-vuelve";
import { pedidoMiPerfil, topeDeConversacion } from "../../../src/lib/asesoria/mi-perfil-cuentas";
import { armarMiPerfil, motivoSinTope, type MiPerfil } from "../../../src/lib/asesoria/mi-perfil-armar";
import { PERFIL_PAGINA } from "../../../src/lib/asesoria/mi-perfil-pagina";
import { filaDeConversacion, perfilDeConversacion, perfilParaAprobada, perfilTopeSembrado, resembrarAfinado, type DatoAfinar, type PerfilConversacion } from "../../../src/lib/franco-conversa/base/perfil-guardado";
import { cuentasDelTope, type Afinar } from "../../../src/lib/asesoria/mi-perfil-cuentas";
import { calcularTope } from "../../../src/lib/franco-conversa/base/tope";
import { perfilTope as perfilTopeDeEstado } from "../../../src/lib/franco-conversa/base/decidir";
import { topeConAprobada } from "../../../src/lib/invierte-v2/puente-perfil";
import { COMPARAR_MIS_COPY, celdaOfertar, columnasMisDeptos, conFilaOfertar, etiquetaPrecio, filasAComparar, veredictoVisible } from "../../../src/lib/mis-deptos/comparar-mis";
import { cifraAlMes as cifraAlMesMapa, quienGana as quienGanaMapa } from "../../../src/lib/explorar/comparar-mapa";
import { MIS_DEPTOS_COPY, botonMisDeptos, codigoFila, filasMisDeptos, hrefFila, lineaFila, pestanasMisDeptos, puedeVerMisDeptos, tituloFila, type FilaInforme, type FilaMisDeptos, type FilaOrden } from "../../../src/lib/mis-deptos/mis-deptos";
import { aperturaDelEnlace, bienvenidaSeVe, ENLACE_COPY } from "../../../src/lib/explorar/abrir-aviso";
import { deptoDeFilaGuardada } from "../../../src/lib/explorar/fila-guardada";
import { seleccionAlEntrar } from "../../../src/lib/explorar/comparar-mapa";
import { portalDeUrl, urlDePortal } from "../../../src/lib/explorar/portal";
import { compartidoDeUrl } from "../../../src/lib/explorar/enlace-compartido";
import { COMPARTIR_COPY, lineaConPrecio } from "../../../src/lib/explorar/compartir";
import { MOTOR_MUESTRA } from "../../../src/lib/invierte-v2/muestra-motor";
import { cifrasDeDepto } from "../../../src/lib/invierte-v2/cifras-motor";
import { recomputeResultsForLegacy } from "../../../src/lib/analysis/recompute-results-for-legacy";
import { deptoDelInforme, deptoDeMisDeptos, type DeptoAbierto } from "../../../src/lib/franco-conversa/depto/depto-abierto";
import { decidirEnDepto } from "../../../src/lib/franco-conversa/depto/responder";
import { motorDelInforme, motorDeMisDeptos } from "../../../src/lib/franco-conversa/depto/motor-sim";
import type { MotorSim } from "../../../src/lib/franco-conversa/depto/simular";
import { armarRespuesta } from "../../../src/lib/franco-conversa/base/conversar";
import { AL_MODELO } from "./turno";
import type { AnalisisInput } from "../../../src/lib/types";

const DIR = __dirname;
const SALIDA = join(DIR, "salida");
const ROJAS = join(DIR, "rojas.json");
const RESPUESTA: Record<string, string> = { renta: "1.800.000", renta2: "1.000.000", edad: "35", pie: "UF 400" };

/** Los pasos del guion (como §30 de FRANCO-BASE), con cuenta o sin cuenta. */
export function pasos(ctx: Ctx, cuenta: boolean): Array<{ clave: string; e: EstadoConversacion }> {
  let e = estadoInicial({ cuenta });
  let r = decidir(e, { tipo: "empezar" }, ctx);
  e = r.estado;
  const out: Array<{ clave: string; e: EstadoConversacion }> = [];
  for (let i = 0; i < 16 && e.modo === "guion" && e.preguntaAbierta?.tipo === "dato"; i++) {
    const k = e.preguntaAbierta.clave;
    out.push({ clave: k, e });
    const op = r.decision.opciones[0];
    const ev: Evento = RESPUESTA[k] ? { tipo: "dice", texto: RESPUESTA[k] } : op ? { tipo: "toca", id: op.id } : { tipo: "dice", texto: "Ñuñoa" };
    r = decidir(e, ev, ctx);
    e = r.estado;
  }
  return out;
}
/** El mismo paso con sus 3 a la vista: Los Leones, UF 2.500, 2.700 y 2.900. */
export function conTres(e: EstadoConversacion): EstadoConversacion {
  const lugar = buscarLugar("muéstrame en metro Los Leones")?.lugar ?? null;
  return { ...e, mirando: { ...e.mirando, lugar, lugarFuente: "persona", tres: ["ll-01", "ll-02", "ll-03"] } } as unknown as EstadoConversacion;
}

/** EL PERFIL COMPLETO (tanda 4, punto A): el guion entero contestado (renta 3.000.000, pie UF 1.000, sin deudas), mirando Ñuñoa; con sus 3,
 *  con un depto propuesto y con una comparación de dos guardada en la conversación. */
const RESPUESTA_PERFIL: Record<string, string> = { renta: "3.000.000", renta2: "1.000.000", edad: "35", pie: "UF 1.000", deudas: "0" };
export function estadosPerfil(ctx: Ctx, cuenta: boolean): Array<{ clave: EstadoPerfil; e: EstadoConversacion }> {
  let e = estadoInicial({ cuenta });
  let r = decidir(e, { tipo: "empezar" }, ctx);
  e = r.estado;
  for (let i = 0; i < 20 && (e.modo === "guion" || e.preguntaAbierta?.tipo === "dato"); i++) {
    const pa = e.preguntaAbierta, op = r.decision.opciones[0];
    const ev: Evento = pa?.tipo === "dato" && RESPUESTA_PERFIL[pa.clave] ? { tipo: "dice", texto: RESPUESTA_PERFIL[pa.clave] } : op ? { tipo: "toca", id: op.id } : { tipo: "dice", texto: "Ñuñoa" };
    r = decidir(e, ev, ctx); e = r.estado;
  }
  if (!e.tope) throw new Error("el perfil completo del banco quedó sin tope");
  const perfil = decidir(e, { tipo: "dice", texto: "muéstrame en ñuñoa" }, { ...ctx, ficha: fichaDe({ intencion: "pide_ver", lugar: "Ñuñoa" }) }).estado;
  const conTresR = decidir(perfil, { tipo: "dice", texto: "muéstrame los 3" }, ctx);
  const tres = conTresR.estado;
  const propuesto = decidir(perfil, { tipo: "dice", texto: "cuál me recomiendas?" }, ctx).estado;
  if (tres.mirando.tres.length < 2 || propuesto.preguntaAbierta?.tipo !== "propuesta") throw new Error("el perfil completo del banco no llegó a sus 3 o al depto propuesto");
  const cmp = { ...tres, cmpMapa: { ids: tres.mirando.tres.slice(0, 2), turno: tres.turno - 3, ultimo: null } } as EstadoConversacion;
  const estados: Array<{ clave: EstadoPerfil; e: EstadoConversacion }> = [{ clave: "perfil", e: perfil }, { clave: "tres", e: tres }, { clave: "propuesto", e: propuesto }, { clave: "cmp", e: cmp }];
  // El perfil guardado (tanda 5, punto 7 bis): como la ruta con sesión, sembrado de inv_perfiles una vez, y mirando Ñuñoa.
  if (cuenta) {
    let g = estadoInicial({ cuenta });
    sembrarDesdeFila(g, { experiencia: "primera", renta_liquida_clp: 3_000_000, tipo_renta: "contrato", pie_uf: 1000, rango_edad: "hasta_39", otras_cuotas_clp: 0 });
    g = decidir(g, { tipo: "empezar" }, ctx).estado;
    g = decidir(g, { tipo: "dice", texto: "muéstrame en ñuñoa" }, { ...ctx, ficha: fichaDe({ intencion: "pide_ver", lugar: "Ñuñoa" }) }).estado;
    estados.push({ clave: "guardado", e: g });
  }
  return estados;
}
export const SIT_PERFIL = "El mapa con el perfil completo";
function correrPerfil(c: CasoPerfil, ctx: Ctx): Resultado {
  const corridas: Corrida[] = [];
  const graves: Falla[] = [];
  for (const cuenta of [true, false]) {
    for (const { clave, e } of estadosPerfil(ctx, cuenta)) {
      if (c.en ? !c.en.includes(clave) : clave === "guardado") continue;
      let est = e;
      for (const a of c.antes ?? []) est = turnoAntes(est, a, ctx);
      const ev: Evento = { tipo: "dice", texto: c.texto };
      const s = turno(est, ev, ctx, { ficha: c.lee ? fichaDe(c.lee) : null, colsServidor: (ids) => colsDeTres(ids, ctx, est.tope?.plazo ?? 30) });
      const donde = `${clave}${cuenta ? "" : " · sin cuenta"}`;
      const ids = s.estado.mirando.tres.length ? s.estado.mirando.tres : est.mirando.tres;
      const esc: Escenario = { clave: `perfil|${ids.join(",")}`, datos: datosMapa(ids, ctx, s.estado.tope?.plazo ?? 30, s.estado), texto: s.burbujas.join(" ").replace(AL_MODELO_RE, ""), persona: c.texto, sobreDeptos: SOBRE_DEPTOS(s.partes) };
      corridas.push({ donde, salida: s, fallas: [...juzgar(c, s, { enGuion: false, opcionesGuion: [], cuenta, antes: est, plazo: s.estado.tope?.plazo ?? 30 }), ...revisarSugerencias(s, (t) => turno(s.estado, { tipo: "dice", texto: t }, ctx, { ficha: null, colsServidor: (ids) => colsDeTres(ids, ctx, s.estado.tope?.plazo ?? 30) }))], esc });
      const s0 = turno(est, ev, ctx, { ficha: null, colsServidor: (ids) => colsDeTres(ids, ctx, est.tope?.plazo ?? 30) });
      graves.push(...juzgar(c, s0, { enGuion: false, opcionesGuion: [], cuenta, antes: est }).filter((f) => (GRAVES as readonly string[]).includes(f.cat)).map((f) => ({ ...f, detalle: `${donde}: ${f.detalle}` })));
    }
  }
  const fallas = unicas(corridas.flatMap((x) => x.fallas));
  return { caso: c, situacion: SIT_PERFIL, corridas, fallas, gravesSinLector: unicas(graves), pasa: corridas.length > 0 && !fallas.length };
}

// ── COMPARACIÓN DE DOS ZONAS ABIERTA (tanda 8, láminas 18 y 18a) ─────────────
export const SIT_ZONAS = "Comparación de dos zonas abierta";
/** Los cinco estados (situaciones/zonas.ts): con el perfil del lente (tope UF 1.590) o sin él, sin comparar o con La Florida y Macul lado a
 *  lado, y con una comparación de dos deptos abierta encima de la de comunas (`pantalla`). Con cuenta. */
export function estadosZonas(ctx: Ctx): Array<{ clave: EstadoZonas; e: EstadoConversacion; pantalla?: Pantalla; franco: string[] }> {
  let p0 = estadoInicial({ cuenta: true });
  sembrarDesdeFila(p0, { experiencia: "primera", renta_liquida_clp: 1_500_000, tipo_renta: "contrato", pie_uf: 380, rango_edad: "hasta_39", otras_cuotas_clp: 0 });
  p0 = decidir(p0, { tipo: "dice", texto: "mi pie es UF 380" }, ctx).estado;
  if (!p0.tope || p0.tope.uf !== 1590) throw new Error(`el perfil de zonas quedó con tope ${p0.tope?.uf ?? "ninguno"}, no UF 1.590`);
  const s0 = estadoInicial({ cuenta: true });
  const comparar = (e: EstadoConversacion) => turno(e, { tipo: "dice", texto: "compara La Florida con Macul" }, ctx);
  const tp = comparar(p0), ts = comparar(s0);
  const p = tp.estado, s = ts.estado;
  const ids = ctx.universo.filter((c) => c.comuna === "La Florida").slice(0, 2).map((c) => c.id);
  const pantalla: Pantalla = { ids, cols: colsDeTres(ids, ctx, 30), str: false, pie: 20, plazo: 30 };
  const tpd = turno(p, { tipo: "comparo" }, ctx, { pantalla });
  // `franco`: lo último que dijo Franco en ese estado (para el lector real de la corrida con gasto, como la ruta).
  return [{ clave: "p0", e: p0, franco: [] }, { clave: "s0", e: s0, franco: [] }, { clave: "p", e: p, franco: tp.burbujas }, { clave: "s", e: s, franco: ts.burbujas }, { clave: "pd", e: tpd.estado, pantalla, franco: tpd.burbujas }];
}
function correrZonas(c: CasoZonas, ctx: Ctx): Resultado {
  const corridas: Corrida[] = [];
  const graves: Falla[] = [];
  for (const { clave, e, pantalla } of estadosZonas(ctx)) {
    if (!c.en.includes(clave)) continue;
    let est = e;
    for (const a of c.antes ?? []) est = turnoAntes(est, a, ctx, pantalla);
    const ev: Evento = { tipo: "dice", texto: c.texto };
    const leida = c.leePor && clave in c.leePor ? c.leePor[clave] : c.lee;
    const o = { pantalla: pantalla ?? null, colsServidor: (ids: string[]) => colsDeTres(ids, ctx, est.tope?.plazo ?? 30) };
    const s = turno(est, ev, ctx, { ...o, ficha: leida ? fichaDe(leida) : null });
    corridas.push({ donde: clave, salida: s, fallas: [...juzgar(c, s, { enGuion: false, opcionesGuion: [], cuenta: true, antes: est, plazo: est.tope?.plazo ?? 30 }), ...revisarSugerencias(s, (t) => turno(s.estado, { tipo: "dice", texto: t }, ctx, { ...o, ficha: null }))] });
    const s0 = turno(est, ev, ctx, { ...o, ficha: null });
    graves.push(...juzgar(c, s0, { enGuion: false, opcionesGuion: [], cuenta: true, antes: est }).filter((f) => (GRAVES as readonly string[]).includes(f.cat)).map((f) => ({ ...f, detalle: `${clave}: ${f.detalle}` })));
  }
  const fallas = unicas(corridas.flatMap((x) => x.fallas));
  return { caso: c, situacion: SIT_ZONAS, corridas, fallas, gravesSinLector: unicas(graves), pasa: corridas.length > 0 && !fallas.length };
}

// ── EL IDENTIFICADOR DE DEPTOS (F-48213; fase 0 aprobada el 09-dic-2026) ──────
export const SIT_CODIGOS = "El identificador de deptos";
/** Los tres estados (situaciones/codigos.ts), con cuenta y sobre universoTope: el mapa en La Moneda, sus 3 a la vista (tres deptos de La
 *  Moneda) y la comparación de los dos primeros abierta en la pantalla. */
export function estadosCodigos(ctx: Ctx, sin: readonly string[] = []): Array<{ clave: EstadoCodigos; e: EstadoConversacion; pantalla?: Pantalla; tiene: ReadonlySet<string> }> {
  const m = decidir(estadoInicial({ cuenta: true }), { tipo: "dice", texto: "muéstrame en metro La Moneda" }, { ...ctx, ficha: fichaDe({ intencion: "pide_ver", lugar: "La Moneda" }) }).estado;
  const t = { ...m, mirando: { ...m.mirando, tres: ["lm-1", "lm-2", "lm-3"] } } as EstadoConversacion;
  const ids = ["lm-1", "lm-2"];
  const pantalla: Pantalla = { ids, cols: colsCodigos(ids, ctx, sin), str: false, pie: 20, plazo: 30 };
  const c = turno(t, { tipo: "comparo" }, ctx, { pantalla }).estado;
  // Lo que la pantalla tiene cargado en cada estado (los pines de la vista): el juez accion_incumplida mira si puede cumplir lo anunciado.
  const deLM = new Set(ctx.universo.filter((x) => x.id.startsWith("lm-")).map((x) => x.id));
  const u = turno(m, { tipo: "dice", texto: "muéstrame el F-48213" }, ctx, { resolver: resolverBanco(ctx, sin), codigos: codigosBanco(sin) }).estado;
  // d: la comparación de uno de La Moneda con uno de Providencia (nombres únicos: «Providencia · F-83521» es también un lugar).
  const idsD = ["lm-1", "is-1"];
  const pantallaD: Pantalla = { ids: idsD, cols: colsCodigos(idsD, ctx, sin), str: false, pie: 20, plazo: 30 };
  const d = turno(t, { tipo: "comparo" }, ctx, { pantalla: pantallaD }).estado;
  return [
    { clave: "m", e: m, tiene: deLM }, { clave: "t", e: t, pantalla, tiene: deLM }, { clave: "c", e: c, pantalla, tiene: deLM },
    { clave: "u", e: u, tiene: new Set(["lm-1"]) },
    { clave: "l", e: m, tiene: new Set(ctx.universo.filter((x) => x.id.startsWith("sl-")).map((x) => x.id)) },
    { clave: "g", e: m, tiene: new Set(["lm-1", "lm-2", "lm-3"]) },
    { clave: "d", e: d, pantalla: pantallaD, tiene: new Set([...Array.from(deLM), "is-1"]) },
  ];
}
/** Los códigos de muestra, sin los de `sin` (un depto que todavía no tiene: la noche lo sumó y el cron no lo numeró). */
export function codigosBanco(sin: readonly string[] = []): Record<string, number> {
  return Object.fromEntries(Object.entries(CODIGOS_BANCO).filter(([id]) => !sin.includes(id)));
}
/** Las columnas con el nombre que les pone el servidor (comparar-mapa-servidor.ts › nombresComparar, con el metro y el código de cada
 *  depto), no el id que usan las otras situaciones: acá el nombre es lo que se juzga. */
function colsCodigos(ids: readonly string[], ctx: Ctx, sin: readonly string[] = []): DeptoCmpMapa[] {
  const cods = codigosBanco(sin);
  const cols = colsDeTres(ids, ctx, 30);
  const nombres = nombresComparar(cols.map((x) => ({ avisoId: x.avisoId, lugar: x.avisoId.startsWith("lm-") ? "Metro La Moneda" : null, comuna: ctx.universo.find((u) => u.id === x.avisoId)?.comuna ?? "", precioUF: x.precioUF, codigo: cods[x.avisoId] ?? null })));
  return cols.map((x) => ({ ...x, nombre: nombres[x.avisoId] }));
}
/** Lo que el servidor resolvería con aviso_de_codigo (explorar/codigo-servidor.ts › resolverCodigos), sobre los códigos de muestra. */
export function resolverBanco(ctx: Ctx, sin: readonly string[] = []): (nums: number[]) => CodigoResuelto[] {
  const cods = codigosBanco(sin);
  const porCodigo = new Map(Object.entries(cods).map(([id, n]) => [n, id]));
  const existe = (pedido: number, codigo: number, fusionadoDe: number | null): CodigoResuelto | null => {
    const id = porCodigo.get(codigo);
    const c = id ? ctx.universo.find((u) => u.id === id) : null;
    if (!id || !c) return null;
    return { pedido, tipo: "existe", codigo, avisoId: id, lugar: metroCercano(c.lat, c.lng)?.nombre ?? c.comuna, precioUF: c.precioUF, fusionadoDe };
  };
  return (nums) => nums.map((n): CodigoResuelto => {
    const a = CODIGOS_FUERA.absorbidos[n];
    if (a != null) return existe(n, a, n) ?? { pedido: n, tipo: "no_existe" };
    // El aviso con la marca de precio bajo el radio: aviso_de_codigo lo da por publicado y la marca (con las cifras de la noche) lo
    // pasa a no publicado, como el servidor (codigo-servidor.ts › resolverCodigos).
    if (n === CODIGO_MARCADO.codigo) return codigoConMarca({ pedido: n, tipo: "existe", codigo: n, avisoId: CODIGO_MARCADO.avisoId, lugar: CODIGO_MARCADO.lugar, precioUF: CODIGO_MARCADO.precioUF, fusionadoDe: null }, CODIGO_MARCADO);
    if (n === CODIGO_SIN_PINES.codigo) return { pedido: n, tipo: "existe", codigo: n, avisoId: CODIGO_SIN_PINES.avisoId, lugar: CODIGO_SIN_PINES.lugar, precioUF: CODIGO_SIN_PINES.precioUF, fusionadoDe: null };
    const np = CODIGOS_FUERA.noPublicados[n];
    if (np) return { pedido: n, tipo: "no_publicado", codigo: n, lugar: np.lugar };
    return existe(n, n, null) ?? { pedido: n, tipo: "no_existe" };
  });
}
function correrCodigos(c: CasoCodigos, ctx: Ctx): Resultado {
  const corridas: Corrida[] = [];
  const graves: Falla[] = [];
  const sin = c.sinCodigo ?? [];
  for (const { clave, e, pantalla, tiene } of estadosCodigos(ctx, sin)) {
    if (!c.en.includes(clave)) continue;
    let est = e;
    const conPantalla = clave === "c" || clave === "d";
    for (const a of c.antes ?? []) est = turnoAntes(est, a, ctx, conPantalla ? pantalla : undefined);
    const ev: Evento = c.comparo ? { tipo: "comparo" } : { tipo: "dice", texto: c.texto };
    // La pantalla tiene la comparación abierta solo en «c» (o en el evento que la abre); en «t» sus cifras solo sirven para abrirla.
    const o = { pantalla: conPantalla || c.comparo ? pantalla ?? null : null, colsServidor: (ids: string[]) => colsCodigos(ids, ctx, sin), resolver: resolverBanco(ctx, sin), codigos: codigosBanco(sin) };
    const s = turno(est, ev, ctx, { ...o, ficha: c.lee ? fichaDe(c.lee) : null });
    const j = { enGuion: false, opcionesGuion: [], cuenta: true, antes: est, plazo: 30, cols: pantalla?.cols, colsTres: clave === "t" ? colsCodigos(est.mirando.tres, ctx, sin) : undefined };
    // LO QUE FRANCO ANUNCIA, LA PANTALLA LO HACE (revisión del paso 3): con lo que la pantalla tiene cargado y lo que el servidor le puede dar.
    const incumple = (x: typeof s): Falla[] => accionIncumplida(x.burbujas.join(" "), x.r.acciones as Array<{ tipo: string; ids?: string[]; agregar?: boolean }>, { tiene: (id) => tiene.has(id), cargable: (id) => ctx.universo.some((u) => u.id === id), max: COMPARAR_MAPA_MAX }).map((d) => ({ cat: "accion_incumplida" as const, detalle: d }));
    corridas.push({ donde: clave, salida: s, fallas: [...juzgar(c, s, j), ...incumple(s), ...revisarSugerencias(s, (t) => turno(s.estado, { tipo: "dice", texto: t }, ctx, { ...o, ficha: null }))] });
    const s0 = turno(est, ev, ctx, { ...o, ficha: null });
    graves.push(...incumple(s0).map((f) => ({ ...f, detalle: `${clave}: ${f.detalle}` })));
    graves.push(...juzgar(c, s0, j).filter((f) => (GRAVES as readonly string[]).includes(f.cat)).map((f) => ({ ...f, detalle: `${clave}: ${f.detalle}` })));
  }
  const fallas = unicas(corridas.flatMap((x) => x.fallas));
  return { caso: c, situacion: SIT_CODIGOS, corridas, fallas, gravesSinLector: unicas(graves), pasa: corridas.length > 0 && !fallas.length };
}

// ── LA VISTA Y EL CHAT DICEN LO MISMO DE UN NO CONVIENE (13-dic-2026, decisión de Fabrizio) ──────────────
// En la comparación, un No conviene mostraba rayas en la vista (el mapa lo trae sin cifras, decisión del 25-nov) mientras el chat daba su
// arriendo, su rinde y su flujo, leídos en el servidor. Ahora la vista pide esas mismas cifras (/api/explorar/pines → columnasDelServidor)
// y las pone en sus columnas No conviene (comparar-mapa.ts › conCifrasDelServidor). El caso arma la comparación de la prueba de Claude —un
// Comprar de La Moneda y un No conviene como el F-79373 «Universidad de Santiago» (UF 2.300, $265.000, −$135.975)—: el chat con las
// columnas del servidor y la vista con los pines del mapa más lo que devuelve el servidor, por la MISMA función que dibuja la vista
// (comparar-mapa-columnas.ts › columnasComparar). Arriendo, rinde y lo del mes tienen que decir lo mismo en las dos, columna por columna.
// El banco no tiene No conviene en su universo (todos sus deptos convienen): el del caso es sintético, con las cifras del aviso real.
// ── EL TOPE EN CERO EN EL CHAT (16-dic-2026, ajuste 5 de Fabrizio al paso 6) ─────────────
// La conversación de verdad, por el mismo camino que la ruta y sin modelo: una cuenta con renta de $600.000 y $500.000 en otras cuotas
// (las deudas se comen el crédito) dice su pie y Franco calcula el tope. La tarjeta tiene que decir que no le alcanza, nunca «UF 0».
const CASO_TOPE_CERO: Caso = { id: "TC-01", fuente: "pedido-fabrizio", texto: "mi pie es UF 100", espera: { accion: "codigo" }, nota: "16-dic-2026: renta $600.000 con $500.000 en otras cuotas; la tarjeta del tope en cero dice «Con tu perfil de hoy no te alcanza para un crédito.», sin «UF 0»" };
function correrTopeCero(ctx: Ctx): Resultado {
  const e = estadoInicial({ cuenta: true });
  sembrarDesdeFila(e, { experiencia: "primera", renta_liquida_clp: 600_000, tipo_renta: "contrato", rango_edad: "hasta_39", otras_cuotas_clp: 500_000 });
  const s = turno(e, { tipo: "dice", texto: CASO_TOPE_CERO.texto }, ctx);
  const fallas: Falla[] = [];
  const t = s.r.mensajes.find((m) => m.tipo === "tarjeta") as Extract<(typeof s.r.mensajes)[number], { tipo: "tarjeta" }> | undefined;
  // Piso de cobertura: el perfil tiene que dejar el tope en cero (si no, el caso no prueba nada).
  if (s.estado.tope?.uf !== 0) fallas.push({ cat: "falta_lo_esperado", detalle: `el perfil no dejó el tope en cero (quedó en ${s.estado.tope?.uf ?? "ninguno"})` });
  if (!t) fallas.push({ cat: "falta_lo_esperado", detalle: "Franco no mostró la tarjeta del tope" });
  else if (t.uf !== 0 || t.texto !== CARTEL_COPY.sinCreditoChat) fallas.push({ cat: "falta_lo_esperado", detalle: `la tarjeta dice «${t.texto}» (UF ${t.uf})` });
  const todo = [...s.burbujas, t?.texto ?? ""].join(" ");
  if (/UF\s*0\b/.test(todo)) fallas.push({ cat: "sobra", detalle: `dice «UF 0»: «${todo}»` });
  // ⚠ ACTA 17-dic-2026 (ajustes de Fabrizio al paso 6, punto 4): con el tope en cero, ninguna burbuja promete «cuántos te alcanzan».
  if (/te alcanzan/i.test(todo)) fallas.push({ cat: "sobra", detalle: `con el tope en cero promete «cuántos te alcanzan»: «${todo}»` });
  if (!s.burbujas.some((x) => /cuántos convienen/.test(x))) fallas.push({ cat: "falta_lo_esperado", detalle: `ninguna burbuja ofrece «cuántos convienen»: «${s.burbujas.join(" | ")}»` });
  return { caso: CASO_TOPE_CERO, situacion: SIT_PERFIL, corridas: [{ donde: "c", salida: s, fallas }], fallas: unicas(fallas), gravesSinLector: unicas(fallas.filter((f) => (GRAVES as readonly string[]).includes(f.cat))), pasa: !fallas.length };
}

const CASO_VISTA_CHAT: Caso = { id: "VC-01", fuente: "pedido-fabrizio", texto: "(la comparación abierta con un No conviene: lo que dice la vista contra lo que dice el chat)", espera: { accion: "cualquiera" }, nota: "13-dic-2026: la vista pide al servidor las cifras de los No conviene de la comparación" };
function correrVistaChat(ctx: Ctx): Resultado {
  const [comprar] = colsDeTres(["lm-1"], ctx, 30);
  const no: DeptoCmpMapa = { avisoId: "vc-no-1", nombre: "vc-no-1", dormitorios: 2, m2: 48, banos: 1, precioUF: 2300, arriendo: 265_000, rindePct: null, flujo: -135_975, clase: "no", score: 41 };
  no.rindePct = Math.round(((no.arriendo! * 12) / (no.precioUF * ctx.uf)) * 1000) / 10;
  const chatCols = [comprar, no];
  // El chat: la comparación abierta con las columnas del servidor, por el mismo camino que la ruta.
  const t = estadosCodigos(ctx).find((x) => x.clave === "t")!.e;
  const pantalla: Pantalla = { ids: chatCols.map((c) => c.avisoId), cols: chatCols, str: false, pie: 20, plazo: 30 };
  const s = turno(t, { tipo: "comparo" }, ctx, { pantalla });
  // La vista: los pines como los trae el mapa (el No conviene sin cifras) y lo que el servidor devuelve para la comparación.
  const pin = (c: DeptoCmpMapa, veredicto: string, conCifras: boolean): PinMapa => ({ avisoId: c.avisoId, comuna: "Santiago", lat: -33.44, lng: -70.65, m2: c.m2 ?? 0, dormitorios: c.dormitorios ?? 0, banos: c.banos ?? null, tipologia: null, precioUF: c.precioUF, veredicto, score: c.score, flujo: conCifras ? c.flujo : null, arriendo: conCifras ? c.arriendo : null, alta: null });
  const pines = [pin(comprar, "COMPRAR", true), pin(no, "BUSCAR OTRA", false)];
  const servidor = Object.fromEntries(chatCols.map((c) => [c.avisoId, { arriendo: c.arriendo, flujo: c.flujo }]));
  const vistaCols = columnasComparar(conCifrasDelServidor(pines, (p) => claseDePin(p) === "no", servidor), { uf: ctx.uf, flujo: (p) => p.flujo, lugar: () => null });
  const fallas: Falla[] = [];
  const msg = s.r.mensajes.find((m) => m.tipo === "comparacion_mapa") as Extract<(typeof s.r.mensajes)[number], { tipo: "comparacion_mapa" }> | undefined;
  if (!msg) fallas.push({ cat: "falta_lo_esperado", detalle: "el chat no abrió la tabla de la comparación" });
  const enVista = tarjetaCmpMapa(vistaCols, { str: false, pie: 20, plazo: 30 });
  for (const k of [K_CMP.arriendo, K_CMP.rinde, "Al mes"]) {
    const a = msg?.filas.find((f) => f.k === k)?.v ?? [], b = enVista.filas.find((f) => f.k === k)?.v ?? [];
    // Piso de cobertura: la fila existe en las dos y el No conviene tiene cifra (una raya en las dos también «coincidiría»).
    if (a.length !== 2 || b.length !== 2) { fallas.push({ cat: "falta_lo_esperado", detalle: `falta la fila «${k}» (chat ${a.length}, vista ${b.length})` }); continue; }
    if (b[1] === "—") fallas.push({ cat: "cifra_distinta", detalle: `«${k}» del No conviene: la vista muestra una raya y el chat dice ${a[1]}` });
    a.forEach((v, i) => { if (v !== b[i]) fallas.push({ cat: "cifra_distinta", detalle: `«${k}» de la columna ${i + 1}: el chat dice ${v} y la vista ${b[i]}` }); });
  }
  return { caso: CASO_VISTA_CHAT, situacion: SIT_CODIGOS, corridas: [{ donde: "c", salida: s, fallas }], fallas: unicas(fallas), gravesSinLector: unicas(fallas.filter((f) => (GRAVES as readonly string[]).includes(f.cat))), pasa: !fallas.length };
}

// ── LOS AVISOS MAL PUBLICADOS: «ANALIZAR ESTE» Y LOS GUARDADOS (11-dic-2026; situaciones/precio-bajo.ts) ─────────────
// No son turnos de la conversación: la salida que se guarda es la de un turno neutro con lo que la pantalla diría, para la página.
function salidaPantalla(ctx: Ctx, texto: string): SalidaTurno {
  const m = estadosCodigos(ctx).find((x) => x.clave === "m")!.e;
  return { ...turno(m, { tipo: "dice", texto: "hola" }, ctx), via: "nada", burbujas: [texto] };
}
function resultadoPB(caso: Caso, ctx: Ctx, texto: string, fallas: Falla[]): Resultado {
  const f = unicas(fallas);
  return { caso, situacion: SIT_PRECIO_BAJO, corridas: [{ donde: "pantalla", salida: salidaPantalla(ctx, texto), fallas: f }], fallas: f, gravesSinLector: f.filter((x) => (GRAVES as readonly string[]).includes(x.cat)), pasa: !f.length };
}
/** PB-01 (caso c): «Analizar este» de un aviso marcado avisa antes de gastar el crédito, con la frase de Fabrizio; aceptado, cobra. */
function correrPrecioBajoAnalizar(ctx: Ctx): Resultado {
  const fallas: Falla[] = [];
  const marca = precioBajoRadio(AVISO_MARCADO.precioUF, AVISO_MARCADO.m2, AVISO_MARCADO.venta);
  if (!marca) fallas.push({ cat: "falta_lo_esperado", detalle: "el aviso del caso no lleva la marca (UF 900 por 45 m² con las ventas a UF 70 el m²)" });
  if (precioBajoRadio(AVISO_SANO.precioUF, AVISO_SANO.m2, AVISO_SANO.venta)) fallas.push({ cat: "sobra", detalle: "un aviso sobre el corte (UF 1.950) lleva la marca" });
  // Lo que la ruta le pasa al orquestador (guia/analizar › precioBajo) y lo que decide antes de cobrar.
  const piezas = (acepto: boolean) => (marca ? { acepto } : null);
  if (!avisarPrecioBajo({ cobrado: false, precioBajo: piezas(false) })) fallas.push({ cat: "falta_lo_esperado", detalle: "«Analizar este» cobra un aviso marcado sin avisar antes" });
  if (avisarPrecioBajo({ cobrado: false, precioBajo: piezas(true) })) fallas.push({ cat: "sobra", detalle: "aceptado el aviso, vuelve a avisar en vez de analizar" });
  if (avisarPrecioBajo({ cobrado: true, precioBajo: piezas(false) })) fallas.push({ cat: "sobra", detalle: "avisa con el crédito ya gastado en otra solicitud" });
  if (avisarPrecioBajo({ cobrado: false, precioBajo: null })) fallas.push({ cat: "sobra", detalle: "avisa sin la marca" });
  // El texto y el pedido de «Analizarlo igual»: el del precio no acepta un cambio de veredicto que venga después.
  if (INFORME_COPY.precioBajo !== "El precio de este aviso es muy bajo para su zona. Puede estar mal publicado.") fallas.push({ cat: "falta_lo_esperado", detalle: `el aviso no dice la frase de Fabrizio («${INFORME_COPY.precioBajo}»)` });
  const pedido = aceptosDelPedido(new Set(["precio-bajo"]));
  if (pedido.aceptoPrecioBajo !== true || "aceptoCambio" in pedido) fallas.push({ cat: "sobra", detalle: "aceptar el aviso del precio no se pide como tal (o acepta también un cambio de veredicto)" });
  if (informePrecioBajo(informeGenerando("La Moneda · F-70707", null)).paso !== "precio-bajo") fallas.push({ cat: "falta_lo_esperado", detalle: "el pop-up no pasa al aviso del precio" });
  return resultadoPB(CASOS_PRECIO_BAJO[0], ctx, INFORME_COPY.precioBajo, fallas);
}
/** PB-03 (caso c en renta corta, 12-dic-2026): «Analizar este» en renta corta avisa igual que en renta larga, y antes de medir (la
 *  medición fina se paga al proveedor) y de cobrar; aceptado, mide y sigue; sin la marca, mide sin avisar. */
function correrPrecioBajoAnalizarStr(ctx: Ctx): Resultado {
  const fallas: Falla[] = [];
  const marca = precioBajoRadio(AVISO_MARCADO.precioUF, AVISO_MARCADO.m2, AVISO_MARCADO.venta);
  const pieza = (acepto: boolean) => (marca ? { acepto } : null);
  if (pasoAntesDeMedirStr({ precioBajo: pieza(false) }) !== "precio-bajo") fallas.push({ cat: "falta_lo_esperado", detalle: "«Analizar este» en renta corta mide y cobra un aviso marcado sin avisar antes" });
  if (pasoAntesDeMedirStr({ precioBajo: pieza(true) }) !== "medir") fallas.push({ cat: "sobra", detalle: "en renta corta, aceptado el aviso, vuelve a avisar en vez de medir" });
  if (pasoAntesDeMedirStr({ precioBajo: null }) !== "medir") fallas.push({ cat: "sobra", detalle: "en renta corta avisa sin la marca" });
  return resultadoPB(CASOS_PRECIO_BAJO.find((c) => c.id === "PB-03")!, ctx, INFORME_COPY.precioBajo, fallas);
}
/** PB-02 (caso d): en los guardados, el aviso marcado dice «Precio por revisar» en vez del veredicto, en la fila y en la comparación. */
function correrPrecioBajoGuardados(ctx: Ctx): Resultado {
  const fallas: Falla[] = [];
  const fila = (a: typeof AVISO_MARCADO | typeof AVISO_SANO) => guardadoDeFilas({ avisoId: "mk-1", comuna: "Santiago", m2: a.m2, tipologia: "1D1B", activo: true, informeId: null, resumen: null, evaluacion: { precioUF: a.precioUF, veredicto: a.veredicto, score: a.score, flujo: a.flujo, arriendo: a.arriendo, venta: a.venta } });
  const marcado = fila(AVISO_MARCADO), sano = fila(AVISO_SANO);
  const linea = lineaGuardado(marcado);
  if (linea !== PRECIO_BAJO_RADIO_COPY.porRevisar) fallas.push({ cat: linea.includes("Comprar") ? "sobra" : "falta_lo_esperado", detalle: `la fila del guardado marcado dice «${linea}», no «Precio por revisar»` });
  const tabla = tablaComparacion([marcado, sano], ctx.uf);
  const v = tabla.find((f) => f.dato === "Veredicto")?.valores ?? [];
  if (v[0] !== PRECIO_BAJO_RADIO_COPY.porRevisar) fallas.push({ cat: "sobra", detalle: `la comparación de los guardados le da «${v[0] ?? "—"}» al marcado` });
  // ⚠ ACTA 15-dic-2026 (paso 6 del recorrido, punto 2, decisión de Fabrizio): la fila «Flujo mensual» pasa a «Te sobran o pones al mes».
  // Sin la fila, `fl[0]` es undefined y cae como «sobra»: la ausencia no pasa por verde.
  const fl = tabla.find((f) => f.dato === "Te sobran o pones al mes")?.valores ?? [];
  if (fl[0] !== "—") fallas.push({ cat: "sobra", detalle: `la comparación le da un flujo al marcado (${fl[0]}), sacado del precio mal publicado` });
  // El rinde sale del mismo precio (arriendo sobre precio): con UF 900 un 520.000 al mes da un rinde inflado (lo cazó la revisión visual).
  // ⚠ ACTA 16-dic-2026 (ajustes de Fabrizio al paso 6, punto 2): «Rinde» y «Rinde al año» del mapa y de Comparar pasan a «Rinde al año (bruto)» (RINDE_BRUTO); la tarjeta lleva la cifra sola («5,8 %»).
  const rd = tabla.find((f) => f.dato === "Rinde al año (bruto)")?.valores ?? [];
  if (rd[0] !== "—" || rd[1] === "—") fallas.push({ cat: "sobra", detalle: `la comparación le da un rinde al marcado (${rd[0]}), sacado del precio mal publicado, o se lo quita al sano (${rd[1]})` });
  // Piso de cobertura: el que no lleva la marca sigue con su veredicto (una regla que borre todos los veredictos también «pasaría»).
  if (!/^Comprar · 85/.test(lineaGuardado(sano)) || !/^Comprar · 85/.test(v[1] ?? "")) fallas.push({ cat: "falta_lo_esperado", detalle: `el guardado sin la marca perdió su veredicto («${lineaGuardado(sano)}»)` });
  return resultadoPB(CASOS_PRECIO_BAJO.find((c) => c.id === "PB-02")!, ctx, linea, fallas);
}

// ── MIS DEPTOS (15-dic-2026; láminas 21 y 21a) ──────────────────────────────
function resultadoMD(id: string, ctx: Ctx, filas: readonly FilaMisDeptos[], marcados: readonly string[], fallas: Falla[], comparacion?: string): Resultado {
  const f = unicas(fallas);
  const caso = CASOS_MIS_DEPTOS.find((c) => c.id === id)!;
  if (comparacion != null) return { caso, situacion: SIT_MIS_DEPTOS, corridas: [{ donde: "pantalla", salida: salidaPantalla(ctx, comparacion), fallas: f }], fallas: f, gravesSinLector: f.filter((x) => (GRAVES as readonly string[]).includes(x.cat)), pasa: !f.length };
  // Lo que se ve, en texto: cada fila como la dibuja la vista, y el botón.
  const boton = botonMisDeptos(filas, marcados);
  const texto = [...filas.map((x) => [tituloFila(x), codigoFila(x), lineaFila(x), x.tipo === "orden" ? `${x.estado.chip} · ${MIS_DEPTOS_COPY.paso(x.camino.actual, x.camino.total)}` : MIS_DEPTOS_COPY.conInforme, x.publicado ? null : MIS_DEPTOS_COPY.yaNoEsta].filter(Boolean).join(" | ")), boton ? `[${boton.texto}]` : "(sin botón)"].join("\n");
  return { caso, situacion: SIT_MIS_DEPTOS, corridas: [{ donde: "pantalla", salida: salidaPantalla(ctx, texto), fallas: f }], fallas: f, gravesSinLector: f.filter((x) => (GRAVES as readonly string[]).includes(x.cat)), pasa: !f.length };
}
// ── MI PERFIL (15-dic-2026; láminas 16, 16a y 16b) ──────────────────────────
/** La página como texto, con las cuentas de mi-perfil-cuentas.ts sobre el universo del banco: la tarjeta del tope, las razones, los 3 y
 *  «Lo que mejora». En MP-01 y MP-03 se le pregunta además a Franco, con la fila sembrada, «¿hasta cuánto me alcanza?». */
function correrMiPerfil(id: string, ctx: Ctx): Resultado {
  const fallas: Falla[] = [];
  const falta = (d: string) => fallas.push({ cat: "falta_lo_esperado", detalle: d });
  const sobra = (d: string) => fallas.push({ cat: "sobra", detalle: d });
  const m = { tasaPct: ctx.tasaPct, uf: ctx.uf };
  const P = PERFIL_PAGINA;
  // La fila como la deja la conversación nueva (qa-puertac-c, 15-dic-2026): sin tipo de perfil ni aporte, objetivo «ambas».
  const medias: Record<string, unknown> = { renta_liquida_clp: 3_000_000, tipo_renta: "contrato", pie_uf: 963, rango_edad: "50_54", objetivo: "ambas", aporte_mensual_clp: null, tope_supuestos: { pendientes: ["objetivo", "aporte"] } };
  let burbujasFranco: string[] = [];
  const deFranco = (f: Record<string, unknown>): number | null => {
    const e = estadoInicial({ cuenta: true });
    sembrarDesdeFila(e, f);
    const tarjeta = (r: SalidaTurno["r"]) => (r.acciones.find((a) => a.tipo === "tarjeta_tope") as { uf?: number } | undefined)?.uf ?? null;
    const s1 = turno(e, { tipo: "dice", texto: "¿hasta cuánto me alcanza?" }, ctx);
    burbujasFranco = s1.burbujas;
    // Corrección 4 de Fabrizio (15-dic-2026): responde de inmediato con la cifra de la página, sin preguntar antes si compra solo.
    if (s1.r.opciones.some((o) => o.id === "g:compra:solo")) { falta("Franco pregunta si compra solo antes de dar el tope"); return null; }
    return tarjeta(s1.r);
  };
  const lineas: string[] = [];
  // La página como la arma el servidor (paso 6, láminas 22 a 22e, 18-dic-2026): la MISMA función (armarMiPerfil) con el universo del banco.
  const pagina = (f: Record<string, unknown>, aprob: { montoUF: number; banco: string | null; vigenteHasta: string | null } | null = null): MiPerfil => {
    const r = armarMiPerfil(f, { m, aprob, enRevision: false, universo: ctx.universo, rindeMaxTres: ctx.rindeMaxTres });
    const e = r.estado;
    if (e.k === "con_tope" && r.tope) lineas.push(P.alcanza, `UF ${r.tope.topeUF.toLocaleString("es-CL")}`, r.dentro != null ? P.revise(r.revisados, r.dentro).map((x) => x.t).join("") : "", P.verAlcanzan);
    else if (e.k === "medias") lineas.push(P.medias.t(e.faltan.length), P.medias.c(e.faltan.length), P.medias.boton);
    else if (e.k === "no_alcanza") lineas.push(P.noAlcanza.t(e.cerca), P.noAlcanza.c(e.topeUF, e.desde, motivoSinTope(r)),
      ...e.caminos.map((c) => (c.k === "pie" ? `${P.noAlcanza.pie.t(c.masUF)} · ${P.noAlcanza.pie.c(c.topeUF)}` : c.k === "deudas" ? `${P.noAlcanza.deudas.t} · ${P.noAlcanza.deudas.c(c.topeUF)}` : `${P.noAlcanza.renta.t} · ${P.noAlcanza.renta.c(c.masCLP, c.topeUF)}`)));
    lineas.push(`${P.perfil.k} · ${r.faltan.length ? P.perfil.nDe(6 - r.faltan.length) : P.perfil.completo}`,
      `${P.perfil.aporte.k}: ${r.faltan.includes("aporte") || r.datos.aporte == null ? P.perfil.falta : P.perfil.aporte.v(r.datos.aporte)}`);
    if (!r.aprobada) lineas.push(P.paraAfinar.k);
    lineas.push(P.camino.paso(r.pasos.actual));
    if (r.tres.length && r.tope) lineas.push(P.tres, P.tresLinea({ donde: "convenga", comunas: [], topeUF: r.tope.topeUF, aporte: r.datos.aporte }),
      ...r.tres.map((x) => { const fl = x.flujo != null ? P.flujo(x.flujo) : null; return `${x.comuna} · ${x.dormitorios}D · UF ${x.precioUF.toLocaleString("es-CL")}${fl ? ` · ${fl.k} ${fl.v}` : ""}`; }));
    return r;
  };
  if (id === "MP-01") {
    const r = pagina(medias);
    const franco = deFranco(medias);
    if (!r.tope) falta("con la fila a medias la página no tiene tope");
    else if (franco == null) falta("Franco no muestra su tarjeta del tope con la fila sembrada");
    else if (franco !== r.tope.topeUF) falta(`la página dice UF ${r.tope.topeUF} y Franco UF ${franco}`);
    // Y cuántos le alcanzan: el mismo número que la tarjeta de la página («te alcanzan N de los que convienen»).
    else if (!burbujasFranco.some((x) => x.includes(`te alcanzan ${(r.dentro ?? 0).toLocaleString("es-CL")} de los que convienen`))) falta(`la página dice ${r.dentro} deptos dentro y Franco no («${burbujasFranco.join(" ")}»)`);
    // Paso 6 (decisión 15): el aporte NULL de la asesoría vieja cuenta como «Falta».
    if (!lineas.some((l) => l === `${P.perfil.aporte.k}: ${P.perfil.falta}`)) falta("sin aporte la fila no dice «Falta»");
  } else if (id === "MP-02") {
    const r = pagina({ ...medias, aporte_mensual_clp: 110_000 });
    if (!lineas.some((l) => l === `${P.perfil.aporte.k}: Hasta $110.000`)) falta("con aporte la fila no dice «Hasta $110.000»");
    if (r.tres.length && !lineas.some((l) => l.includes("poniendo $110.000 o menos al mes"))) falta("la línea de los 3 no dice el aporte");
    if (r.tres.some((x) => -(x.flujo ?? 0) > 110_000)) sobra("entre los 3 hay uno que exige poner más de lo que pondría");
    if (r.tope && r.tres.some((x) => x.precioUF > r.tope!.topeUF)) sobra("entre los 3 hay uno sobre el tope");
  } else if (id === "MP-03") {
    const aprob = { montoUF: 4200, banco: "Banco de prueba", vigenteHasta: "2027-06-30" };
    const pt = perfilTopeSembrado(medias);
    const tope = topeConAprobada(perfilParaAprobada(pt), aprob, m);
    const r = pagina({ ...medias, aporte_mensual_clp: 110_000 }, aprob);
    lineas.push(P.razonAprobada.t, P.razonAprobada.c);
    if (!(tope > 0) || r.tope?.topeUF !== tope) falta(`con preaprobación la página no da el tope de la preaprobación (${r.tope?.topeUF} y ${tope})`);
    if (tope === topeDeConversacion(pt, m)) falta("con preaprobación el tope sigue siendo el de la renta (el caso no ejercita la preaprobación)");
    if (lineas.includes(P.paraAfinar.k)) sobra("con preaprobación sigue «Para afinar»");
    if (r.pasos.actual !== 4 || !r.pasos.hechos.slice(0, 3).every(Boolean)) falta("con preaprobación los pasos 1 a 3 no tienen visto");
  } else if (id === "MP-04") {
    // Paso 6 (22e): con un pie que no alcanza al más barato que conviene, «Hoy todavía no te alcanza» con el precio desde el que parten.
    const r = pagina({ ...medias, pie_uf: 60 });
    const e = r.estado;
    const minimo = Math.min(...ctx.universo.filter((c) => c.comprar[30]).map((c) => c.precioUF));
    if (e.k !== "no_alcanza") falta(`con UF 60 de pie el estado es ${e.k}`);
    else if (!e.desde || e.desde.precioUF !== minimo) falta(`no dice desde cuánto parten los que convienen (${e.desde?.precioUF} y ${minimo})`);
    if (r.tres.length) sobra("sin alcance salen los 3");
  } else if (id === "MP-05") {
    // Paso 6 (22e, «Qué te falta»): cada camino llega de verdad al precio desde el que parten, con la misma regla del tope.
    // Un pie que deja el tope en ~75 % del más barato que conviene: no alcanza, pero con caminos posibles (el universo cambia de noche).
    const pt0 = perfilTopeSembrado(medias);
    const minimo = Math.min(...ctx.universo.filter((c) => c.comprar[30]).map((c) => c.precioUF));
    let pieBase = 10;
    while (pieBase < 5000 && (topeDeConversacion({ ...pt0, pieUF: pieBase + 10 }, m) ?? 0) < minimo * 0.75) pieBase += 10;
    const r = pagina({ ...medias, pie_uf: pieBase });
    const e = r.estado;
    if (e.k !== "no_alcanza" || !e.desde) falta(`con UF ${pieBase} de pie el estado es ${e.k}`);
    else {
      if (!e.caminos.length) falta("sin alcance no hay ningún camino");
      for (const c of e.caminos) if (c.topeUF < e.desde.precioUF) sobra(`el camino «${c.k}» no llega al precio (UF ${c.topeUF} y UF ${e.desde.precioUF})`);
      const pie = e.caminos.find((c) => c.k === "pie");
      const pt = perfilTopeSembrado(medias);
      if (pie && pie.k === "pie" && topeDeConversacion({ ...pt, pieUF: pieBase + pie.masUF }, m) !== pie.topeUF) falta("el camino del pie no pasa por la misma regla del tope");
      if (pie && pie.k === "pie" && (topeDeConversacion({ ...pt, pieUF: pieBase + pie.masUF - 10 }, m) ?? 0) >= e.desde.precioUF) sobra("el camino del pie pide más pie del que hace falta");
    }
  } else if (["MP-07", "MP-08", "MP-09", "MP-10", "MP-11", "MP-12", "MP-13", "MP-14", "MP-15"].includes(id)) {
    afinarBanco(id, ctx, m, lineas, falta, sobra);
  } else if (id === "MP-06") {
    // Paso 6 (decisión 2 de la FASE 0, 18-dic-2026): sin máximo de producto, un tope técnico de $5.000.000 contra errores de tipeo.
    for (const [x, okEsperado] of [[0, true], [300_001, true], [110_000, true], [5_000_000, true], [5_000_001, false], [-1, false], [1.5, false]] as const) {
      const ok = pedidoMiPerfil({ aporte: x }) != null;
      lineas.push(`${x}: ${ok ? "se guarda" : "no se guarda"}`);
      if (ok !== okEsperado) (ok ? sobra : falta)(`el aporte ${x} ${ok ? "se guarda" : "no se guarda"}`);
    }
  }
  const f = unicas(fallas);
  const caso = CASOS_MI_PERFIL.find((c) => c.id === id)!;
  const texto = lineas.join("\n");
  if (/\bpide\b|cap rate/i.test(texto.replace(/pide poner más/, ""))) f.push({ cat: "sobra", detalle: "la página dice «pide» o «cap rate»" });
  return { caso, situacion: SIT_MI_PERFIL, corridas: [{ donde: "pantalla", salida: salidaPantalla(ctx, texto), fallas: f }], fallas: f, gravesSinLector: f.filter((x) => (GRAVES as readonly string[]).includes(x.cat)), pasa: !f.length };
}

// ── LO QUE HARÍA FRANCO (lámina 23, parte A, 19-dic-2026) ───────────────────
function correrHaria(id: string, ctx: Ctx): Resultado {
  const fallas: Falla[] = [];
  const falta = (d: string) => fallas.push({ cat: "falta_lo_esperado", detalle: d });
  const sobra = (d: string) => fallas.push({ cat: "sobra", detalle: d });
  const caso = CASOS_HARIA.find((c) => c.id === id)!;
  const m = { tasaPct: ctx.tasaPct, uf: ctx.uf };
  const lineas: string[] = [];
  const nb = (t: string) => t.replace(/\u00A0/g, " ").replace(/\s+/g, " ").trim();
  // La fila de una persona con cuenta y su perfil completo, como la guarda la conversación (dónde busca y lo que pondría, por caso).
  const fila = (o: Record<string, unknown>): Record<string, unknown> => ({
    experiencia: "primera", renta_liquida_clp: 3_000_000, tipo_renta: "contrato", pie_uf: 1_000, aporte_mensual_clp: 110_000, preaprobado: "no", objetivo: "arriendo",
    otras_cuotas_clp: 0, tope_supuestos: { dicho: { experiencia: true, donde: true, renta: true, pie: true, preaprobado: true }, chips: { montos: { edad: 37 } } }, ...o,
  });
  /** Mi perfil y el chat con la MISMA fila: la página como la arma el servidor y el chat sembrado, con las comunas que pone la ruta. */
  const ambos = (f: Record<string, unknown>, c: Ctx) => {
    const mp = armarMiPerfil(f, { m, aprob: null, enRevision: false, universo: c.universo, revisados: 19_231, rindeMaxTres: c.rindeMaxTres });
    const e = estadoInicial({ cuenta: true });
    sembrarDesdeFila(e, f);
    const s = turno(e, { tipo: "dice", texto: caso.texto }, { ...c, comunasPerfil: comunasDeFila(f), sinDondePerfil: sinDondeDeFila(f) });
    return { mp, s, chat: nb(s.burbujas.join(" ")) };
  };
  if (id === "LH-01" || id === "LH-02" || id === "LH-05") {
    // LH-01: comunas con muchos (la primera forma, con sus comunas). LH-02: donde convenga (sin comuna por rinde; la línea informativa y
    // Franco pregunta dónde). LH-05: Ñuñoa y Macul, donde en el universo del banco hay pocos (la segunda forma: sumar vecinas).
    const f = id === "LH-01" ? fila({ donde: "comuna", comunas: ["Ñuñoa", "Las Condes", "Santiago"] }) : id === "LH-05" ? fila({ donde: "comuna", comunas: ["Ñuñoa"] }) : fila({ donde: "convenga", comunas: [] });
    // LH-05 (vecina por precio parecido, revisión de Claude del 19-dic-2026): al universo del banco se le suma una vecina PARECIDA (Macul, con
    // los mismos precios por m² que Ñuñoa, 45) y una GRANDE DE OTRO PRECIO (Santiago, 150 al 70 %): se suma Macul, nunca Santiago.
    const nu = ctx.universo.filter((c) => c.comuna === "Ñuñoa");
    const ctxH = id !== "LH-05" ? ctx : { ...ctx, universo: [...ctx.universo,
      ...[0, 1, 2].flatMap((i) => nu.map((c) => ({ ...c, id: `${c.id}-mac${i}`, comuna: "Macul" }))),
      ...Array.from({ length: 10 }, (_, i) => nu.map((c) => ({ ...c, id: `${c.id}-stg${i}`, comuna: "Santiago", precioUF: Math.round(c.precioUF * 0.7) }))).flat()] };
    const { mp, s, chat } = ambos(f, ctxH);
    lineas.push(`Mi perfil: ${mp.haria ? [mp.haria.frase, ...mp.haria.razones.map((r) => `${r.t} ${r.c}`), ...(mp.haria.accion ? [`[${mp.haria.accion.t}]`] : [])].join(" | ") : "(sin bloque)"}`, `chat: ${chat}`);
    const lt = (mp.estado.k === "con_tope" && mp.dentro != null) ? PERFIL_PAGINA.revise(mp.revisados, mp.dentro).map((x) => x.t).join("") : "";
    lineas.push(`tarjeta: ${lt}`);
    if (!mp.haria) { falta("Mi perfil no arma la recomendación (el caso no ejercita nada)"); }
    else {
      const pagina = nb([mp.haria.frase, ...mp.haria.razones.map((r) => `${r.t} ${r.c}`)].join(" "));
      if (!chat.startsWith(pagina)) falta(`el chat no dice lo mismo que Mi perfil: «${chat.slice(0, 160)}»`);
      if (s.estado.tope?.uf !== mp.tope?.topeUF) falta(`el tope del chat (UF ${s.estado.tope?.uf}) no es el de Mi perfil (UF ${mp.tope?.topeUF})`);
      for (const r of mp.haria.razones) if (!/\d/.test(r.c)) sobra(`la razón «${r.t}» no muestra su dato`);
      if (/casi solo/.test(chat + pagina)) sobra("dice «casi solo»");
      const lugar = mp.haria.razones.find((r) => r.k === "lugar");
      if (id === "LH-01") {
        if (mp.haria.forma !== "recomienda" || mp.haria.razones.length < 2) falta(`con muchos en sus comunas no sale la primera forma completa (${mp.haria.forma})`);
        if (!lugar || !/elegiste/.test(lugar.c) || !lugar.c.includes(`hay ${mp.dentro!.toLocaleString("es-CL")} que`)) falta("con sus comunas, la recomendación no las nombra con el M de la tarjeta");
      }
      if (id === "LH-02") {
        if (lugar || / en [A-ZÑ]/.test(mp.haria.frase)) sobra(`sin comunas recomienda una comuna: ${mp.haria.frase}`);
        if (!mp.haria.razones.some((r) => r.k === "zonas" && r.t === "No me dijiste dónde.") || mp.haria.accion?.k !== "donde") falta("sin comunas no dice la línea informativa ni ofrece «Elegir dónde buscar»");
        if (!(s.estado.preguntaAbierta?.tipo === "dato" && s.estado.preguntaAbierta.clave === "donde") || !/¿Dónde buscamos\?$/.test(chat)) falta(`sin comunas Franco no pregunta dónde: «${chat.slice(-120)}»`);
      }
      if (id === "LH-05") {
        const acc = mp.haria.accion;
        if (mp.haria.forma !== "ampliar" || acc?.k !== "sumar") falta(`con pocos en sus comunas no recomienda sumar vecinas (${mp.haria.forma})`);
        else {
          const m = mp.haria.frase.match(/^En (.+) hay ([\d.]+) que convienen? dentro de tu tope\. Si sumas (.+), pasan a ser ([\d.]+)\.$/);
          const num = (x: string) => Number(x.replace(/\./g, ""));
          if (!m) falta(`la segunda forma no tiene la forma pedida: ${mp.haria.frase}`);
          else {
            if (num(m[2]) !== mp.dentro) falta("el número de sus comunas no es el M de la tarjeta");
            const todas = acc.comunas, sumadas = todas.slice(todas.length - m[3].split(/, | y /).length);
            const max = Math.round(mp.tope!.topeUF);
            const cuenta = (cs: string[]) => ctxH.universo.filter((c) => cs.includes(c.comuna) && c.comprar[30] && c.precioUF <= max).length;
            if (cuenta(todas) !== num(m[4])) falta(`«pasan a ser ${m[4]}» no es lo que hay en esas comunas (${cuenta(todas)})`);
            const vec = comunasVecinas(["Ñuñoa"]);
            for (const c of sumadas) if (!vec.includes(c)) sobra(`suma ${c}, que no es vecina`);
            if (sumadas.includes("Santiago")) sobra("suma Santiago, una vecina de otro precio por m²");
            if (!sumadas.includes("Macul")) falta("no suma Macul, la vecina de precio parecido");
            if (!(num(m[4]) >= 2 * num(m[2]) && num(m[4]) - num(m[2]) >= 30)) sobra("recomienda ampliar sin que suba de forma clara");
          }
        }
      }
    }
  } else if (id === "LH-03") {
    // Una sola comuna y una sola tipología, y todos se pagan solos: nada separa.
    const solo = ctx.universo.filter((c) => c.comuna === "Ñuñoa" && c.dormitorios === 2).map((c) => ({ ...c, flujo: Object.fromEntries(Object.entries(c.flujo).map(([k, v]) => [k, v == null ? v : 10_000])) as typeof c.flujo }));
    const { mp, s, chat } = ambos(fila({ donde: "comuna", comunas: ["Ñuñoa"] }), { ...ctx, universo: solo });
    lineas.push(`Mi perfil: ${mp.haria ? mp.haria.frase : "(sin bloque)"} · estado ${mp.estado.k}`, `chat: ${chat}`);
    if (mp.estado.k !== "con_tope") falta(`el caso no tiene tope (${mp.estado.k}): no ejercita nada`);
    if (mp.haria) sobra(`Mi perfil arma una recomendación sin nada que la sostenga: ${mp.haria.frase}`);
    if (/yo partiría/i.test(chat)) sobra("Franco recomienda sin nada que lo sostenga");
    if (!/no veo una diferencia clara/.test(chat)) falta(`Franco no dice que nada separa: «${chat.slice(0, 160)}»`);
    if (s.r.acciones.some((a) => a.tipo === "tres")) sobra("Franco muestra deptos en vez de contestar");
  } else if (id === "LH-04") {
    const s = turno(estadoInicial({ cuenta: true }), { tipo: "dice", texto: caso.texto }, ctx);
    const chat = nb(s.burbujas.join(" "));
    lineas.push(`chat: ${chat}`);
    if (/yo partiría|no veo una diferencia/i.test(chat)) sobra("sin datos, Franco recomienda igual");
    if (s.estado.preguntaAbierta?.tipo !== "dato" && !s.estado.opciones.length) falta(`sin datos, Franco no pide lo que falta: «${chat.slice(0, 160)}»`);
  }
  const f = unicas(fallas);
  return { caso, situacion: SIT_HARIA, corridas: [{ donde: "pantalla", salida: salidaPantalla(ctx, lineas.join("\n")), fallas: f }], fallas: f, gravesSinLector: f.filter((x) => (GRAVES as readonly string[]).includes(x.cat)), pasa: !f.length };
}

// ── AFINAR (paso 5) ─────────────────────────────────────────────────────────
/** Las tres filas de «Para afinar» como las dibuja la vista (paso 6, 18-dic-2026: el dato, su valor o «Agregar», y el texto que se
 *  abre: el efecto, con la razón cuando no cambia, o qué dato es), con los textos de la página. */
const tV = (t: string, v: string | null) => `${t} · ${v ?? PERFIL_PAGINA.agregar}`;
function tarjetasAfinar(a: Afinar, razones: MiPerfil["razones"]): string[] {
  const P = PERFIL_PAGINA, A = P.afinar;
  const ef = (e: Afinar["deudas"]["efecto"], r: keyof MiPerfil["razones"]) => (e ? A.efecto(e, razones[r] ? P.razonIgual[razones[r]!] : null) : null);
  // El banco lee la página como texto plano: el espacio duro de «UF» y «%» (corrección 4 de la parte C) se lee como espacio.
  return [
    P.paraAfinar.k,
    `${tV(A.deudas.t, a.deudas.valor != null ? A.deudas.v(a.deudas.valor) : null)} · ${(a.deudas.valor != null && ef(a.deudas.efecto, "deudas")) || A.deudas.antes}`,
    `${tV(A.renta2.t, a.renta2.valor != null ? A.renta2.v(a.renta2.valor) : null)} · ${(a.renta2.valor != null && ef(a.renta2.efecto, "renta2")) || A.renta2.antes}`,
    `${tV(A.edad.t, a.edad.valor != null ? A.edad.v(a.edad.valor) : null)} · ${(a.edad.valor != null && ef(a.edad.efecto, "edad")) || (a.edad.supuesta != null ? A.edad.supuesta(a.edad.supuesta) : A.edad.antes)}`,
  ].map((l) => l.replace(/\u00A0/g, " "));
}
/** El guion de Franco, respondido como en la pantalla (tocando opciones o con el campo del monto), hasta «¿Dónde buscamos?». */
function guionCon(ctx: Ctx, r: Partial<Record<string, Evento>>): EstadoConversacion {
  return guionSalida(ctx, r).estado;
}
/** El mismo guion, con la salida de su último turno (lo que dijo Franco al terminarlo). */
function guionSalida(ctx: Ctx, r: Partial<Record<string, Evento>>): SalidaTurno {
  const R: Record<string, Evento> = {
    experiencia: { tipo: "toca", id: "g:experiencia:primera" }, tipoRenta: { tipo: "toca", id: "g:tipoRenta:contrato" }, renta: { tipo: "dice", texto: "3.000.000", guiado: true },
    compra: { tipo: "toca", id: "g:compra:solo" }, edad: { tipo: "dice", texto: "37", guiado: true }, pie: { tipo: "dice", texto: "UF 2.000", guiado: true }, aporte: { tipo: "dice", texto: "$100.000", guiado: true },
    financiamiento: { tipo: "toca", id: "g:financiamiento:80" }, deudas: { tipo: "dice", texto: "0", guiado: true }, preaprobado: { tipo: "toca", id: "g:preaprobado:no" }, ...r,
  } as Record<string, Evento>;
  let s = turno(estadoInicial({ cuenta: true }), { tipo: "empezar" }, ctx);
  for (let i = 0; i < 20; i++) {
    const pa = s.estado.preguntaAbierta;
    if (!pa || pa.tipo !== "dato" || !R[pa.clave]) break;
    s = turno(s.estado, R[pa.clave], ctx);
  }
  return s;
}
/** Lo que guarda la ruta: la fila de antes, lo nuevo y, desde la página, la hora de lo afinado. */
const guardarFila = (previo: Record<string, unknown> | null, p: PerfilConversacion, m: { tasaPct: number; uf: number }, afinado?: DatoAfinar[], ahora?: Date) =>
  filaDeConversacion("banco", p, previo, m, { esPrueba: true, afinado, ahora }).fila;
/** El tope que Franco dice al preguntarle (su tarjeta, o la cifra del estado si no la vuelve a mostrar). */
function topeDeFranco(e: EstadoConversacion, ctx: Ctx): { uf: number | null; burbujas: string[] } {
  const s = turno(e, { tipo: "dice", texto: "¿hasta cuánto me alcanza?" }, ctx);
  const t = (s.r.acciones.find((a) => a.tipo === "tarjeta_tope") as { uf?: number } | undefined)?.uf ?? null;
  return { uf: t ?? s.estado.tope?.uf ?? null, burbujas: s.burbujas };
}
function afinarBanco(id: string, ctx: Ctx, m: { tasaPct: number; uf: number }, lineas: string[], falta: (d: string) => void, sobra: (d: string) => void): void {
  const topeDe = (p: Parameters<typeof topeDeConversacion>[0]) => topeDeConversacion(p, m);
  // La página como la arma el servidor (armarMiPerfil): lo afinado y la razón de «no cambia» salen de la misma función.
  const pagina = (f: Record<string, unknown>) => {
    const pt = perfilTopeSembrado(f);
    const r = armarMiPerfil(f, { m, aprob: null, enRevision: false, universo: ctx.universo, rindeMaxTres: ctx.rindeMaxTres });
    lineas.push(...tarjetasAfinar(r.afinar, r.razones));
    return { a: r.afinar, tope: topeDe(pt), pt };
  };
  const base: Record<string, unknown> = { renta_liquida_clp: 3_000_000, tipo_renta: "contrato", pie_uf: 720, objetivo: "ambas", tope_supuestos: { pendientes: ["objetivo", "aporte"] } };
  const A = PERFIL_PAGINA.afinar;
  if (id === "MP-07") {
    const { a } = pagina(base);
    if (a.deudas.efecto || a.renta2.efecto || a.edad.efecto) sobra("sin afinar una tarjeta ya dice un efecto");
    const t = lineas.join("\n");
    if (!t.includes(A.deudas.antes) || !t.includes(A.renta2.antes) || !t.includes(A.edad.antes)) falta("sin afinar las tarjetas no dicen qué dato es y para qué sirve");
    if (/baja|sube|no cambia/.test([A.deudas.antes, A.renta2.antes, A.edad.antes].join(" "))) sobra("la línea de antes de responder promete un efecto");
    return;
  }
  if (id === "MP-08") {
    const e = estadoInicial({ cuenta: true });
    sembrarDesdeFila(e, base);
    const f2 = guardarFila(base, { comunas: [], donde: null, deudasCLP: 250_000 }, m, ["deudas"]);
    const { a, tope } = pagina(f2);
    if (a.deudas.efecto?.k !== "igual" || !lineas.some((l) => l.includes(`${tV(A.deudas.t, A.deudas.v(250_000))} · Tu tope no cambia`))) falta(`con el pie que limita, las deudas no dicen «Tu tope no cambia» (${JSON.stringify(a.deudas)})`);
    if (resembrarAfinado(e, f2)) e.tope = calcularTope(perfilTopeDeEstado(e), ctx);
    const fr = topeDeFranco(e, ctx);
    if (fr.uf !== tope) falta(`la página dice UF ${tope} y Franco UF ${fr.uf}`);
    return;
  }
  if (id === "MP-09") {
    const f1 = { ...base, pie_uf: 2000, otras_cuotas_clp: 0, tope_supuestos: { chips: { montos: { edad: 37 } } } };
    const e = estadoInicial({ cuenta: true });
    sembrarDesdeFila(e, f1);
    const antes = topeDeFranco(e, ctx);
    // La página afina las deudas un rato después de que la conversación sembró la fila.
    const f2 = guardarFila(f1, { comunas: [], donde: null, deudasCLP: 500_000 }, m, ["deudas"], new Date(Date.now() + 60_000));
    const { a, tope } = pagina(f2);
    // «de dónde» (Fabrizio, 15-dic-2026): el tope sin las deudas es el que Franco decía antes de que se afinaran.
    if (a.deudas.efecto?.k !== "baja" || !lineas.some((l) => l.includes(`Tu tope baja de UF ${antes.uf?.toLocaleString("es-CL")} a UF ${tope?.toLocaleString("es-CL")}`))) falta(`las deudas que bajan el tope no dicen «Tu tope baja de UF X a UF Y» (${JSON.stringify(a.deudas)}, Franco antes UF ${antes.uf})`);
    if (antes.uf === tope) falta("el caso no ejercita un cambio de tope (Franco ya decía la cifra nueva)");
    // El turno siguiente de Franco, como la ruta: vuelve a sembrar lo afinado y recalcula el tope.
    const e2 = antes.burbujas.length ? turno(e, { tipo: "dice", texto: "ok" }, ctx).estado : e;
    if (!resembrarAfinado(e2, f2)) falta("Franco no vuelve a sembrar lo que se afinó en la página");
    else e2.tope = calcularTope(perfilTopeDeEstado(e2), ctx);
    const fr = topeDeFranco(e2, ctx);
    lineas.push(`Franco: ${fr.burbujas.join(" ")}`);
    if (fr.uf !== tope) falta(`después de afinar, la página dice UF ${tope} y Franco UF ${fr.uf}`);
    // Y su próximo guardado no vuelve a poner las deudas de antes.
    const p = perfilDeConversacion(e2);
    const f3 = p ? guardarFila(f2, p, m) : f2;
    if (perfilTopeSembrado(f3).deudasCLP !== 500_000) falta(`el guardado de la conversación pisó las deudas afinadas (${perfilTopeSembrado(f3).deudasCLP})`);
    if (resembrarAfinado(e2, f3)) sobra("Franco vuelve a sembrar lo mismo en cada turno (el sello no avanzó)");
    return;
  }
  if (id === "MP-10") {
    const e = guionCon(ctx, { compra: { tipo: "toca", id: "g:compra:dos" }, renta2: { tipo: "dice", texto: "1.000.000", guiado: true }, tipoRenta2: { tipo: "toca", id: "g:tipoRenta2:contrato" } });
    const p = perfilDeConversacion(e);
    if (!p) { falta("la conversación no tiene un perfil que guardar"); return; }
    const f1 = guardarFila(null, p, m);
    const { a, tope } = pagina(f1);
    if (!lineas.some((l) => l.startsWith("Complementar renta · $1.000.000 con contrato · Tu tope sube de UF") && l.endsWith(`a UF ${tope?.toLocaleString("es-CL")}`))) falta(`la página no dice la renta que complementa ni que el tope sube (${JSON.stringify(a.renta2)})`);
    if (tope !== e.tope?.uf) falta(`la página dice UF ${tope} y Franco UF ${e.tope?.uf}`);
    // «Compro solo» en la página: borra la segunda renta, y Franco lo sabe en su turno siguiente.
    sembrarDesdeFila(e, f1);
    const f2 = guardarFila(f1, { comunas: [], donde: null, compraSolo: true }, m, ["renta2"], new Date(Date.now() + 60_000));
    const r2 = pagina(f2);
    if (r2.a.renta2.valor !== "solo" || r2.pt.renta2CLP != null) falta("«Compro solo» no borra la segunda renta en la página");
    if (!resembrarAfinado(e, f2)) falta("Franco no vuelve a sembrar «Compro solo»");
    e.tope = calcularTope(perfilTopeDeEstado(e), ctx);
    if (e.perfil.compra?.valor !== "solo" || e.perfil.renta2 || e.tope?.uf !== r2.tope) falta(`Franco no sabe que compra solo (compra ${e.perfil.compra?.valor}, tope UF ${e.tope?.uf} contra UF ${r2.tope})`);
    const p2 = perfilDeConversacion(e);
    if (p2 && perfilTopeSembrado(guardarFila(f2, p2, m)).renta2CLP != null) falta("el guardado de la conversación devuelve la segunda renta");
    return;
  }
  if (id === "MP-11") {
    const e = guionCon(ctx, { edad: { tipo: "dice", texto: "54", guiado: true } });
    const p = perfilDeConversacion(e);
    if (!p) { falta("la conversación no tiene un perfil que guardar"); return; }
    const f1 = guardarFila(null, p, m);
    const { a, tope, pt } = pagina(f1);
    if (a.edad.valor !== 54 || !lineas.some((l) => l.startsWith(`${tV(A.edad.t, A.edad.v(54))} · Tu tope baja de UF`) && l.endsWith(`a UF ${tope?.toLocaleString("es-CL")}`))) falta(`la página no dice la edad o que el tope baja (${JSON.stringify(a.edad)})`);
    const c = tope != null ? cuentasDelTope(pt, tope, m) : null;
    lineas.push(c ? `${PERFIL_PAGINA.credito} ${PERFIL_PAGINA.creditoV(c.plazoAnios, m.tasaPct)}` : "(sin tope)");
    if (c?.plazoAnios !== 20) falta(`con 54 años el crédito no queda a 20 años (${c?.plazoAnios})`);
    if (tope !== e.tope?.uf) falta(`la página dice UF ${tope} y Franco UF ${e.tope?.uf}`);
  }
  // EL APORTE EN EL CHAT (paso 6, 18-dic-2026): lo que dice en la conversación llega a la fila y a la página, sale de los pendientes, y la
  // conversación que se siembra después no lo vuelve a preguntar. $0 («Nada: que se pague solo») es un dato.
  if (id === "MP-12" || id === "MP-13") {
    const ev: Evento = id === "MP-12" ? { tipo: "dice", texto: "$80.000", guiado: true } : { tipo: "toca", id: "g:aporte:0" };
    const esperado = id === "MP-12" ? 80_000 : 0;
    const e = guionCon(ctx, { aporte: ev });
    const p = perfilDeConversacion(e);
    if (!p) { falta("la conversación no tiene un perfil que guardar"); return; }
    const f1 = guardarFila({ ...base, aporte_mensual_clp: null }, p, m);
    lineas.push(`aporte_mensual_clp: ${String(f1.aporte_mensual_clp)} · pendientes: ${JSON.stringify((f1.tope_supuestos as { pendientes?: unknown }).pendientes)}`);
    if (f1.aporte_mensual_clp !== esperado) falta(`la fila no guarda el aporte dicho en el chat (${String(f1.aporte_mensual_clp)})`);
    if (((f1.tope_supuestos as { pendientes?: string[] }).pendientes ?? []).includes("aporte")) sobra("el aporte dicho en el chat sigue en los pendientes");
    const r = armarMiPerfil(f1, { m, aprob: null, enRevision: false, universo: ctx.universo, rindeMaxTres: ctx.rindeMaxTres });
    const fila = `${PERFIL_PAGINA.perfil.aporte.k} · ${r.datos.aporte == null ? PERFIL_PAGINA.agregar : PERFIL_PAGINA.perfil.aporte.v(r.datos.aporte)}`;
    lineas.push(fila);
    if (r.faltan.includes("aporte") || r.datos.aporte !== esperado) falta(`la página no muestra el aporte dicho en el chat (${fila})`);
    const e2 = estadoInicial({ cuenta: true });
    sembrarDesdeFila(e2, f1);
    if (e2.perfil.aporte?.valor !== esperado) falta(`la conversación sembrada desde la fila no sabe el aporte (${JSON.stringify(e2.perfil.aporte)})`);
  }
  // LOS 3 DEL CHAT = LOS DE MI PERFIL, CON EL APORTE (paso 6, 19-dic-2026, decisión de Fabrizio): la misma persona ve los mismos 3 en la
  // conversación y en su página, y ninguno exige poner más al mes que lo que dijo. Sin ninguno que calce, Franco lo dice.
  if (id === "MP-14") {
    const tresDelChat = (c: Ctx, aporte: string) => {
      const e = guionCon(c, { aporte: { tipo: "dice", texto: aporte, guiado: true }, donde: { tipo: "toca", id: "donde_conviene" } });
      const s = turno(e, { tipo: "toca", id: "si" }, c);
      return { e0: e, e: s.estado, burbujas: s.burbujas, ids: (s.r.acciones.find((a) => a.tipo === "tres") as { ids?: string[] } | undefined)?.ids ?? [] };
    };
    const perfilDe = (c: Ctx, e: EstadoConversacion, aporte: number | null) => {
      const p = perfilDeConversacion(e);
      const f = p ? guardarFila(null, p, m) : null;
      return f ? armarMiPerfil({ ...f, aporte_mensual_clp: aporte }, { m, aprob: null, enRevision: false, universo: c.universo, rindeMaxTres: c.rindeMaxTres }).tres : [];
    };
    // El universo del banco con la mitad de los deptos pidiendo $150.000 al mes: así el aporte deja fuera a algunos (en el del banco todos
    // se pagan solos y el caso no ejercitaría nada).
    const ponen = (c: Ctx["universo"][number], x: number): Ctx["universo"][number] => ({ ...c, flujo: Object.fromEntries(Object.entries(c.flujo).map(([k, v]) => [k, v == null ? v : x])) as typeof c.flujo });
    const cAp: Ctx = { ...ctx, universo: ctx.universo.map((c, i) => (i % 2 ? ponen(c, -150_000) : c)) };
    for (const [txt, clp] of [["$100.000", 100_000], ["Nada", 0]] as const) {
      const ch = tresDelChat(cAp, txt);
      const pf = perfilDe(cAp, ch.e, clp);
      lineas.push(`aporte ${clp}: chat ${ch.ids.join(", ") || "(ninguno)"} · Mi perfil ${pf.map((x) => x.id).join(", ") || "(ninguno)"}`);
      if (!ch.ids.length) falta(`con aporte ${clp} el chat no muestra 3 (${ch.burbujas.join(" ").slice(0, 120)})`);
      if (ch.ids.join() !== pf.map((x) => x.id).join()) falta(`con aporte ${clp} los 3 del chat (${ch.ids.join(", ")}) no son los de Mi perfil (${pf.map((x) => x.id).join(", ")})`);
      for (const i of ch.ids) { const f = cAp.universo.find((c) => c.id === i)?.flujo[ch.e.tope?.plazo ?? 30]; if (f == null || f < -clp) sobra(`con aporte ${clp} el chat elige ${i}, que pide poner ${f == null ? "?" : -f} al mes`); }
      // El caso tiene que ejercitar el aporte: sin él, Mi perfil elige uno que exige poner más.
      // «Los 3 que más rinden»: también los elige Franco, con la misma regla del aporte.
      const sr = turno(ch.e0, { tipo: "dice", texto: "muéstrame los 3 que más rinden" }, cAp);
      const idsR = (sr.r.acciones.find((a) => a.tipo === "tres") as { ids?: string[] } | undefined)?.ids ?? [];
      lineas.push(`aporte ${clp}, los que más rinden: ${idsR.join(", ") || "(ninguno)"}`);
      if (!idsR.length) falta(`con aporte ${clp} «los 3 que más rinden» no muestra ninguno (${sr.burbujas.join(" ").slice(0, 120)})`);
      for (const i of idsR) { const f = cAp.universo.find((c) => c.id === i)?.flujo[ch.e.tope?.plazo ?? 30]; if (f == null || f < -clp) sobra(`con aporte ${clp} «los 3 que más rinden» trae ${i}, que pide poner ${f == null ? "?" : -f} al mes`); }
      const sinAp = perfilDe(cAp, ch.e, null);
      if (!sinAp.some((x) => (x.flujo ?? 0) < -clp)) falta(`con aporte ${clp} el caso no ejercita el aporte (sin él, los mismos 3)`);
    }
    // Sin ninguno que calce: un universo con solo los que exigen poner algo al mes.
    const soloPonen: Ctx = { ...ctx, universo: ctx.universo.map((c) => ponen(c, -150_000)) };
    const s0 = guionSalida(soloPonen, { aporte: { tipo: "dice", texto: "Nada", guiado: true }, donde: { tipo: "toca", id: "donde_conviene" } });
    lineas.push(`sin ninguno que calce: ${s0.burbujas.join(" ")}`);
    if (s0.r.acciones.some((a) => a.tipo === "tres") || s0.estado.preguntaAbierta?.tipo === "propuesta") sobra("con aporte 0 y solo deptos que piden poner, el chat ofrece o muestra 3");
    if (!s0.burbujas.some((t) => t.includes("ninguno se paga solo"))) falta(`sin ninguno que calce, Franco no lo dice (${s0.burbujas.join(" ").slice(0, 160)})`);
  }
  if (id === "MP-15") {
    // LOS 3 SE ELIGEN SOBRE TODO EL UNIVERSO, NO SOBRE LO QUE MUESTRA EL MAPA (19-dic-2026, pedido de Fabrizio): el p90 del arriendo por m²
    // de una comuna y tipología cambia si se mide solo sobre lo que le alcanza. Un universo donde las dos formas dan distinto: el grupo del
    // primero de Mi perfil con deptos caros (fuera del tope) de arriendo por m² alto, diez baratos de arriendo normal y «D», barato, con el
    // arriendo por m² de los caros y el mejor flujo. Sobre todo el universo, D es de fiar y entra; sobre lo que le alcanza, D es el más alto
    // de su grupo, pasa el p90 y queda fuera.
    const e0 = guionCon(ctx, { donde: { tipo: "toca", id: "donde_conviene" } });
    const p0 = perfilDeConversacion(e0);
    const f0 = p0 ? guardarFila(null, p0, m) : null;
    const base = f0 ? armarMiPerfil({ ...f0, aporte_mensual_clp: 100_000 }, { m, aprob: null, enRevision: false, universo: ctx.universo, rindeMaxTres: ctx.rindeMaxTres }) : null;
    const T = base?.tres[0] ? ctx.universo.find((c) => c.id === base.tres[0].id) : undefined;
    const topeUF = e0.tope?.uf ?? 0;
    if (!T || !T.m2 || T.arriendo == null || !topeUF) { falta("MP-15 no encontró con qué armar el caso"); return; }
    const m2D = T.m2 / 5;
    const grupo = ctx.universo.filter((c) => c.comuna === T.comuna && c.dormitorios === T.dormitorios).length;
    const clon = (id: string, i: number, p: Partial<Candidato>): Candidato => ({ ...T, id, lat: T.lat + 0.001 * ((i % 10) + 1), lng: T.lng + 0.001 * (Math.floor(i / 10) + 1), ...p });
    const caros = Array.from({ length: 2 * grupo + 20 }, (_, i) => clon(`mp15-caro-${i}`, i, { precioUF: topeUF * 10, m2: m2D }));
    const baratos = Array.from({ length: 10 }, (_, i) => clon(`mp15-barato-${i}`, 40 + i, { arriendo: Math.round((T.arriendo ?? 0) * 0.9) }));
    const D = clon("mp15-d", 80, { m2: m2D, flujo: Object.fromEntries(Object.keys(T.flujo).map((k) => [k, 5_000_000])) as typeof T.flujo });
    const c15: Ctx = { ...ctx, universo: [...ctx.universo, ...caros, ...baratos, D] };
    const e = guionCon(c15, { donde: { tipo: "toca", id: "donde_conviene" } });
    const s = turno(e, { tipo: "toca", id: "si" }, c15);
    const ids = (s.r.acciones.find((a) => a.tipo === "tres") as { ids?: string[] } | undefined)?.ids ?? [];
    const p = perfilDeConversacion(e);
    const f = p ? guardarFila(null, p, m) : null;
    const pf = f ? armarMiPerfil({ ...f, aporte_mensual_clp: 100_000 }, { m, aprob: null, enRevision: false, universo: c15.universo, rindeMaxTres: c15.rindeMaxTres }).tres.map((x) => x.id) : [];
    lineas.push(`chat ${ids.join(", ") || "(ninguno)"} · Mi perfil ${pf.join(", ") || "(ninguno)"}`);
    // El caso tiene que distinguir las dos formas: D es de fiar sobre el universo y no sobre lo que le alcanza.
    const alcanza = c15.universo.filter((c) => c.precioUF <= (e.tope?.uf ?? topeUF));
    if (!arriendoConfiable(D, p90ArriendoM2(c15.universo), c15.uf) || arriendoConfiable(D, p90ArriendoM2(alcanza), c15.uf)) falta("MP-15 no distingue: D tiene el mismo trato sobre el universo y sobre lo que le alcanza");
    if (!pf.includes("mp15-d")) falta(`MP-15 no ejercita la regla: Mi perfil no elige a D (${pf.join(", ")})`);
    if (!ids.length) falta(`MP-15: el chat no muestra 3 (${s.burbujas.join(" ").slice(0, 120)})`);
    if (ids.join() !== pf.join()) falta(`los 3 del chat (${ids.join(", ")}) no son los de Mi perfil (${pf.join(", ")})`);
  }
}

// ── EL GUION QUE VUELVE (paso 6, 19-dic-2026) ───────────────────────────────
/** El guion de verdad hasta que la pregunta abierta es `clave` (con el perfil «chico» o el «grande» de la fase 0). */
function guionHasta(ctx: Ctx, clave: string, grande: boolean): EstadoConversacion {
  const R: Record<string, Evento> = {
    renta: { tipo: "dice", texto: grande ? "3.000.000" : "1.800.000" }, renta2: { tipo: "dice", texto: "1.000.000" }, edad: { tipo: "dice", texto: "35" },
    pie: { tipo: "dice", texto: grande ? "UF 1.000" : "UF 400" }, deudas: { tipo: "dice", texto: "0" }, aporte: { tipo: "dice", texto: "$100.000" },
  };
  let s = turno(estadoInicial({ cuenta: true }), { tipo: "empezar" }, ctx);
  for (let i = 0; i < 16; i++) {
    const pa = s.estado.preguntaAbierta;
    if (s.estado.modo !== "guion" || pa?.tipo !== "dato" || pa.clave === clave) break;
    s = turno(s.estado, R[pa.clave] ?? { tipo: "toca", id: s.estado.opciones[0]?.id ?? "" }, ctx);
  }
  return s.estado;
}
function correrGuionVuelve(id: string, ctx: Ctx): Resultado {
  const fallas: Falla[] = [];
  const falta = (d: string) => fallas.push({ cat: "falta_lo_esperado", detalle: d });
  const sobra = (d: string) => fallas.push({ cat: "sobra", detalle: d });
  const D = (texto: string): Evento => ({ tipo: "dice", texto }), T = (id: string): Evento => ({ tipo: "toca", id });
  const SEGUIR = OPC_SEGUIR_GUION.texto;
  const lineas: string[] = [];
  const correr = (clave: string, grande: boolean, evs: Evento[]) => {
    let e = guionHasta(ctx, clave, grande);
    const out: Array<{ s: SalidaTurno; e: EstadoConversacion }> = [];
    for (const ev of evs) {
      const s = turno(e, ev, ctx);
      e = s.estado;
      out.push({ s, e });
      lineas.push(`> ${ev.tipo === "dice" ? ev.texto : ev.tipo === "toca" ? `[${ev.id}]` : ev.tipo}: ${s.burbujas.join(" ¶ ")}${s.opciones.length ? ` [${s.opciones.join(" · ")}]` : ""}`);
    }
    if (!out.some((x) => x.e.modo === "libre")) falta("el caso no salió del guion");
    return { out, e };
  };
  // El retome: la respuesta completa primero, después solo «Seguir con las preguntas», sin la pregunta del guion en el mismo turno.
  // (El botón del mismo nombre que deja la vara estricta para el dato que Franco pidió fuera del guion —las deudas, en el camino A— no es
  // el retome: el retome deja abierta la pregunta pendiente del guion.)
  const esRetome = (x: { s: SalidaTurno; e: EstadoConversacion }, clave?: string) => x.s.opciones.length === 1 && x.s.opciones[0] === SEGUIR && x.e.modo === "libre"
    && x.e.preguntaAbierta?.tipo === "dato" && (!clave || x.e.preguntaAbierta.clave === clave);
  const retomaEn = (out: Array<{ s: SalidaTurno; e: EstadoConversacion }>, clave: string) => out.findIndex((x) => esRetome(x, clave));
  const positivo = (clave: string, grande: boolean, evs: Evento[], esperado: string, conFrase: boolean) => {
    const { out, e } = correr(clave, grande, evs);
    const i = retomaEn(out, esperado);
    if (i < 0) { falta(`no retoma lo pendiente («${esperado}»): ${out.map((x) => x.s.opciones.join("|") || "—").join(" / ")}`); return; }
    if (i !== out.length - 1) falta(`retoma antes de lo esperado (turno ${i + 1} de ${out.length})`);
    const r = out[i];
    if (r.e.preguntaAbierta?.tipo !== "dato" || r.e.preguntaAbierta.clave !== esperado) falta(`el retome deja abierta otra pregunta (${JSON.stringify(r.e.preguntaAbierta)})`);
    if (!r.s.burbujas.length) falta("el retome sale sin respuesta (solo el botón)");
    if (r.s.partes.some((p) => p === "guion" || p.startsWith("pedir_"))) sobra("la pregunta del guion sale en el mismo turno que la respuesta");
    if (conFrase !== r.s.partes.includes("retoma_pendiente")) (conFrase ? falta : sobra)(`la frase «Me quedan… preguntas» ${conFrase ? "no sale en el turno sin otra respuesta" : "sale sobre una respuesta"}`);
    // Al tocarlo, la pregunta que quedó pendiente, en el guion.
    const s = turno(e, T(OPC_SEGUIR_GUION.id), ctx);
    lineas.push(`> [Seguir con las preguntas]: ${s.burbujas.join(" ¶ ")}`);
    if (s.estado.modo !== "guion" || s.estado.preguntaAbierta?.tipo !== "dato" || s.estado.preguntaAbierta.clave !== esperado) falta(`«Seguir con las preguntas» no pregunta «${esperado}» (${JSON.stringify(s.estado.preguntaAbierta)})`);
  };
  const nunca = (out: Array<{ s: SalidaTurno; e: EstadoConversacion }>, desde = 0, motivo = "") => {
    const j = out.findIndex((x, k) => k >= desde && x.s.opciones.includes(SEGUIR));
    if (j >= 0) sobra(`retoma ${motivo} (turno ${j + 1})`);
  };
  if (id === "RG-01") positivo("aporte", false, [D("Muéstrame en metro Manquehue"), D("no tengo deudas"), D("ok")], "aporte", true);
  else if (id === "RG-01b") positivo("aporte", false, [D("Muéstrame en metro Manquehue"), T("deudas:no"), D("ok")], "aporte", true);
  else if (id === "RG-02") positivo("aporte", true, [D("Muéstrame en Ñuñoa"), D("muéstrame los 3")], "aporte", false);
  else if (id === "RG-03") positivo("aporte", true, [D("¿hasta cuánto me alcanza?"), D("sí"), D("muéstrame los 3")], "aporte", false);
  else if (id === "RG-04") positivo("financiamiento", true, [D("¿Cuánto cobras?"), D("Muéstrame en Ñuñoa"), D("muéstrame los 3")], "financiamiento", false);
  else if (id === "RG-05") positivo("deudas", true, [D("Muéstrame en Ñuñoa"), T("si")], "deudas", false);
  else if (id === "RG-06") { const { out } = correr("financiamiento", true, [D("no"), D("Muéstrame en Ñuñoa"), D("muéstrame los 3")]); nunca(out, 0, "después de que dijo que no"); }
  else if (id === "RG-07") {
    const { out } = correr("aporte", true, [D("Muéstrame en Ñuñoa"), D("muéstrame los 3"), D("¿y en Providencia?"), D("muéstrame los 3")]);
    if (!esRetome(out[1])) falta("no retoma tras sus 3 (el caso no ejercita la segunda vez)");
    nunca(out, 2, "otra vez después de que la persona cambió de tema");
  } else if (id === "RG-08") {
    const { out } = correr("aporte", true, [D("Muéstrame en Ñuñoa"), D("compara Ñuñoa con Providencia"), D("¿y cuál rinde más?")]);
    nunca(out, 1, "en medio de la comparación");
    if (!out[1]?.s.burbujas.some((t) => /comunas/.test(t))) falta("el caso no abrió la comparación de las dos comunas");
  } else if (id === "RG-10") {
    const { out } = correr("pie", true, [D("0"), D("Muéstrame en Ñuñoa"), D("ok"), D("gracias")]);
    nunca(out, 0, "sin pie (el guion terminó)");
    if (!out[3]?.s.partes.includes("despedida")) falta("el caso no llega a un turno sin botones (no ejercita el retome)");
  } else if (id === "RG-09") {
    const { out } = correr("aporte", true, [D("Muéstrame en Ñuñoa"), D("muéstrame los 3"), D("$100.000")]);
    if (!esRetome(out[1])) falta("no retoma tras sus 3");
    const u = out[2];
    if (!u || u.e.modo !== "guion" || u.e.preguntaAbierta?.tipo !== "dato" || u.e.preguntaAbierta.clave !== "financiamiento") falta(`contestó el retome y el guion no sigue con el financiamiento (${JSON.stringify(u?.e.preguntaAbierta)})`);
    if (!u?.s.burbujas.some((t) => t.includes("Anotado: hasta $100.000 al mes."))) falta("no anota el aporte");
  }
  const caso = CASOS_GUION_VUELVE.find((c) => c.id === id)!;
  const f = unicas(fallas);
  return { caso, situacion: SIT_GUION_VUELVE, corridas: [{ donde: "pantalla", salida: salidaPantalla(ctx, lineas.join("\n")), fallas: f }], fallas: f, gravesSinLector: f.filter((x) => (GRAVES as readonly string[]).includes(x.cat)), pasa: !f.length };
}

const mdId = (n: number) => `bbbbbbbb-0000-4000-8000-${String(n).padStart(12, "0")}`;
const mdInf = (n: number, p: Partial<FilaInforme> = {}): FilaInforme => ({ tipo: "informe", avisoId: mdId(n), modalidad: "larga", informeId: `inf-${n}`, creado: "2026-12-01T00:00:00Z", comuna: "Ñuñoa", lugar: "Metro Chile España", codigo: 69000 + n, dormitorios: 2, banos: 1, m2: 50, veredicto: "comprar", publicado: true, cifras: { precioUF: 3000, arriendo: 700_000, rindePct: 7, alMes: 10_000 }, ...p });
const mdOrden = (n: number, tuyo: boolean): FilaOrden => ({ tipo: "orden", avisoId: mdId(n), modalidad: "larga", informeId: null, comuna: "Providencia", lugar: "Pedro de Valdivia", codigo: 48213, dormitorios: 1, banos: 1, m2: 38, veredicto: "comprar", publicado: true, cifras: { precioUF: 2773, arriendo: null, rindePct: null, alMes: null },
  estado: tuyo ? { chip: "Te toca a ti", tono: "ciruela", titulo: "Haz tu oferta" } : { chip: "Franco está en eso", tono: "gris", titulo: "Oferta presentada" },
  camino: { actual: 2, total: 6, pasos: ["hecho", tuyo ? "tuyo" : "franco", "pendiente", "pendiente", "pendiente", "pendiente"], nombre: tuyo ? "Haz tu oferta" : "Oferta presentada" } });
function correrMisDeptos(id: string, ctx: Ctx): Resultado {
  const fallas: Falla[] = [];
  const falta = (d: string) => fallas.push({ cat: "falta_lo_esperado", detalle: d });
  const sobra = (d: string) => fallas.push({ cat: "sobra", detalle: d });
  let filas: FilaMisDeptos[] = [];
  let marcados: string[] = [];
  if (id === "MD-01") {
    filas = filasMisDeptos([mdInf(1), mdInf(2, { veredicto: "ajustar" })], []);
    if (filas.some((x) => x.tipo !== "informe")) sobra("una fila de informe aparece con pasos");
    if (hrefFila(filas[0]) !== "/analisis/inf-1" && hrefFila(filas[0]) !== "/analisis/inf-2") falta("la fila no lleva a su informe");
    if (tituloFila(filas[0]).includes("Metro")) sobra("el título de la fila dice «Metro»");
    if (pestanasMisDeptos(filas).length) sobra("con una sola modalidad aparecen pestañas");
  } else if (id === "MD-02") {
    filas = filasMisDeptos([mdInf(7, { creado: "2026-12-01T00:00:00Z" }), mdInf(7, { informeId: "inf-7b", creado: "2026-12-05T00:00:00Z" })], [mdOrden(7, true)]);
    if (filas.length !== 1) falta(`el depto con orden e informes sale en ${filas.length} filas`);
    const o = filas[0];
    if (o?.tipo !== "orden") falta("la fila del depto con orden no es la de la orden");
    else {
      if (hrefFila(o) !== `/invierte/depto/${mdId(7)}`) falta("la fila con orden no lleva a la página del depto");
      if (o.informeId !== "inf-7b") falta("la fila con orden no se queda con el informe más reciente para comparar");
    }
  } else if (id === "MD-03") {
    filas = filasMisDeptos([mdInf(1), mdInf(2), mdInf(3), mdInf(4)], [mdOrden(9, true)]);
    marcados = [mdId(1), mdId(2)];
    const b2 = botonMisDeptos(filas, marcados);
    // ⚠ ACTA 15-dic-2026 (paso 3): «Comparar estos 2» ya no va a /comparar; abre la comparación dentro de Mis deptos.
    if (b2?.texto !== "Comparar estos 2" || b2.href !== "/mis-deptos?comparar=inf-1,inf-2") falta("con dos marcados el botón no es «Comparar estos 2» dentro de Mis deptos");
    if (botonMisDeptos(filas, [mdId(1), mdId(2), mdId(3), mdId(4)])?.tipo === "comparar") sobra("con cuatro marcados se ofrece comparar");
    if (botonMisDeptos(filas, [])?.texto !== "Haz tu oferta") falta("sin marcados el botón no es el paso que le toca a la persona");
    if (botonMisDeptos(filasMisDeptos([mdInf(1)], [mdOrden(9, false)]), [])) sobra("con el depto en manos de Franco hay botón");
  } else if (id === "MD-04") {
    filas = filasMisDeptos([mdInf(4, { publicado: false })], []);
    if (filas[0]?.publicado !== false) falta("el aviso que salió no se marca como fuera");
  } else if (id === "MD-05") {
    filas = filasMisDeptos([mdInf(1), mdInf(5, { modalidad: "corta", informeId: "inf-5" })], []);
    if (pestanasMisDeptos(filas).join(",") !== "larga,corta") falta("con las dos modalidades no aparecen las dos pestañas");
    const c = filas.find((x) => x.modalidad === "corta");
    if (c && hrefFila(c) !== "/analisis/renta-corta/inf-5") falta("la fila de renta corta no lleva a su informe");
  } else if (id === "MD-06") {
    filas = filasMisDeptos([mdInf(1)], []);
    const lista = ["qa-puertac-1016-*@refranco.ai", "fabriziosciaraffia+qa-invierte@gmail.com"];
    if (!puedeVerMisDeptos({ modo: "lista", email: "qa-puertac-1016-invita-chromium-a@refranco.ai", lista, tieneInforme: true, tieneOrden: false })) falta("una cuenta de la lista no entra");
    if (puedeVerMisDeptos({ modo: "lista", email: "persona@gmail.com", lista, tieneInforme: true, tieneOrden: false })) sobra("en «lista» entra alguien que no está");
    if (puedeVerMisDeptos({ modo: "apagado", email: "fabriziosciaraffia+qa-invierte@gmail.com", lista, tieneInforme: true, tieneOrden: true })) sobra("apagado, entra alguien");
    if (puedeVerMisDeptos({ modo: "todos", email: "persona@gmail.com", lista, tieneInforme: false, tieneOrden: false })) sobra("entra alguien sin nada que mostrar");
  }
  else if (["MD-07", "MD-08", "MD-09", "MD-10", "MD-11"].includes(id)) return correrCompararMis(id, ctx, fallas, falta, sobra);
  return resultadoMD(id, ctx, filas, marcados, fallas);
}

/** La comparación de Mis deptos en texto, como la dibuja la vista (comparar.tsx): la frase, cada columna y la línea del supuesto. */
function textoCompararMis(cmp: readonly FilaMisDeptos[]): string {
  const cols = columnasMisDeptos(cmp);
  const str = cmp[0]?.modalidad === "corta";
  const of = conFilaOfertar(cmp);
  const miles = (n: number) => Math.round(Math.abs(n)).toLocaleString("es-CL");
  const lineas = [quienGanaMapa(cols), ...cols.map((c, i) => {
    const f = cmp[i];
    const v = veredictoVisible(f);
    return [c.nombre, f.publicado ? null : MIS_DEPTOS_COPY.yaNoEsta, `${etiquetaPrecio(f)} UF ${miles(c.precioUF)}`, `${str ? K_CMP.ingreso : K_CMP.arriendo} ${c.arriendo != null ? `$${miles(c.arriendo)}` : "—"}`,
      `${K_CMP.rinde} ${c.rindePct ?? "—"}`, `${cifraAlMesMapa(c.flujo).et} ${cifraAlMesMapa(c.flujo).v}`, `${K_CMP.veredicto} ${v ?? "—"}`, of ? `${COMPARAR_MIS_COPY.ofertar} ${celdaOfertar(f).v}` : null].filter(Boolean).join(" · ");
  }), COMPARAR_MIS_COPY.condiciones];
  return lineas.join("\n");
}
function correrCompararMis(id: string, ctx: Ctx, fallas: Falla[], falta: (d: string) => void, sobra: (d: string) => void): Resultado {
  const conCifras = (n: number, c: Partial<FilaInforme["cifras"]>, p: Partial<FilaInforme> = {}) => mdInf(n, { cifras: { precioUF: 3000, arriendo: 650_000, rindePct: 6.5, alMes: 20_000, ...c }, ...p });
  let filas: FilaMisDeptos[] = [];
  let ids: string[] = [];
  if (id === "MD-07") {
    filas = filasMisDeptos([conCifras(1, { rindePct: 6.6, alMes: 25_000 }), conCifras(2, { precioUF: 2650, rindePct: 7.1, alMes: 5_113 })], []);
    ids = ["inf-1", "inf-2"];
  } else if (id === "MD-08") {
    filas = filasMisDeptos([conCifras(1, { rindePct: 6.6, alMes: 25_000 }), conCifras(2, { rindePct: 7.1, alMes: 5_113 }), conCifras(3, { rindePct: 6.3, alMes: -120_000 }, { veredicto: "ajustar" })], []);
    ids = ["inf-1", "inf-2", "inf-3"];
  } else if (id === "MD-09") {
    filas = filasMisDeptos([conCifras(1, {}, { publicado: false }), conCifras(2, { rindePct: 7.1 })], []);
    ids = ["inf-1", "inf-2"];
  } else if (id === "MD-10") {
    filas = filasMisDeptos([conCifras(1, { arriendo: 900_000 }, { modalidad: "corta" }), conCifras(2, { arriendo: 610_000 }, { modalidad: "corta" }), conCifras(3, {})], []);
    ids = ["inf-1", "inf-3", "inf-2"];
  } else {
    // La orden trae OTRO flujo y otro precio que su informe: la comparación dice lo del informe.
    const o = { ...mdOrden(1, true), cifras: { precioUF: 2773, arriendo: null, rindePct: null, alMes: 999_000 }, oferta: { tipo: "monto" as const, uf: 2650 } };
    filas = filasMisDeptos([conCifras(1, { precioUF: 2990, alMes: 25_000 }), conCifras(2, { precioUF: 2650 })], [o]);
    ids = ["inf-1", "inf-2"];
  }
  const cmp = filasAComparar(filas, ids);
  const texto = textoCompararMis(cmp);
  if (cmp.length < 2) falta(`la comparación quedó con ${cmp.length} deptos`);
  if (/puntaje|pide\b/i.test(texto)) sobra("la comparación dice «puntaje» o «pide»");
  if (!texto.endsWith("Todas con pie 20 % a 30 años.")) falta("falta la línea del supuesto");
  const cols = columnasMisDeptos(cmp);
  if (cols.some((c) => c.score != null)) sobra("una columna trae puntaje");
  if (id === "MD-07" && cols[0]?.flujo !== 25_000) falta("el flujo no es el del informe");
  // Revisión de Fabrizio (15-dic-2026): a miles, como en el mapa.
  if (id === "MD-07" && (!texto.includes("+$5.000") || !texto.includes("$20.000 de diferencia"))) falta("las cifras no van a miles como en el mapa («+$5.000», «$20.000 de diferencia»)");
  if (id === "MD-08") {
    if (cols.length !== 3) falta("no son tres columnas");
    if (texto.includes(COMPARAR_MIS_COPY.ofertar)) sobra("sin orden aparece «Precio para ofertar»");
  }
  if (id === "MD-09" && (!texto.includes(MIS_DEPTOS_COPY.yaNoEsta) || cmp[0]?.publicado !== false)) falta("el que salió del mapa no dice «Ya no está publicado»");
  if (id === "MD-09" && (!texto.includes(`${MIS_DEPTOS_COPY.yaNoEsta} · Precio del informe UF`) || !texto.includes(`${K_CMP.publicado} UF`))) falta("el que salió del mapa no dice «Precio del informe» (o el otro dejó de decir «Publicado»)");
  if (id === "MD-10") {
    if (cmp.some((f) => f.modalidad !== "corta")) sobra("entra uno de renta larga en una comparación de renta corta");
    if (!texto.includes(K_CMP.ingreso)) falta("en renta corta no dice «Ingreso estimado»");
  }
  if (id === "MD-11") {
    if (!texto.includes(`${COMPARAR_MIS_COPY.ofertar} UF 2.650`) || !texto.includes(`${COMPARAR_MIS_COPY.ofertar} ${COMPARAR_MIS_COPY.enElInforme}`)) falta("«Precio para ofertar» no dice el de la orden y «En el informe»");
    if (cols[0]?.flujo !== 25_000 || cols[0]?.precioUF !== 2990) sobra("la columna con orden dice lo de la orden, no lo de su informe");
  }
  return resultadoMD(id, ctx, cmp, [], fallas, texto);
}

// ── LOS ENLACES DEL MAPA (15-dic-2026, tanda de los tres hallazgos) ─────────
function resultadoEM(id: string, ctx: Ctx, texto: string, fallas: Falla[]): Resultado {
  const f = unicas(fallas);
  const caso = CASOS_ENLACES_MAPA.find((c) => c.id === id)!;
  return { caso, situacion: SIT_ENLACES_MAPA, corridas: [{ donde: "pantalla", salida: salidaPantalla(ctx, texto), fallas: f }], fallas: f, gravesSinLector: f.filter((x) => (GRAVES as readonly string[]).includes(x.cat)), pasa: !f.length };
}
const EM_AVISO = "aaaaaaaa-0000-4000-8000-0000000000e1";
const EM_DEPTO = { comuna: "Providencia", tipologia: "2D2B", m2: 60, precioUF: 4800, dormitorios: 2, lat: -33.43, lng: -70.61 };
const emPin = (id: string, precioUF: number) => ({ avisoId: id, comuna: "Providencia", dormitorios: 2, banos: 2, m2: 58, precioUF, lat: -33.431, lng: -70.611, veredicto: "COMPRAR", score: 78, flujo: 10_000 }) as unknown as PinMapa;
/** EM-01 y EM-02: el `?a=` de un depto que salió. */
function correrEnlaceSalio(ctx: Ctx, conInforme: boolean): Resultado {
  const fallas: Falla[] = [];
  const informe = conInforme ? { id: "inf-1", href: "/analisis/inf-1" } : null;
  const visibles = [emPin("aaaaaaaa-0000-4000-8000-0000000000e2", 4700), emPin("aaaaaaaa-0000-4000-8000-0000000000e3", 5000)];
  const ap = aperturaDelEnlace({ aviso: { avisoId: EM_AVISO, fuera: true, depto: EM_DEPTO, informe }, avisoId: EM_AVISO, enMapa: false, completo: false, visibles });
  if (ap.tipo !== "caido") fallas.push({ cat: "falta_lo_esperado", detalle: "el enlace a un depto que salió no abre la hoja «ya no está»" });
  else {
    if (!ap.parecidos.length) fallas.push({ cat: "falta_lo_esperado", detalle: "la hoja no ofrece los parecidos que convienen" });
    if (conInforme && ap.informe?.href !== "/analisis/inf-1") fallas.push({ cat: "falta_lo_esperado", detalle: "«Ver tu informe» no lleva al informe de la persona" });
    if (!conInforme && ap.informe) fallas.push({ cat: "sobra", detalle: "sin informe, la hoja ofrece uno" });
  }
  if (!conInforme && aperturaDelEnlace({ aviso: null, avisoId: EM_AVISO, enMapa: false, completo: true, visibles }).tipo !== "limpiar") fallas.push({ cat: "falta_lo_esperado", detalle: "un id que no existe queda elegido con todo el mapa cargado" });
  const texto = COMPARTIR_COPY.caido.despublicado + (conInforme ? ` [${ENLACE_COPY.verInforme}]` : "");
  return resultadoEM(conInforme ? "EM-01" : "EM-02", ctx, texto, fallas);
}
/** EM-06: sin informe, los parecidos salen de la fila guardada del aviso. */
function correrEnlaceSinInforme(ctx: Ctx): Resultado {
  const fallas: Falla[] = [];
  const depto = deptoDeFilaGuardada({ comuna: "Providencia", dormitorios: 2, banos: 2, superficie_m2: 60, precio: 192_000_000, moneda: "CLP", lat: -33.43, lng: -70.61 }, 40_000);
  if (!depto) fallas.push({ cat: "falta_lo_esperado", detalle: "la fila guardada no arma el depto" });
  const visibles = [emPin("aaaaaaaa-0000-4000-8000-0000000000e6", 4700), emPin("aaaaaaaa-0000-4000-8000-0000000000e7", 5000)];
  const ap = aperturaDelEnlace({ aviso: { avisoId: EM_AVISO, fuera: true, depto, informe: null }, avisoId: EM_AVISO, enMapa: false, completo: false, visibles });
  if (ap.tipo !== "caido" || !ap.parecidos.length) fallas.push({ cat: "falta_lo_esperado", detalle: "sin informe, la hoja no ofrece parecidos" });
  if (ap.tipo === "caido" && ap.informe) fallas.push({ cat: "sobra", detalle: "sin informe, la hoja ofrece uno" });
  return resultadoEM("EM-06", ctx, `${COMPARTIR_COPY.caido.despublicado} · ${depto ? lineaConPrecio(depto) : ""}`, fallas);
}
/** EM-05: la primera vez por un `?a=`, la hoja sola; la bienvenida al cerrarla. */
function correrEnlaceBienvenida(ctx: Ctx): Resultado {
  const fallas: Falla[] = [];
  if (bienvenidaSeVe({ pendiente: true, esperaEnlace: false, hojaAbierta: true })) fallas.push({ cat: "sobra", detalle: "la bienvenida tapa la hoja del enlace" });
  if (bienvenidaSeVe({ pendiente: true, esperaEnlace: true, hojaAbierta: false })) fallas.push({ cat: "sobra", detalle: "la bienvenida sale antes de que el enlace abra su hoja" });
  if (!bienvenidaSeVe({ pendiente: true, esperaEnlace: false, hojaAbierta: false })) fallas.push({ cat: "falta_lo_esperado", detalle: "al cerrar la hoja no aparece la bienvenida" });
  return resultadoEM("EM-05", ctx, COMPARTIR_COPY.caido.despublicado, fallas);
}
/** EM-03: `?n=10` sin depto, el mapa normal. */
function correrEnlaceN10(ctx: Ctx): Resultado {
  const fallas: Falla[] = [];
  const sp = new URLSearchParams("n=10");
  if (urlDePortal(portalDeUrl(sp).filtros) !== "") fallas.push({ cat: "sobra", detalle: "`?n=10` cambia los filtros del mapa" });
  if (compartidoDeUrl(sp)) fallas.push({ cat: "sobra", detalle: "`?n=10` se lee como un enlace compartido (hoja o franja)" });
  return resultadoEM("EM-03", ctx, "(el mapa normal)", fallas);
}
/** EM-04: el modo comparar vuelve solo al volver. */
function correrEnlaceComparar(ctx: Ctx): Resultado {
  const fallas: Falla[] = [];
  const v = `/explorar?a=${EM_AVISO}`;
  const raw = JSON.stringify({ m: "ltr", ids: ["aaaaaaaa-0000-4000-8000-0000000000e4", "aaaaaaaa-0000-4000-8000-0000000000e5"], ver: true, v });
  if (seleccionAlEntrar(raw, "ltr", { href: v, recarga: false }).ids.length !== 2) fallas.push({ cat: "falta_lo_esperado", detalle: "al volver del informe se pierde la comparación" });
  if (seleccionAlEntrar(raw, "ltr", { href: "/explorar", recarga: true }).ids.length !== 2) fallas.push({ cat: "falta_lo_esperado", detalle: "al recargar se pierde la comparación" });
  if (seleccionAlEntrar(raw, "ltr", { href: "/explorar", recarga: false }).ids.length) fallas.push({ cat: "sobra", detalle: "al entrar por el menú sigue la comparación de antes" });
  return resultadoEM("EM-04", ctx, "(el mapa)", fallas);
}

// ── EL MAPA CON UN PERFIL QUE DEJA FUERA DEPTOS (tanda 6) ───────────────────
export const SIT_LENTE = "El mapa con un perfil que deja fuera deptos";
/** Los tres estados (situaciones/perfil-lente.ts): el perfil guardado con tope bajo, Los Leones con la oferta pendiente, y La Moneda con
 *  el filtro de 1 dormitorio. Con cuenta: el perfil guardado solo existe con cuenta. */
export function estadosLente(ctx: Ctx): Array<{ clave: EstadoLente; e: EstadoConversacion }> {
  let e = estadoInicial({ cuenta: true });
  sembrarDesdeFila(e, { experiencia: "primera", renta_liquida_clp: 1_500_000, tipo_renta: "contrato", pie_uf: 380, rango_edad: "hasta_39", otras_cuotas_clp: 0 });
  e = decidir(e, { tipo: "dice", texto: "mi pie es UF 380" }, ctx).estado;
  if (!e.tope || e.tope.uf !== 1590) throw new Error(`el perfil del lente quedó con tope ${e.tope?.uf ?? "ninguno"}, no UF 1.590`);
  const leones = decidir(e, { tipo: "dice", texto: "muéstrame en metro Los Leones" }, { ...ctx, ficha: fichaDe({ intencion: "pide_ver", lugar: "Los Leones" }) }).estado;
  if (leones.preguntaAbierta?.tipo !== "alternativa") throw new Error("Los Leones no dejó la oferta de la estación cercana pendiente");
  let filtrado = decidir(e, { tipo: "dice", texto: "muéstrame en metro La Moneda" }, { ...ctx, ficha: fichaDe({ intencion: "pide_ver", lugar: "La Moneda" }) }).estado;
  filtrado = decidir(filtrado, { tipo: "dice", texto: "solo de 1 dormitorio" }, { ...ctx, ficha: fichaDe({ intencion: "pide_ver", dormitorios: [1] }) }).estado;
  return [{ clave: "lente", e }, { clave: "leones", e: leones }, { clave: "filtrado", e: filtrado }];
}
/** Lo último que Franco dijo en cada estado del lente (tanda 6b, para la corrida pagada): el lector de la ruta lo recibe (`ultimoFranco`),
 *  y la oferta de Los Leones está en esas burbujas. Se recalcula con `turno` solo para tener el texto; el estado sigue siendo el de arriba. */
export function francoDeEstadoLente(ctx: Ctx, clave: EstadoLente): string[] {
  const e = estadosLente(ctx)[0].e;
  if (clave === "lente") return [];
  if (clave === "leones") return turno(e, { tipo: "dice", texto: "muéstrame en metro Los Leones" }, ctx, { ficha: fichaDe({ intencion: "pide_ver", lugar: "Los Leones" }) }).burbujas;
  const m = turno(e, { tipo: "dice", texto: "muéstrame en metro La Moneda" }, ctx, { ficha: fichaDe({ intencion: "pide_ver", lugar: "La Moneda" }) }).estado;
  return turno(m, { tipo: "dice", texto: "solo de 1 dormitorio" }, ctx, { ficha: fichaDe({ intencion: "pide_ver", dormitorios: [1] }) }).burbujas;
}
/** Los lugares que nombra una respuesta (para «la misma pregunta, la misma respuesta»). */
const LUGARES_RE = new RegExp(`\\b(${[...new Set(METRO_STATIONS.map((x) => x.name))].sort((a, b) => b.length - a.length).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})\\b`, "g");
const lugaresDe = (t: string) => Array.from(new Set(t.match(LUGARES_RE) ?? [])).sort().join(", ");
function correrLente(c: CasoLente, ctx: Ctx): Resultado {
  const corridas: Corrida[] = [];
  const graves: Falla[] = [];
  for (const { clave, e } of estadosLente(ctx)) {
    if (!c.en.includes(clave)) continue;
    let est = e;
    for (const a of c.antes ?? []) est = turnoAntes(est, a, ctx);
    const ev: Evento = { tipo: "dice", texto: c.texto };
    const leida = c.leePor && clave in c.leePor ? c.leePor[clave] : c.lee;
    const ficha = leida ? fichaDe(leida) : null;
    const s = turno(est, ev, ctx, { ficha, colsServidor: (ids) => colsDeTres(ids, ctx, est.tope?.plazo ?? 30) });
    const fallas = [...juzgar(c, s, { enGuion: false, opcionesGuion: [], cuenta: true, antes: est, plazo: est.tope?.plazo ?? 30 }), ...revisarSugerencias(s, (t) => turno(s.estado, { tipo: "dice", texto: t }, ctx, { ficha: null, colsServidor: (ids) => colsDeTres(ids, ctx, s.estado.tope?.plazo ?? 30) }))];
    // LA MISMA PREGUNTA EN EL MISMO ESTADO DA LA MISMA RESPUESTA (tanda 6, chequeo general; B1: Manuel Montt y después Salvador).
    if (c.repetir) {
      const s2 = turno(s.estado, ev, ctx, { ficha, colsServidor: (ids) => colsDeTres(ids, ctx, est.tope?.plazo ?? 30) });
      const a = lugaresDe(s.burbujas.join(" ")), b2 = lugaresDe(s2.burbujas.join(" "));
      if (a !== b2) fallas.push({ cat: "contradice", detalle: `la misma pregunta otra vez nombra otros lugares: «${a}» y después «${b2}»` });
    }
    corridas.push({ donde: clave, salida: s, fallas });
    const s0 = turno(est, ev, ctx, { ficha: null, colsServidor: (ids) => colsDeTres(ids, ctx, est.tope?.plazo ?? 30) });
    graves.push(...juzgar(c, s0, { enGuion: false, opcionesGuion: [], cuenta: true, antes: est }).filter((f) => (GRAVES as readonly string[]).includes(f.cat)).map((f) => ({ ...f, detalle: `${clave}: ${f.detalle}` })));
  }
  const fallas = unicas(corridas.flatMap((x) => x.fallas));
  return { caso: c, situacion: SIT_LENTE, corridas, fallas, gravesSinLector: unicas(graves), pasa: corridas.length > 0 && !fallas.length };
}

// ── DENTRO DEL DEPTO (tanda 4, B) ───────────────────────────────────────────
/** El valor guardado del veredicto (o cualquier veredicto en mayúsculas) dentro de una sugerencia o un botón. */
const ROTULO_VEREDICTO = /\b(COMPRAR|AJUSTA SUPUESTOS|AJUSTAR|BUSCAR OTRA|BUSCAR OTRO)\b|Ajusta supuestos/;
export const SIT_DEPTO = "Dentro del depto (informe de renta larga)";
let deptos: Array<{ p: PantallaDepto; d: DeptoAbierto; x: LoQueMuestra; motor: MotorSim }> | null = null;
/** Las tres pantallas sobre el depto de muestra del motor fijo: el informe sin administración, con 7 % y Mis deptos con datos fijos. */
export function deptosBanco() {
  if (deptos) return deptos;
  const base = { ...(MOTOR_MUESTRA.cuerpo as unknown as AnalisisInput), precio: 3090 };
  const conAdmin: AnalisisInput = { ...base, usaAdministrador: true, comisionAdministrador: 7 };
  const correr = (input: AnalisisInput) => recomputeResultsForLegacy(input, MOTOR_MUESTRA.uf, MOTOR_MUESTRA.mediana as never, new Date(MOTOR_MUESTRA.asOf));
  const informe = (input: AnalisisInput, id: string) => {
    const results = correr(input);
    const args = { analisisId: id, avisoId: null, lugar: String(input.comuna ?? ""), loQueVe: [], firmado: false, invertir: null };
    // El motor de la simulación, como lo arma la ruta (datosDelDepto › motorDelInforme).
    const motor = motorDelInforme({ input, results, ufFrozen: MOTOR_MUESTRA.uf, medianaComuna: MOTOR_MUESTRA.mediana, asOf: new Date(MOTOR_MUESTRA.asOf), args });
    return { d: deptoDelInforme({ ...args, results, input, veredicto: results.veredicto ?? null }), x: loQueMuestra(results, input), motor };
  };
  const r0 = correr(base);
  const cifras = cifrasDeDepto({ publicadoUF: 3090, arriendoNoche: null, flujoNoche: null, analisis: { arriendoCLP: MOTOR_MUESTRA.arriendoCLP, flujoCLP: null, motor: MOTOR_MUESTRA, comparables: 6 }, uf: MOTOR_MUESTRA.uf, comparables: null });
  const mis = deptoDeMisDeptos({ avisoId: "22222222-3333-4444-8555-666666666666", cifras, veredicto: r0.veredicto ?? null, score: r0.score ?? null, lugar: "Providencia", loQueVe: [], motor: { results: r0, input: base } });
  deptos = [
    { p: "informe", ...informe(base, "11111111-2222-4333-8444-555555555555") },
    { p: "informe_admin", ...informe(conAdmin, "11111111-2222-4333-8444-555555555556") },
    { p: "informe_pie", ...informe({ ...base, cuotaCreditoPie: 150000 } as AnalisisInput, "11111111-2222-4333-8444-555555555557") },
    { p: "mis_deptos", d: mis, x: loQueMuestra(r0, base), motor: motorDeMisDeptos({ input: base, results: r0, motor: MOTOR_MUESTRA as never, avisoId: "22222222-3333-4444-8555-666666666666", lugar: "Providencia", pocosComparables: false }) },
  ];
  return deptos;
}
function correrDepto(c: CasoDepto): Resultado {
  const corridas: Corrida[] = [];
  for (const { p, d, x, motor } of deptosBanco()) {
    if (c.en ? !c.en.includes(p) : p === "informe_pie") continue;
    // El saludo primero (como cuando abre el informe), y la pregunta.
    const r0 = decidirEnDepto(estadoInicial({ cuenta: true }), { tipo: "en_depto" }, { depto: d, motor });
    const e0 = r0.estado;
    const r = decidirEnDepto(e0, { tipo: "dice", texto: c.texto }, { depto: d, motor });
    // Dentro del depto la duda no es una parte de la decisión: la ruta la contesta aparte (r.duda) y su texto es la respuesta escrita.
    const resp = armarRespuesta({ estado: r.estado, decision: r.duda ? { ...r.decision, partes: [{ p: "depto", d: { texto: AL_MODELO } }, ...r.decision.partes] } : r.decision, duda: () => AL_MODELO, puntoMuertoS: 40 });
    // La tarjeta de la simulación trae su texto («Lo calculé con el mismo motor del informe…») y sus filas: también es respuesta escrita.
    const burbujas = resp.mensajes.flatMap((m) => m.tipo === "texto" ? [(m as { texto: string }).texto]
      : m.tipo === "simulacion" ? [`[${(m as { titulo: string }).titulo}] ${(m as { filas: Array<{ k: string; antes: string; despues: string }> }).filas.map((f) => `${f.k} ${f.antes} → ${f.despues}`).join(" · ")} ${(m as { texto?: string }).texto ?? ""}`.trim()] : []);
    const via: SalidaTurno["via"] = r.duda ? "modelo" : burbujas.length ? "codigo" : "nada";
    const salida = { via, partes: r.decision.partes.map((q) => q.p), plan: null as never, burbujas, bloques: [], opciones: resp.opciones?.map((o) => o.texto) ?? [], sugerencias: resp.sugerencias ?? [], campo: null, acciones: [],
      preguntaModelo: r.duda ? c.texto : null, comparacionAlModelo: null, estado: r.estado, r: resp } as unknown as SalidaTurno;
    const F: Falla[] = [];
    const texto = burbujas.join(" ");
    const ed = c.esperaDepto;
    if (!burbujas.length) F.push({ cat: "no_entiende", detalle: "una pregunta sin respuesta escrita" });
    // EL VEREDICTO CON EL NOMBRE DE LA PANTALLA, EN TODO EL CHAT (tanda 7, punto 7: «Dice AJUSTA SUPUESTOS»).
    if (VEREDICTO_GUARDADO.test(texto)) F.push({ cat: "palabra_interna", detalle: "dice el veredicto con el nombre guardado, no con el de la pantalla (comprar, ajustar, buscar otro)" });
    else if (ed.via === "codigo" && via === "modelo") F.push({ cat: "responde_otra", detalle: "esperaba la cifra del informe por código; la manda al modelo" });
    for (const k of ed.cifras?.(x, p) ?? []) if (!texto.includes(k)) F.push({ cat: "cifra_distinta", detalle: `no dice ${k}, la cifra del informe` });
    for (const s0 of ed.si ?? []) if (!s0.re.test(texto)) F.push({ cat: "falta_lo_esperado", detalle: s0.por });
    for (const bt of ed.botones ?? []) if (!(salida.opciones as string[]).some((o) => bt.test(o))) F.push({ cat: "boton", detalle: `falta el botón ${bt.source}` });
    for (const n of ed.no ?? []) if ((typeof n.re === "function" ? n.re(x) : n.re).test(texto)) F.push({ cat: "responde_otra", detalle: n.por });
    // LAS SUGERENCIAS Y LOS BOTONES SIN EL RÓTULO INTERNO DEL VEREDICTO (tanda 6b, punto 5: «¿Por qué dice AJUSTA SUPUESTOS?»): lo que la
    // persona toca habla como la pantalla, no con el valor guardado. También las del saludo.
    const saludo = armarRespuesta({ estado: e0, decision: r0.decision, duda: () => "", puntoMuertoS: 40 });
    const tocables = [...(salida.sugerencias as string[]), ...(salida.opciones as string[]), ...(saludo.sugerencias ?? []), ...(saludo.opciones ?? []).map((o) => o.texto)];
    for (const t of tocables) { const m = ROTULO_VEREDICTO.exec(t); if (m) F.push({ cat: "palabra_interna", detalle: `«${t}» lleva el rótulo interno «${m[0]}»` }); }
    corridas.push({ donde: p, salida, fallas: F });
  }
  const fallas = unicas(corridas.flatMap((k) => k.fallas));
  return { caso: c, situacion: SIT_DEPTO, corridas, fallas, gravesSinLector: [], pasa: corridas.length > 0 && !fallas.length };
}

interface Corrida { donde: string; salida: SalidaTurno; fallas: Falla[]; esc?: Escenario }
const milesB = (n: number) => Math.round(Math.abs(n)).toLocaleString("es-CL");
const escRe = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Los deptos de sus 3 como los nombra una respuesta («el 2», «el de UF 2.700») y sus cifras (tanda 2: el chequeo de coherencia). */
function datosMapa(ids: readonly string[], ctx: Ctx, plazo: number, e?: EstadoConversacion): DatoDepto[] {
  return ids.map((id) => ctx.universo.find((c) => c.id === id)).filter((c): c is Candidato => !!c).map((c, i) => {
    const cap = capRate(c, ctx.uf);
    return { id: `el ${i + 1}`, refs: new RegExp(`\\bel ${i + 1}\\b|\\bel de UF ${escRe(milesB(c.precioUF))}\\b`), rinde: cap == null ? null : cap * 100, flujo: (c.flujo as Record<number, number | null>)[plazo] ?? null, precio: c.precioUF, m2: c.m2 ?? null, arriendo: c.arriendo ?? null, extra: [...Object.values(c.flujo).filter((f): f is number => f != null).map((f) => `${milesB(f)}`), ...(e ? dividendoCifras(e, ctx, c) : [])] };
  });
}
/** El dividendo aproximado de un depto y las cifras de su base (el pie, la tasa del día): las dice Franco sin cuenta (tanda 3, punto C). */
function dividendoCifras(e: EstadoConversacion, ctx: Ctx, c: Candidato): string[] {
  const d = dividendoDe(e, ctx, c);
  return [`$${milesB(d.clp)}`, ...cifrasDe(d.base)];
}
function datosCmp(cols: readonly DeptoCmpMapa[]): DatoDepto[] {
  return cols.map((c) => ({ id: `el de ${c.nombre}`, refs: new RegExp(`\\bel de ${escRe(c.nombre)}\\b|\\bel de UF ${escRe(milesB(c.precioUF))}\\b`), rinde: c.rindePct, flujo: c.flujo, precio: c.precioUF, m2: c.m2 ?? null, arriendo: c.arriendo }));
}
/** Sus 3 como columnas de la comparación (las mismas cifras que mostraría la comparación de esos deptos: tanda 3, MG-52/53). */
export function colsDeTres(ids: readonly string[], ctx: Ctx, plazo: number): DeptoCmpMapa[] {
  return ids.map((id) => ctx.universo.find((c) => c.id === id)).filter((c): c is Candidato => !!c).map((x) => {
    const cr = capRate(x, ctx.uf);
    return { avisoId: x.id, nombre: x.id, dormitorios: x.dormitorios, m2: x.m2 ?? null, precioUF: x.precioUF, arriendo: x.arriendo ?? null, rindePct: cr == null ? null : Math.round(cr * 1000) / 10, flujo: (x.flujo as Record<number, number | null>)[plazo] ?? null, clase: "comprar", score: x.score ?? null } as DeptoCmpMapa;
  });
}
/** Una frase de antes, con la ficha del lector si el caso la trae. */
export const turnoAntes = (e: EstadoConversacion, a: Antes, ctx: Ctx, pantalla?: Pantalla) => turno(e, { tipo: "dice", texto: textoAntes(a) }, ctx, { pantalla: pantalla ?? null, ficha: typeof a !== "string" && a.lee ? fichaDe(a.lee) : null }).estado;
const SOBRE_DEPTOS = (partes: string[]) => partes.some((p) => familia(p) === "deptos" || p === "por_que_tres" || p === "proponer_4");
interface Resultado { caso: Caso; situacion: string; corridas: Corrida[]; fallas: Falla[]; gravesSinLector: Falla[]; pasa: boolean }

const unicas = (fs: Falla[]) => { const v = new Set<string>(); return fs.filter((f) => { const k = `${f.cat}|${f.detalle}`; if (v.has(k)) return false; v.add(k); return true; }); };

function correrMapa(c: CasoMapa, ctx: Ctx): Resultado {
  const corridas: Corrida[] = [];
  const graves: Falla[] = [];
  for (const cuenta of [true, false]) {
    for (const p of pasos(ctx, cuenta)) {
      if (c.paso && p.clave !== c.paso) continue;
      const estados: Array<{ e: EstadoConversacion; tres: boolean }> = [];
      if (c.tres !== "solo") estados.push({ e: p.e, tres: false });
      if (c.tres) estados.push({ e: conTres(p.e), tres: true });
      for (const { e, tres } of estados) {
        let est = e;
        for (const a of c.antes ?? []) est = turnoAntes(est, a, ctx);
        // Los botones del guion son los de la pregunta del paso, no los que dejó una frase de antes (los de un depto: tanda 3).
        const opcionesGuion = e.opciones.map((o) => o.texto);
        const ev: Evento = { tipo: "dice", texto: c.texto };
        const s = turno(est, ev, ctx, { ficha: c.lee ? fichaDe(c.lee) : null });
        const donde = `${p.clave}${cuenta ? "" : " · sin cuenta"}${tres ? " · con sus 3" : ""}`;
        const ids = s.estado.mirando.tres.length ? s.estado.mirando.tres : est.mirando.tres;
        const esc: Escenario = { clave: `mapa|${ids.join(",")}`, datos: datosMapa(ids, ctx, s.estado.tope?.plazo ?? 30, s.estado), texto: s.burbujas.join(" ").replace(AL_MODELO_RE, ""), persona: c.texto, sobreDeptos: SOBRE_DEPTOS(s.partes) };
        const colsTres = c.espera.cifrasComoCmp && ids.length ? colsDeTres(ids, ctx, s.estado.tope?.plazo ?? 30) : undefined;
        corridas.push({ donde, salida: s, fallas: [...juzgar(c, s, { enGuion: true, opcionesGuion, cuenta, antes: est, colsTres, plazo: s.estado.tope?.plazo ?? 30 }), ...revisarSugerencias(s, (t) => turno(s.estado, { tipo: "dice", texto: t }, ctx, { ficha: null }))], esc });
        const s0 = turno(est, ev, ctx, { ficha: null });
        graves.push(...juzgar(c, s0, { enGuion: true, opcionesGuion, cuenta, antes: est }).filter((f) => (GRAVES as readonly string[]).includes(f.cat)).map((f) => ({ ...f, detalle: `${donde}: ${f.detalle}` })));
      }
    }
  }
  const fallas = unicas(corridas.flatMap((x) => x.fallas));
  return { caso: c, situacion: "Mapa, a mitad del guion", corridas, fallas, gravesSinLector: unicas(graves), pasa: corridas.length > 0 && !fallas.length };
}

const DONDE_CMP: Record<Variante, string> = { dos: "de dos", tres: "de tres", str: "renta corta", pie30: "pie 30 %", div2: "de dos, divididos", div3: "de tres, divididos", pos: "de dos, uno deja plata",
  e_v2: "de dos, empate en el veredicto", e_r2: "de dos, empate en lo que rinde", e_m2: "de dos, empate en el mes", e_v3: "de tres, empate en el veredicto", e_r3: "de tres, empate en lo que rinde", e_m3: "de tres, empate en el mes" };
const AL_MODELO_RE = /‹va al modelo›/g;
export function pantallaDe(v: Variante): Pantalla {
  // Tanda 2 (punto 3): comparaciones divididas, donde ninguno gana en las tres cosas. De dos: el de Ñuble conviene al precio publicado; el de
  // Irarrázaval rinde más y en él pones menos. De tres: cada uno gana en una. Y una donde uno deja plata al mes (punto 4).
  // Tanda 3 (punto A1): empates. Un empate no cuenta en contra: si uno gana en todo lo que es distinto, Franco lo nombra. La de dos en el
  // veredicto es la de La Moneda que vio Claude en Chrome (los dos Comprar; uno rinde 5,6 contra 5,3 y pide menos al mes).
  const B_COMPRA: DeptoCmpMapa = { ...COL_B, clase: "comprar", convieneDesdeUF: undefined, score: 72 };
  const C_COMPRA: DeptoCmpMapa = { ...COL_C, clase: "comprar", convieneDesdeUF: undefined, score: 71 };
  if (v === "e_v2") return { ids: [COL_A.avisoId, COL_B.avisoId], cols: [{ ...COL_A, rindePct: 5.6, flujo: -60_000 }, { ...B_COMPRA, rindePct: 5.3, flujo: -110_000 }], str: false, pie: 20, plazo: 30 };
  if (v === "e_r2") return { ids: [COL_A.avisoId, COL_B.avisoId], cols: [COL_A, { ...COL_B, rindePct: 6.3 }], str: false, pie: 20, plazo: 30 };
  if (v === "e_m2") return { ids: [COL_A.avisoId, COL_B.avisoId], cols: [{ ...COL_A, flujo: -120_000 }, { ...COL_B, flujo: -120_000 }], str: false, pie: 20, plazo: 30 };
  if (v === "e_v3") return { ids: [COL_A.avisoId, COL_B.avisoId, COL_C.avisoId], cols: [COL_A, B_COMPRA, C_COMPRA], str: false, pie: 20, plazo: 30 };
  if (v === "e_r3") return { ids: [COL_A.avisoId, COL_B.avisoId, COL_C.avisoId], cols: [COL_A, { ...COL_B, rindePct: 6.3 }, COL_C], str: false, pie: 20, plazo: 30 };
  if (v === "e_m3") return { ids: [COL_A.avisoId, COL_B.avisoId, COL_C.avisoId], cols: [COL_A, COL_B, { ...COL_C, flujo: -95_000 }], str: false, pie: 20, plazo: 30 };
  if (v === "div2") return { ids: [COL_A.avisoId, COL_B.avisoId], cols: [{ ...COL_A, rindePct: 5.5, flujo: -150_000 }, { ...COL_B, rindePct: 6.1, flujo: -90_000 }], str: false, pie: 20, plazo: 30 };
  if (v === "div3") return { ids: [COL_A.avisoId, COL_B.avisoId, COL_C.avisoId], cols: [{ ...COL_A, rindePct: 5.5, flujo: -150_000 }, { ...COL_B, rindePct: 6.1, flujo: -130_000 }, { ...COL_C, rindePct: 5.9, flujo: -90_000 }], str: false, pie: 20, plazo: 30 };
  if (v === "pos") return { ids: [COL_A.avisoId, COL_B.avisoId], cols: [{ ...COL_A, flujo: 25_000 }, COL_B], str: false, pie: 20, plazo: 30 };
  if (v === "tres") return { ids: [COL_A.avisoId, COL_B.avisoId, COL_C.avisoId], cols: [COL_A, COL_B, COL_C], str: false, pie: 20, plazo: 30 };
  if (v === "str") return { ids: [COL_A.avisoId, COL_B.avisoId], cols: [{ ...COL_A, arriendo: 1_050_000, rindePct: 8.2, flujo: null }, { ...COL_B, arriendo: 980_000, rindePct: 8.8, flujo: null }], str: true, pie: 20, plazo: 30 };
  if (v === "pie30") return { ids: [COL_A.avisoId, COL_B.avisoId], cols: [{ ...COL_A, flujo: -40_000 }, { ...COL_B, flujo: -120_000 }], str: false, pie: 30, plazo: 30 };
  return { ids: [COL_A.avisoId, COL_B.avisoId], cols: [COL_A, COL_B], str: false, pie: 20, plazo: 30 };
}
function correrCmp(c: CasoCmp, ctx: Ctx): Resultado {
  const corridas: Corrida[] = [];
  const graves: Falla[] = [];
  const enGuion = pasos(ctx, true).find((p) => p.clave === "tipoRenta")!.e;
  for (const v of c.en) {
    const pant = pantallaDe(v);
    // La comparación queda en el hilo (evento «comparo»), con el guion pendiente detrás.
    let e = turno(enGuion, { tipo: "comparo" }, ctx, { pantalla: pant }).estado;
    for (const a of c.antes ?? []) e = turnoAntes(e, a, ctx, pant);
    const ev: Evento = { tipo: "dice", texto: c.texto };
    const o = { antes: e, enGuion: false, opcionesGuion: enGuion.opciones.map((x) => x.texto), cols: pant.cols as DeptoCmpMapa[], pie: pant.pie, plazo: pant.plazo, cuenta: true };
    const s = turno(e, ev, ctx, { pantalla: pant, ficha: c.lee ? fichaDe(c.lee) : null });
    corridas.push({ donde: DONDE_CMP[v], salida: s, fallas: [...juzgar(c, s, o), ...revisarSugerencias(s, (t) => turno(s.estado, { tipo: "dice", texto: t }, ctx, { pantalla: pant, ficha: null }))], esc: { clave: `cmp|${v}`, datos: datosCmp(pant.cols as DeptoCmpMapa[]), texto: s.burbujas.join(" ").replace(AL_MODELO_RE, ""), persona: c.texto, sobreDeptos: false } });
    const s0 = turno(e, ev, ctx, { pantalla: pant, ficha: null });
    graves.push(...juzgar(c, s0, o).filter((f) => (GRAVES as readonly string[]).includes(f.cat)).map((f) => ({ ...f, detalle: `${v}: ${f.detalle}` })));
  }
  const fallas = unicas(corridas.flatMap((x) => x.fallas));
  return { caso: c, situacion: "Comparación abierta", corridas, fallas, gravesSinLector: unicas(graves), pasa: !fallas.length };
}

// ── La página ────────────────────────────────────────────────────────────────
const nota = (pasan: number, total: number) => (1 + (6 * pasan) / total).toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export { RINDE_BANCO };
const esGrave = (f: Falla) => (GRAVES as readonly string[]).includes(f.cat);
/** LA DUDA POR CÓDIGO (tanda 3, punto B): los controles contra respuestas escritas, y lo que recibe el modelo. Sin modelo. */
const SIT_DUDA = "La duda (controles y lo que recibe el modelo)";
function correrDuda(c: CasoDuda, ctx: Ctx): Resultado {
  const caso = { id: c.id, fuente: c.fuente, texto: c.pregunta, espera: { accion: "cualquiera" }, nota: c.nota } as Caso;
  const F: Falla[] = [];
  let mostrado: string;
  if (c.tipo === "controles") {
    // Como la ruta (tanda 3b): los controles reciben la variable del modelo y el criterio. La variable es la del caso (lo que sabía Franco en
    // esa conversación) o la del paso del guion para esa pregunta.
    const p0 = pasos(ctx, true).find((x) => x.clave === "tipoRenta")!;
    const variable = c.sabe ? `LO QUE YA SABE FRANCO:\n${c.sabe.join("\n")}\n\nLA DUDA DE LA PERSONA: «${c.pregunta}»${c.escrito ? `\n\nSU MENSAJE ENTERO: «${c.escrito}»` : ""}` : variableDuda({ e: p0.e, despues: "", pregunta: c.pregunta, uf: ctx.uf, tasaPct: ctx.tasaPct, escrito: c.escrito, rinde: RINDE_BANCO });
    const pedidos = controlesDuda(c.respuesta, c.pregunta, { variable, md: CRITERIO_MD });
    mostrado = `«${c.respuesta}» → ${pedidos.length ? `vuelve con: ${pedidos.join(" / ")}` : "sale tal cual"}`;
    if (c.debe === "rechazar" && !pedidos.length) F.push({ cat: "sobra", detalle: "los controles la dejan salir (tenía que volver con un pedido)" });
    if (c.debe === "pasar" && pedidos.length) F.push({ cat: "falta_lo_esperado", detalle: `los controles la frenan: ${pedidos.join(" / ")}` });
  } else {
    const p = pasos(ctx, !c.sinCuenta).find((x) => x.clave === "tipoRenta")!;
    const variable = variableDuda({ e: p.e, despues: "", pregunta: c.pregunta, antes: c.antes ?? [], uf: ctx.uf, tasaPct: ctx.tasaPct, rinde: c.conComunas ? RINDE_BANCO : null });
    mostrado = `variable: «${variable.replace(/\n/g, " ⏎ ").slice(0, 600)}»`;
    for (const [donde, txt, ch] of [["la variable", variable, c.variable], ["el criterio", CRITERIO_MD, c.criterio]] as const) {
      for (const x of ch?.si ?? []) if (!x.re.test(txt)) F.push({ cat: x.cat ?? "falta_lo_esperado", detalle: x.por ?? `${donde} no lleva ${x.re}` });
      for (const x of ch?.no ?? []) if (x.re.test(txt)) F.push({ cat: x.cat ?? "sobra", detalle: x.por ?? `${donde} lleva ${x.re}` });
    }
  }
  const salida = { via: "modelo", partes: [c.tipo], burbujas: [mostrado], bloques: [], opciones: [], sugerencias: [], campo: null, acciones: [] } as unknown as SalidaTurno;
  return { caso, situacion: SIT_DUDA, corridas: [{ donde: c.tipo, salida, fallas: F }], fallas: F, gravesSinLector: [], pasa: !F.length };
}

function respuestaDe(r: Resultado): string {
  // La corrida que muestra la primera falla (o la primera, si pasa). Si corre con sus 3 y sin ellos, las dos (tanda 2: sin sus 3, Franco
  // elige OTROS 3, y la página mostraba solo esa; al lado de un caso con sus 3 parecía una contradicción).
  const k = r.corridas.find((x) => x.fallas.length) ?? r.corridas[0];
  if (!k) return "(no corrió)";
  const con3 = r.corridas.find((x) => x.donde.includes("con sus 3"));
  if (!r.corridas.some((x) => x.fallas.length) && con3 && con3 !== k) return `${unaRespuesta(k)}\n  - y con sus 3: ${unaRespuesta(con3)}`;
  return unaRespuesta(k);
}
function unaRespuesta(k: Corrida): string {
  const s = k.salida;
  // La tarjeta del tope se lee con lo que dice (16-dic-2026, TC-01): «[tarjeta]» solo no dejaba ver el tope en cero.
  const tarjeta = s.r?.mensajes?.find((m) => m.tipo === "tarjeta") as { texto?: string } | undefined;
  const partes = [...s.bloques.map((b) => `[${b === "comparacion_mapa" ? "la tabla de la comparación" : b === "tarjeta" && tarjeta?.texto ? `tarjeta: ${tarjeta.texto}` : b}]`), ...s.burbujas.map((b) => `«${b}»`)];
  const extra = [s.opciones.length ? `botones: ${s.opciones.join(" · ")}` : "", s.sugerencias.length ? `sugerencias: ${s.sugerencias.join(" · ")}` : "", s.campo ? `campo: ${s.campo}` : ""].filter(Boolean).join("; ");
  return `(${k.donde}) ${partes.join(" ")}${extra ? ` — ${extra}` : ""}`;
}
function esperadoDe(c: Caso): string {
  const e = c.espera;
  const acc = (Array.isArray(e.accion) ? e.accion : [e.accion]).map((a) => ({ mapa: "mover el mapa", comparar_pedir: "dejar el mapa eligiendo para comparar", comparar_sumar: "sumar un depto a la comparación abierta", cmp: "contestar con la comparación", modelo: "pasarla al modelo", dato: "tomar la respuesta del guion", aclara: "preguntar de cuál depto habla", codigo: "contestar por código", cualquiera: "cualquier respuesta" } as Record<string, string>)[a] ?? `contestar con ${a.slice(5)}`).join(" o ");
  const mas = [e.lugar ? `a ${e.lugar}` : "", e.quienGana ? "con la frase de quién gana" : "", ...(e.si ?? []).map((x) => x.pide ?? x.por ?? `que diga ${x.re}`).map((x) => x.replace(/^no (dice|nombra|habla)/, (m) => m.replace("no ", ""))), ...(e.no ?? []).map((x) => `que no diga ${x.re.source}`), ...(e.temaNo ?? []).map((t) => `sin ${t}`), e.boton ? `con el botón ${e.boton}` : ""].filter(Boolean);
  return `${acc}${mas.length ? `; ${mas.join("; ")}` : ""}. Una sola respuesta, sin el guion intercalado, sin palabras internas.`;
}

function pagina(rs: Resultado[], sha: string): string {
  const L: string[] = [];
  const graves = rs.filter((r) => r.fallas.some(esGrave));
  L.push(`# Banco de preguntas · capa gratis`, "", `Commit \`${sha}\` · ${new Date().toISOString().slice(0, 10)} · todo por código, con el lector simulado (cero modelo).`, "");
  L.push(graves.length ? `**${graves.length} casos con falla grave: así no se entrega a Fabrizio.**` : "**Sin fallas graves.**", "");
  L.push("| Situación | Casos | Pasan | Nota (1 a 7) | Con falla grave | Graves sin lector |", "|---|---|---|---|---|---|");
  for (const sit of Array.from(new Set(rs.map((r) => r.situacion)))) {
    const xs = rs.filter((r) => r.situacion === sit);
    const p = xs.filter((r) => r.pasa).length;
    L.push(`| ${sit} | ${xs.length} | ${p} (${Math.round((100 * p) / xs.length)} %) | ${nota(p, xs.length)} | ${xs.filter((r) => r.fallas.some(esGrave)).length} | ${xs.filter((r) => r.gravesSinLector.length).length} |`);
  }
  L.push("", "## Fallas por tipo", "", "| Tipo | Grave | Casos |", "|---|---|---|");
  const cats = new Map<Categoria, Set<string>>();
  for (const r of rs) for (const f of r.fallas) { if (!cats.has(f.cat)) cats.set(f.cat, new Set()); cats.get(f.cat)!.add(r.caso.id); }
  for (const [k, v] of Array.from(cats.entries()).sort((a, b) => Number(esGrave({ cat: b[0], detalle: "" })) - Number(esGrave({ cat: a[0], detalle: "" })) || b[1].size - a[1].size)) L.push(`| ${NOMBRE_CATEGORIA[k]} | ${esGrave({ cat: k, detalle: "" }) ? "sí" : "no"} | ${v.size}: ${Array.from(v).join(", ")} |`);
  for (const sit of Array.from(new Set(rs.map((r) => r.situacion)))) {
    L.push("", `## ${sit}: las fallas`, "");
    const xs = rs.filter((r) => r.situacion === sit && !r.pasa).sort((a, b) => Number(b.fallas.some(esGrave)) - Number(a.fallas.some(esGrave)));
    if (!xs.length) L.push("Todos pasan.");
    for (const r of xs) {
      L.push(`### ${r.caso.id} · «${r.caso.texto}»${r.fallas.some(esGrave) ? " · GRAVE" : ""}`, "");
      L.push(`- **Fuente:** ${r.caso.fuente}${r.caso.variante_de ? ` (variante de ${r.caso.variante_de})` : ""}${r.caso.nota ? ` — ${r.caso.nota}` : ""}`);
      if (r.caso.antes?.length) L.push(`- **Antes:** ${r.caso.antes.map((a) => `«${textoAntes(a)}»`).join(", ")}`);
      L.push(`- **Esperado:** ${esperadoDe(r.caso)}`);
      L.push(`- **Respondió Franco:** ${respuestaDe(r)}`);
      const fallanEn = r.corridas.filter((x) => x.fallas.length).map((x) => x.donde);
      L.push(`- **Falla en:** ${fallanEn.length === r.corridas.length ? `todas sus corridas (${r.corridas.length})` : `${fallanEn.length} de ${r.corridas.length} corridas: ${fallanEn.join(", ")}`}`);
      for (const f of r.fallas) L.push(`- ${esGrave(f) ? "⛔" : "·"} ${NOMBRE_CATEGORIA[f.cat]}: ${f.detalle}`);
      L.push("");
    }
    const sl = rs.filter((r) => r.situacion === sit && r.gravesSinLector.length && !r.fallas.some(esGrave));
    if (sl.length) {
      L.push(`### Graves solo sin lector (las reglas solas)`, "");
      for (const r of sl) L.push(`- ${r.caso.id} «${r.caso.texto}»: ${r.gravesSinLector.slice(0, 2).map((f) => `${NOMBRE_CATEGORIA[f.cat]} (${f.detalle})`).join("; ")}${r.gravesSinLector.length > 2 ? ` y ${r.gravesSinLector.length - 2} más` : ""}`);
    }
  }
  // Los verdes también con su respuesta: un verde falso solo se ve leyéndolo (la regla de los instrumentos, CLAUDE.md § Testing).
  L.push("", "## Los que pasan, con lo que respondió Franco", "");
  const verdes = rs.filter((r) => r.pasa);
  if (!verdes.length) L.push("Ninguno.");
  for (const r of verdes) L.push(`- **${r.caso.id}** «${r.caso.texto}» → ${respuestaDe(r)}`);
  L.push("");
  return L.join("\n");
}

/** `--listado`: los casos con su resultado esperado, en tablas de markdown (para el documento; sin correr nada). */
function listado(): string {
  const fila = (c: Caso & { paso?: string; tres?: string; en?: string[] }) => `| ${c.id} | «${c.texto.replace(/\|/g, "/")}»${c.antes?.length ? ` (después de ${c.antes.map((a) => `«${textoAntes(a)}»`).join(", ")})` : ""} | ${c.fuente}${c.variante_de ? ` (de ${c.variante_de})` : ""} | ${c.paso ? `paso ${c.paso}` : c.tres === "solo" ? "con sus 3" : c.tres ? "todos los pasos, también con sus 3" : c.en ? c.en.join(", ") : "todos los pasos"} | ${esperadoDe(c).replace(/ Una sola respuesta, sin el guion intercalado, sin palabras internas\.$/, "").replace(/\|/g, "/")} |`;
  const cab = "| Caso | Frase | Fuente | Dónde corre | Resultado esperado |\n|---|---|---|---|---|";
  return [`### Mapa, a mitad del guion (${CASOS_MAPA_GUION.length} casos)`, "", cab, ...CASOS_MAPA_GUION.map(fila), "", `### Comparación abierta (${CASOS_COMPARACION.length} casos)`, "", cab, ...CASOS_COMPARACION.map(fila), ""].join("\n");
}

/** Corre el banco entero (sin escribir nada). Lo usan esta línea de comandos y el tier BANCO del QUICK. */
export function correrBanco(): { rs: Resultado[]; rojos: Record<string, string[]>; rojasAnotadas: Record<string, string[]> } {
  const ctx = ctxBanco();
  const rs: Resultado[] = [...CASOS_MAPA_GUION.map((c) => correrMapa(c, ctx)), ...CASOS_COMPARACION.map((c) => correrCmp(c, ctx)), ...CASOS_DUDA.map((c) => correrDuda(c, ctx)), ...CASOS_PERFIL.map((c) => correrPerfil(c, ctx)), ...CASOS_LENTE.map((c) => correrLente(c, ctxTope())), ...CASOS_ZONAS.map((c) => correrZonas(c, ctxZonas())), ...CASOS_CODIGOS.map((c) => correrCodigos(c, ctxTope())), correrVistaChat(ctxTope()), correrTopeCero(ctxTope()), correrPrecioBajoAnalizar(ctxTope()), correrPrecioBajoAnalizarStr(ctxTope()), correrPrecioBajoGuardados(ctxTope()), correrEnlaceSalio(ctxTope(), true), correrEnlaceSalio(ctxTope(), false), correrEnlaceN10(ctxTope()), correrEnlaceComparar(ctxTope()), correrEnlaceBienvenida(ctxTope()), correrEnlaceSinInforme(ctxTope()), ...CASOS_MIS_DEPTOS.map((c) => correrMisDeptos(c.id, ctxTope())), ...CASOS_MI_PERFIL.map((c) => correrMiPerfil(c.id, ctxTope())), ...CASOS_HARIA.map((c) => correrHaria(c.id, ctxTope())), ...CASOS_GUION_VUELVE.map((c) => correrGuionVuelve(c.id, ctx)), ...CASOS_DEPTO.map((c) => correrDepto(c))];
  // El chequeo de coherencia (tanda 2): cada respuesta contra los datos de su escenario, y las respuestas de un mismo escenario entre sí.
  const afirmaciones: Array<{ caso: string; donde: string; afirma: ReturnType<typeof revisar>["afirma"] }> = [];
  for (const r of rs) for (const k of r.corridas) {
    if (!k.esc) continue;
    const { fallas, afirma } = revisar(k.esc);
    k.fallas.push(...fallas);
    afirmaciones.push({ caso: r.caso.id, donde: k.donde, afirma });
  }
  for (const x of cruzar(afirmaciones)) rs.find((r) => r.caso.id === x.caso)!.corridas[0]?.fallas.push(x.falla);
  // EL BARRIDO DE SUGERENCIAS NO PUEDE PASAR VACÍO (12-dic-2026, punto 2): si las comunas dejan de ofrecer sugerencias, el chequeo de que
  // funcionan quedaría verde sin haber tocado ninguna. Piso: la mitad de las comunas con alguna, y alguna «Compárala con».
  const sg = rs.filter((r) => /^SG-/.test(r.caso.id));
  const sugs = sg.flatMap((r) => r.corridas.flatMap((k) => k.salida.sugerencias as string[]));
  const conSug = sg.filter((r) => r.corridas.some((k) => (k.salida.sugerencias as string[]).length)).length;
  if (sg.length && (conSug * 2 < sg.length || !sugs.some((t) => /^Compárala con /.test(t)))) sg[0].corridas[0]?.fallas.push({ cat: "falta_lo_esperado", detalle: `el barrido de sugerencias tocó pocas: ${conSug} de ${sg.length} comunas con alguna${sugs.some((t) => /^Compárala con /.test(t)) ? "" : ", y ninguna «Compárala con»"}` });
  // NINGÚN CÓDIGO F SE CORTA EN SU GUION (12-dic-2026, pedido de Fabrizio: «El F-10711 ya no está en el mapa» se partía al final de la
  // línea): toda respuesta de Franco, pasada por lo que la dibuja en su burbuja (codigo.ts › textoBurbujaFranco, la que usan el chat del
  // mapa, la asesoría y la barra del depto), no deja un «F-12345» con el guion de siempre. Piso: alguna respuesta nombra un código.
  const CODIGO_CORTABLE = /\b[Ff]-\d{5,6}(?!\d)/;
  let conCodigo = 0;
  for (const r of rs) for (const k of r.corridas) for (const b of (k.salida.burbujas ?? []) as string[]) {
    if (!CODIGO_CORTABLE.test(b)) continue;
    conCodigo++;
    const dibujado = textoBurbujaFranco(b);
    if (CODIGO_CORTABLE.test(dibujado)) k.fallas.push({ cat: "sobra", detalle: `la burbuja dibuja «${dibujado.match(CODIGO_CORTABLE)![0]}» con un guion que se corta al final de la línea` });
  }
  if (conCodigo === 0) rs[0].corridas[0]?.fallas.push({ cat: "falta_lo_esperado", detalle: "ninguna respuesta del banco nombra un código F: el chequeo del guion no midió nada" });
  for (const r of rs) { r.fallas = unicas(r.corridas.flatMap((x) => x.fallas)); r.pasa = r.corridas.length > 0 && !r.fallas.length; }
  const ids = rs.map((r) => r.caso.id);
  const dup = ids.filter((x, i) => ids.indexOf(x) !== i);
  if (dup.length) throw new Error(`ids repetidos: ${dup.join(", ")}`);
  const rojos: Record<string, string[]> = Object.fromEntries(rs.filter((r) => !r.pasa).map((r) => [r.caso.id, Array.from(new Set(r.fallas.map((f) => f.cat))).sort()]));
  const rojasAnotadas = existsSync(ROJAS) ? (JSON.parse(readFileSync(ROJAS, "utf8")) as { rojos: Record<string, string[]> }).rojos : {};
  return { rs, rojos, rojasAnotadas };
}
/** Lo que cambió contra rojas.json: fallas nuevas y fallas que ya no salen (las dos ponen rojo: el banco no afloja). */
export function contraRojas(rojos: Record<string, string[]>, ant: Record<string, string[]>): { nuevos: string[]; arreglados: string[] } {
  const nuevos = Object.entries(rojos).flatMap(([id, cs]) => cs.filter((c) => !(ant[id] ?? []).includes(c)).map((c) => `${id} (${c})`));
  const arreglados = Object.entries(ant).flatMap(([id, cs]) => cs.filter((c) => !(rojos[id] ?? []).includes(c)).map((c) => `${id} (${c})`));
  return { nuevos, arreglados };
}
export { esGrave, nota };

function main() {
  if (process.argv.includes("--listado")) { console.log(listado()); return; }
  const { rs, rojos, rojasAnotadas } = correrBanco();
  let sha = "sin-git";
  try { sha = execSync("git rev-parse --short HEAD", { cwd: DIR }).toString().trim() + (execSync("git status --porcelain -- src", { cwd: DIR }).toString().trim() ? " (con cambios en src)" : ""); } catch { /* sin git */ }
  mkdirSync(SALIDA, { recursive: true });
  if (!existsSync(join(SALIDA, ".gitignore"))) writeFileSync(join(SALIDA, ".gitignore"), "*\n");
  writeFileSync(join(SALIDA, "banco.md"), pagina(rs, sha));
  writeFileSync(join(SALIDA, "banco.json"), JSON.stringify(rs.map((r) => ({ id: r.caso.id, situacion: r.situacion, pasa: r.pasa, fallas: r.fallas, gravesSinLector: r.gravesSinLector.length, corridas: r.corridas.length })), null, 1));
  // Los rojos de hoy van con los TIPOS de falla de cada caso (correrBanco): un caso ya rojo que suma otro tipo de falla también es un
  // rojo nuevo (con la lista por caso, romper «Quiero comparar» quedaba tapado porque ese caso ya estaba rojo por los botones del guion).
  for (const sit of Array.from(new Set(rs.map((r) => r.situacion)))) {
    const xs = rs.filter((r) => r.situacion === sit);
    const p = xs.filter((r) => r.pasa).length;
    console.log(`${sit}: ${p}/${xs.length} pasan · nota ${nota(p, xs.length)} · ${xs.filter((r) => r.fallas.some(esGrave)).length} con falla grave`);
  }
  console.log(`Página: ${join(SALIDA, "banco.md")}`);
  if (process.argv.includes("--anotar")) { writeFileSync(ROJAS, JSON.stringify({ commit: sha, rojos }, null, 1) + "\n"); console.log(`rojas.json: ${Object.keys(rojos).length} casos`); }
  if (process.argv.includes("--gate")) {
    const { nuevos, arreglados } = contraRojas(rojos, rojasAnotadas);
    if (nuevos.length) console.log(`⛔ fallas nuevas (no están en rojas.json): ${nuevos.join(", ")}`);
    if (arreglados.length) console.log(`⛔ fallas que ya no están y siguen en rojas.json (sácalas de la lista): ${arreglados.join(", ")}`);
    if (nuevos.length || arreglados.length) process.exit(1);
    console.log(`Banco: igual que rojas.json (${Object.keys(rojos).length} casos rojos conocidos).`);
  }
}
if (require.main === module) main();
