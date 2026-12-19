// ─────────────────────────────────────────────────────────────────────────────
// MI PERFIL DE INVERSIÓN, ARMADO (paso 6 del recorrido, láminas 22 a 22e, parte C, 18-dic-2026). Puro: una fila de inv_perfiles, la
// preaprobación vigente, el mercado y el universo en memoria dan la página entera. El servidor (mi-perfil-servidor.ts) lee eso y después
// completa el lugar, los baños y el código F- de los 3; /dev/mi-perfil y el tier MI-PERFIL llaman a esta MISMA función con filas de
// muestra, así que lo que se revisa es lo que corre.
//   · El tope: la misma cuenta que el mapa y Franco (`perfilTopeSembrado` + `calcularTope`); con una aprobada vigente, `topeConAprobada`.
//   · El estado, «N de 6», el camino al crédito, la razón de «no cambia» y «Qué te falta»: mi-perfil-estado.ts.
// Lo fija el tier MI-PERFIL.
// ─────────────────────────────────────────────────────────────────────────────
import { comunasDeFila, sinDondeDeFila, loQueHariaFranco, textoLoQueHaria, type TextoHaria } from "./lo-que-haria";
import {
  afinarDe, comunasDelMapa, cuentasDelTope, dentroDelTope, desdeQueConviene, tipoPerfilVisible, topeDeConversacion, tresConPorQue, urlLosQueAlcanzan,
  type Afinar, type CuentasTope, type Mercado,
} from "./mi-perfil-cuentas";
import {
  caminosParaLlegar, estadoDePagina, faltanDelPerfil, pasosDelCamino, razonNoCambia,
  type DatoPerfil, type EstadoPagina, type PasosCamino, type RazonIgual,
} from "./mi-perfil-estado";
import { cercaDelMetro } from "./lugar";
import type { Candidato } from "./aporte";
import type { PorQue } from "./tres";
import type { Experiencia, TipoPerfil } from "./capacidad";
import { perfilParaAprobada, perfilTopeSembrado } from "@/lib/franco-conversa/base/perfil-guardado";
import { calcularTope, plazoMascara, type PerfilTope } from "@/lib/franco-conversa/base/tope";
import { preaprobadoSegunDocumentos, topeConAprobada, type AprobadaVigente } from "@/lib/invierte-v2/puente-perfil";
import type { TipoRenta } from "@/lib/tope/regla";

/** Cuánto más de pie se calcula en la frase del tope («¿Y si juntas más pie?», parte D). mi-perfil-temas.ts la reexporta. */
export const MAS_PIE_UF = 100;

export interface DeptoCalza { id: string; comuna: string; lugar: string | null; dormitorios: number; banos: number | null; m2: number | null; precioUF: number; flujo: number | null; codigo: number | null; porQue: PorQue }

/** Los seis datos de «Tu perfil», como los guarda la fila. */
export interface DatosPerfil {
  experiencia: Experiencia | null;
  donde: "comuna" | "metro" | "convenga" | null;
  comunas: string[];
  rentaCLP: number | null;
  tipoRenta: TipoRenta | null;
  pieUF: number | null;
  aporte: number | null;
  /** Lo que dice la fila de la preaprobación, con los documentos mandando (aprobada → «tengo»; en revisión → «tramite»). */
  preaprobado: "tengo" | "tramite" | "no";
  /** Dijo «Sí» y no hay una aprobada vigente en los documentos. */
  dijoQueTiene: boolean;
}

import type { EstadoAviso } from "./avisar-alcance";

export interface MiPerfil {
  estado: EstadoPagina;
  /** Las cuentas del tope («Ver cómo se calcula»); null sin tope. */
  tope: CuentasTope | null;
  /** El tope sale de una preaprobación aprobada y vigente. */
  aprobada: boolean;
  /** «Te alcanzan y convienen M»: el MISMO conjunto que abre `urlAlcanzan` (ajuste 2 de la C, 18-dic-2026; texto de la lámina 23). */
  dentro: number | null;
  /** «Revisé N deptos» (lámina 23): los que revisó la noche (deptos/servidor.ts › resumenDeLaNoche); null si no se pudo leer. */
  revisados: number | null;
  /** «Lo que haría Franco» (lámina 23, parte A): la recomendación con sus razones; null si no hay nada sólido o no hay tope. */
  haria: TextoHaria | null;
  /** Dónde cuenta `dentro` y dónde abre el botón: sus comunas del mapa, o null = todo Santiago (sin comunas, o sin ninguno que convenga
   *  en ellas: entonces el botón abre todo el mapa, no un mapa vacío). */
  dentroEn: string[] | null;
  urlAlcanzan: string | null;
  datos: DatosPerfil;
  faltan: DatoPerfil[];
  /** Para afinar (deudas, complementar renta, edad) y, cuando el efecto es «no cambia», su razón (null = no se dice «no cambia»). */
  afinar: Afinar;
  razones: { deudas: RazonIgual | null; renta2: RazonIgual | null; edad: RazonIgual | null };
  pasos: PasosCamino;
  tres: DeptoCalza[];
  /** El tope con MAS_PIE_UF más de pie (la frase del tope, parte D): la MISMA `topeDe` del tope de hoy. null sin tope. */
  masPie: { masUF: number; topeUF: number } | null;
  tasaPct: number;
  /** El tipo de perfil (sale de la página por la lámina 22, pero la conversación lo sigue usando). */
  tipoPerfil: TipoPerfil | null;
  /** «Avísame cuando me alcance» (parte E, 19-dic-2026): lo completa el servidor desde perfil_busqueda; sin él, «no». */
  aviso?: EstadoAviso;
  /** Bajo «Te aviso cuando entre uno»: «Tu correo semanal usa desde ahora este perfil.» (19-dic-2026), solo a quien recibe el semanal. */
  avisoSemanal?: boolean;
}

/** Por qué no hay cifra de tope: sin pie, por las deudas o por lo que recibe. */
export const motivoSinTope = (m: MiPerfil): "pie" | "deudas" | "renta" => (m.datos.pieUF === 0 ? "pie" : (m.afinar.deudas.valor ?? 0) > 0 ? "deudas" : "renta");

const TIPOS: readonly TipoRenta[] = ["contrato", "boletas", "ambas"];
const EXPERIENCIAS: readonly Experiencia[] = ["primera", "uno", "varios"];

/** LA CUENTA DEL TOPE DE HOY, una sola para Mi perfil y para el saludo del chat (decisión de Fabrizio al aprobar el paso 5, 15-dic-2026:
 *  «La última vez vimos que puedes comprar hasta UF X» usa el tope calculado en el momento, el mismo de la página). Lo mismo que la
 *  conversación sabría de esta fila (la misma cifra que el mapa y Franco); con una preaprobación aprobada y vigente, la MISMA cuenta que la
 *  base de Invierte (parte 4b de Franco en el depto, 07-dic-2026). El efecto de cada dato de «Para afinar» y los caminos de «Qué te
 *  falta» salen de esta MISMA `topeDe`. */
export function cuentaDelTope(fila: Record<string, unknown>, m: Mercado, aprob: AprobadaVigente | null) {
  const pt = perfilTopeSembrado(fila);
  const topeDe = (p: PerfilTope): number | null => (aprob ? topeConAprobada(perfilParaAprobada(p), aprob, m) : topeDeConversacion(p, m));
  const topeUF = pt.pieUF == null || pt.pieUF === 0 ? null : topeDe(pt);
  return { pt, topeDe, topeUF };
}

export function armarMiPerfil(fila: Record<string, unknown>, o: { m: Mercado; aprob: AprobadaVigente | null; enRevision: boolean; universo: readonly Candidato[]; revisados?: number | null; rindeMaxTres?: number }): MiPerfil {
  const { m, aprob } = o;
  const { pt, topeDe, topeUF } = cuentaDelTope(fila, m, aprob);
  const sup = (fila.tope_supuestos ?? {}) as { compra?: unknown };
  const dicho = (["tengo", "tramite", "no"].includes(fila.preaprobado as string) ? fila.preaprobado : "no") as DatosPerfil["preaprobado"];
  const donde = fila.donde === "comuna" || fila.donde === "metro" || fila.donde === "convenga" ? fila.donde : null;
  const comunasFila = Array.isArray(fila.comunas) ? (fila.comunas as unknown[]).filter((c): c is string => typeof c === "string") : [];
  const datos: DatosPerfil = {
    experiencia: EXPERIENCIAS.includes(fila.experiencia as Experiencia) ? (fila.experiencia as Experiencia) : null,
    donde, comunas: comunasFila,
    rentaCLP: pt.rentaCLP ?? null,
    tipoRenta: TIPOS.includes(fila.tipo_renta as TipoRenta) ? (fila.tipo_renta as TipoRenta) : null,
    pieUF: pt.pieUF ?? null,
    aporte: fila.aporte_mensual_clp == null ? null : Number(fila.aporte_mensual_clp),
    preaprobado: preaprobadoSegunDocumentos({ aprobada: !!aprob, enRevision: o.enRevision }, dicho) as DatosPerfil["preaprobado"],
    dijoQueTiene: dicho === "tengo" && !aprob,
  };
  const faltan = faltanDelPerfil(fila, { aprobada: !!aprob });
  const tope = topeUF != null && topeUF > 0 ? cuentasDelTope(pt, topeUF, m) : null;
  const plazo = tope?.plazo ?? plazoMascara(pt.edad, pt.plazoAnios);
  // Las comunas en que busca: las de su perfil (comuna, «donde convenga» con comunas de antes, o «cerca» de la asesoría vieja).
  const comunas = comunasDeFila(fila);
  // El estado mira todo el mapa (¿le alcanza algo que conviene?); la tarjeta y el botón, el mismo conjunto: sus comunas del mapa si en
  // ellas hay alguno, y si no, todo Santiago.
  const dentroTodo = tope ? dentroDelTope(o.universo, tope.topeUF, plazo) : null;
  const delMapa = comunasDelMapa(comunas);
  const enSus = tope && delMapa.length ? dentroDelTope(o.universo.filter((c) => delMapa.includes(c.comuna)), tope.topeUF, plazo) : 0;
  const dentroEn = enSus > 0 ? delMapa : null;
  const dentro = dentroEn ? enSus : dentroTodo;
  const desde = desdeQueConviene(o.universo, plazo, comunas);
  const faltaParaTope = pt.pieUF == null || (pt.rentaCLP == null && !aprob);
  const base = estadoDePagina({ faltan, faltaParaTope, topeUF, dentro: dentroTodo, desde, caminos: [] });
  const estado: EstadoPagina = base.k === "no_alcanza" && desde
    ? { ...base, caminos: caminosParaLlegar({ pt, desdeUF: desde.precioUF, topeDe, aprobada: !!aprob, compraSolo: sup.compra === "solo" }) }
    : base;
  const afinar = afinarDe(fila, pt, topeDe);
  const hoy = aprob ? null : calcularTope(pt, m);
  const razon = (dato: "deudas" | "renta2" | "edad", e: Afinar["deudas"]["efecto"]) => (e?.k === "igual" && hoy ? razonNoCambia(dato, { limita: hoy.limita, edad: afinar.edad.valor }) : null);
  const tres = estado.k === "con_tope" && tope
    ? tresConPorQue(o.universo, { plazo, aporte: datos.aporte, topeUF: tope.topeUF, comunas, enLugar: fila.donde === "metro" ? cercaDelMetro : undefined, uf: m.uf, rindeMaxTres: o.rindeMaxTres })
    : [];
  // LO QUE HARÍA FRANCO (lámina 23): la misma función y los mismos datos que el chat (lo-que-haria.ts), sobre el conjunto del botón.
  const h = estado.k === "con_tope" && tope ? loQueHariaFranco({ universo: o.universo, topeUF: tope.topeUF, plazo, comunas, aporte: datos.aporte, uf: m.uf, sinDonde: sinDondeDeFila(fila) }) : null;
  return {
    estado, tope, aprobada: !!aprob, dentro, dentroEn, revisados: o.revisados ?? null, haria: h ? textoLoQueHaria(h) : null,
    urlAlcanzan: tope ? urlLosQueAlcanzan(tope.topeUF, plazo, dentroEn ?? []) : null,
    datos, faltan, afinar,
    razones: { deudas: razon("deudas", afinar.deudas.efecto), renta2: razon("renta2", afinar.renta2.efecto), edad: razon("edad", afinar.edad.efecto) },
    pasos: pasosDelCamino({ topeUF: tope?.topeUF ?? null, afinado: hoy?.tipo === "afinado", aprobada: !!aprob, dijoQueTiene: datos.dijoQueTiene }),
    tres: tres.map(({ c, porQue }) => ({ id: c.id, comuna: c.comuna, lugar: null, dormitorios: c.dormitorios, banos: null, m2: c.m2, precioUF: c.precioUF, flujo: c.flujo[plazo], codigo: null, porQue })),
    masPie: tope && pt.pieUF != null ? (() => { const t2 = topeDe({ ...pt, pieUF: pt.pieUF + MAS_PIE_UF }); return t2 != null && t2 > 0 ? { masUF: MAS_PIE_UF, topeUF: t2 } : null; })() : null,
    tasaPct: m.tasaPct,
    tipoPerfil: tipoPerfilVisible(fila),
  };
}
