// ─────────────────────────────────────────────────────────────────────────────
// EL INFORME CON LA REGLA DE COMPRAR (tanda 7, 15-dic-2026; docs/motor/regla-comprar-diseno.md §E, lugar 12; láminas 20 y 20a).
// Puro y sin servidor: lo que se guarda en `results.regla` al crear el informe (informe-servidor.ts) y cómo se dice en la portada.
//   · La primera capa es el nivel de la regla: Comprar (azul), Ajustar (ciruela) o No conviene. Un Ajustar con rebaja de más de 15 %
//     se muestra como No conviene, igual que en todas las pantallas: no existe «Ajustar · ni con una rebaja de 15 %».
//   · El Ajustar que con el margen conviene por poco (sin margen sería Comprar) dice el texto aprobado: «Conviene por poco: si el
//     arriendo sale algo más bajo, deja de convenir. Con holgura, conviene desde UF X.»
//   · La segunda capa, «Con tu crédito», lleva la TIR de tu plata y el Franco Score: el puntaje nunca es el veredicto.
//   · Ningún monto va en rojo. Los montos del mes, a miles.
//   · Si la persona cambió el precio o el arriendo, la línea lo dice con «conviene», nunca con el nombre del nivel como verbo.
// Lo fija el tier REGLA-COMPRAR §19.
// ─────────────────────────────────────────────────────────────────────────────
import type { Veredicto } from "@/lib/types";
import { MARGEN_COPY, milesMes, precioObjetivoUF, VEREDICTO_DE_NIVEL } from "./tarjeta";

export type NivelRegla = "Comprar" | "Ajustar" | "No conviene";

/** Lo que se guarda en `results.regla` al crear un informe desde un aviso con la regla encendida para la persona. */
export interface ReglaInforme {
  /** La versión del cálculo (regla-activo.ts › VERSION_ACTIVO). */
  version: string;
  /** El nivel que decide: con el margen en el arriendo y la rebaja mínima aplicada. */
  nivel: NivelRegla;
  /** El nivel con el arriendo estimado, sin margen: para el «conviene por poco». */
  nivelSinMargen: NivelRegla | null;
  rebajaPct: number | null;
  rebajaSobre15: boolean | null;
  /** El precio con que se calculó (el del informe) y el precio objetivo de un Ajustar (solo con rebaja de 15 % o menos). */
  precioUF: number;
  objetivoUF: number | null;
  /** Lo esperable en la comuna: el g pesimista de la regla (1 % más el freno de la comuna), en %. */
  gEsperable: number;
  gNormal: number;
  gEmpate: number | null;
  /** La TIR del depto (sin crédito) si sube lo esperable, al precio del informe y al precio objetivo. */
  tirDepto: number | null;
  tirObjetivo: number | null;
  valorMedioUF: number | null;
  testigo: string | null;
  /** La TIR de tu plata si sube lo esperable, con el pie y el plazo del informe. */
  tirPlata: number | null;
  /** La tabla «Si el depto sube de valor» (lámina 19b): g 1, 3 y 5 % más lo esperable si no es ninguno de los tres. Un informe creado
   *  antes de la segunda parte de la tanda 7 no la trae, y se abre como se creó. */
  tabla?: FilaGanancia[];
  piePct: number;
  plazo: number;
  /** Qué cambió la persona contra la noche (precio, arriendo o los dos); null si nada. */
  cambio: "precio" | "arriendo" | "ambos" | null;
  /** «noche»: el nivel guardado por el cron; «vivo»: calculado al crear, con los insumos de la noche. */
  fuente: "noche" | "vivo";
  insumos: { tasa: number; uf: number; at: string };
}

/** Una fila de la tabla «Si el depto sube de valor»: cuánto sube al año (en %), la TIR del depto (sin crédito) y la de tu plata. */
export interface FilaGanancia { g: number; depto: number | null; plata: number | null; esperable: boolean }
/** Las filas fijas de la tabla (lámina 19b). */
export const G_TABLA = [1, 3, 5] as const;

const esNivel = (x: unknown): x is NivelRegla => x === "Comprar" || x === "Ajustar" || x === "No conviene";
const num = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) ? x : null);

/** `results.regla` leído con cuidado: null si falta o no tiene la forma (un informe de antes de la tanda 7 no lo tiene). */
export function reglaDeResults(results: unknown): ReglaInforme | null {
  const r = results && typeof results === "object" ? (results as { regla?: unknown }).regla : null;
  if (!r || typeof r !== "object") return null;
  const x = r as Partial<ReglaInforme>;
  if (!esNivel(x.nivel) || num(x.precioUF) == null || num(x.gEsperable) == null) return null;
  return x as ReglaInforme;
}

/** El nivel que se MUESTRA: un Ajustar sin precio objetivo (rebaja de más de 15 %) es No conviene, como en todas las pantallas. */
export function nivelVisible(r: Pick<ReglaInforme, "nivel" | "objetivoUF" | "rebajaSobre15">): NivelRegla {
  if (r.nivel === "Ajustar" && (r.rebajaSobre15 === true || r.objetivoUF == null)) return "No conviene";
  return r.nivel;
}

/** ¿Conviene por poco? Un Ajustar que se muestra (con precio objetivo) y que sin el margen sería Comprar. */
export const porPoco = (r: ReglaInforme): boolean => nivelVisible(r) === "Ajustar" && r.nivelSinMargen === "Comprar";

/** El veredicto que persiste el sitio, del nivel que se muestra: lo usan el color del informe, Franco y el cobro. */
export const veredictoDeRegla = (r: ReglaInforme): Veredicto => VEREDICTO_DE_NIVEL[nivelVisible(r)];

/** El precio objetivo de un Ajustar, como lo calcula la tarjeta del mapa (tarjeta.ts › precioObjetivoUF). */
export const objetivoDe = (precioUF: number, rebajaPct: number | null): number | null => precioObjetivoUF(precioUF, rebajaPct);

// ── LOS TEXTOS ──────────────────────────────────────────────────────────────
const miles = (n: number) => Math.round(n).toLocaleString("es-CL");
/** «6,1 %». */
export const pct1 = (n: number) => `${(Math.round(n * 10) / 10).toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;
/** «1 %» o «0,6 %»: lo esperable, sin decimales de más. */
export const pctG = (n: number) => `${(Math.round(n * 10) / 10).toLocaleString("es-CL", { maximumFractionDigits: 1 })} %`;
/** El «%» pegado a su número con un espacio que no parte la línea (para dibujar; los textos guardan el espacio común). */
export const conPctPegado = (s: string): string => s.replace(/(\d) %/g, "$1\u00a0%");
/** Entre el precio y el valor del medio, hasta este % se dice «en línea». */
export const TOLERANCIA_EN_LINEA_PCT = 2;

export const INFORME_REGLA_COPY = {
  modalidad: "Renta larga",
  chip: { Comprar: "✓ COMPRAR", Ajustar: "− AJUSTAR", "No conviene": "✕ NO CONVIENE" } as Record<NivelRegla, string>,
  titular: {
    Comprar: "Conviene: deja ganancia aunque el depto suba poco de valor.",
    Ajustar: (uf: number) => `Conviene si lo consigues en UF ${miles(uf)}.`,
    porPoco: (uf: number) => `Conviene por poco: si el arriendo sale algo más bajo, deja de convenir. ${MARGEN_COPY.conHolgura(miles(uf))}`,
    noConviene: "No conviene: para dejar ganancia tendría que subir más de lo esperable.",
  },
  subtitulo: { Comprar: "Compra. Esto es lo que pesa:", Ajustar: "Negocia. Esto es lo que pesa:", "No conviene": "No conviene. Esto es lo que pesa:" } as Record<NivelRegla, string>,
  cifraPones: (mes: string) => `$${mes} que pones al mes`,
  cifraSobran: (mes: string) => `$${mes} que te sobran al mes`,
  cifraNoPones: "No pones plata al mes",
  cifraRebaja: (p: number) => `${p} % menos que el precio publicado`,
  /** LA CIFRA DE UN NO CONVIENE ES LA RAZÓN, no lo del mes (revisión de la tanda 7, 15-dic-2026): cuánto tendría que subir al año, con la
   *  línea chica de lo esperable en su comuna. Sobre 15 %, la cifra es que ni con esa rebaja llega. Lo del mes queda como tercera fila. */
  cifraSubir: (g: string) => `Tendría que subir ${g} al año`,
  cifraNi15: "Ni con 15 % menos llega a convenir",
  cifraNiSubiendo: "Ni subiendo mucho de valor llega a convenir",
  notaEsperable: (comuna: string, g: string) => `lo esperable en ${comuna} es ${g}`,
  notaSubirYEsperable: (sube: string, comuna: string, g: string) => `Tendría que subir ${sube} al año; lo esperable en ${comuna} es ${g}`,
  fila: {
    dejaGanancia: (g: string) => `Deja ganancia aun si el depto sube solo ${g} al año.`,
    cortaAjustar: "Al precio publicado, la ganancia queda corta si el depto sube poco.",
    cortaNo: (g: string) => `Al precio publicado, la ganancia queda corta si el depto sube ${g} al año.`,
    /** La primera fila de un No conviene: la ganancia del depto si sube lo esperable (la cifra de arriba ya dice cuánto tendría que subir). */
    ganaEsperable: "Si sube lo esperable, el depto gana al año (sin crédito)",
    porPocoPublicado: `Al precio publicado ${MARGEN_COPY.porPoco}`,
    pasaAComprar: (uf: number) => `A UF ${miles(uf)} pasa a Comprar.`,
    conHolgura: (uf: number) => `A UF ${miles(uf)} conviene con holgura.`,
    ni15: "Ni con 15 % menos llega a convenir.",
    tendriaQueSubir: (g: string) => `Para convenir tendría que subir ${g} al año.`,
    niSubiendo: "Ni subiendo mucho de valor llega a convenir.",
    enLinea: "El precio está en línea con sus vecinos y con su arriendo.",
    sobre: "El precio está sobre lo que dicen sus vecinos y su arriendo.",
    bajo: "El precio está bajo lo que dicen sus vecinos y su arriendo.",
    noCubre: "El arriendo no cubre la cuota: pones plata cada mes.",
    cubre: "El arriendo cubre la cuota.",
  },
  capa: {
    titulo: (pie: number, plazo: number) => `Con tu crédito: pie ${pie} % a ${plazo} años`,
    tir: "Ganancia de tu plata (TIR)",
    /** La línea chica de la caja: con qué supuesto está calculada (el mismo número que la fila de lo esperable de la tabla). */
    tirNota: "si sube lo esperable",
    score: "Franco Score",
    scoreValor: (s: number) => `${s} de 100`,
  },
  /** La línea cuando la persona cambió un dato (con «conviene», nunca el nombre del nivel como verbo). */
  cambio: {
    quien: { precio: (uf: number) => `Con UF ${miles(uf)}`, arriendo: "Con el arriendo que pusiste", ambos: "Con el precio y el arriendo que pusiste" },
    Comprar: (q: string) => `${q}, conviene.`,
    Ajustar: (q: string, uf: number) => `${q}, conviene desde UF ${miles(uf)}.`,
    porPoco: (q: string) => `${q}, conviene por poco.`,
    noConviene: (q: string) => `${q}, no conviene.`,
  },
} as const;

// ── EL INTERIOR DEL INFORME CON LA REGLA (tanda 7, segunda parte, 15-dic-2026) ────────────────────────────────────────────────────────────
// Con la regla, nada dentro del informe contradice a la portada: la TIR suelta a 10 años y su «bajo 6 %» dejan paso a la tabla de la lámina
// 19b; «A qué precio cerrar» dice el precio de la regla; la plusvalía dice con qué decide Franco; y lo que se calcula con 3 % al año queda
// rotulado como escenario. Lo fija el tier REGLA-COMPRAR §20.
export const INTERIOR_REGLA_COPY = {
  tabla: {
    titulo: "Si el depto sube de valor",
    cols: ["Del depto", "De tu plata"] as const,
    sube: (g: string) => `Sube ${g} al año`,
    esperable: (comuna: string) => `lo esperable en ${comuna}`,
    nota: (pie: number, plazo: number) => `Del depto: sin crédito. De tu plata: con pie ${pie} % a ${plazo} años.`,
  },
  precio: {
    valorComprar: "Conviene al precio publicado",
    valorAjustar: (uf: number) => `Conviene desde UF ${miles(uf)}`,
    valorNo: "Sin precio objetivo",
    comprar: (uf: number, g: string) => [`Conviene a UF ${miles(uf)}, el precio publicado: deja ganancia aunque el depto suba solo ${g} al año.`, "No necesita rebaja para convenir."],
    ajustar: (obj: number, pct: number, precio: number, comuna: string, g: string, tir: string | null) => [
      `Conviene desde UF ${miles(obj)}, ${pct} % menos que el precio publicado (UF ${miles(precio)}).`,
      ...(tir ? [`A ese precio, si sube lo esperable en ${comuna} (${g} al año), el depto gana ${tir} al año sin crédito.`] : []),
    ],
    porPoco: (obj: number, pct: number, precio: number) => [
      `Al precio publicado (UF ${miles(precio)}) conviene por poco: si el arriendo sale algo más bajo, deja de convenir.`,
      `Con holgura, conviene desde UF ${miles(obj)}, ${pct} % menos.`,
    ],
    ni15: (sube: string | null, comuna: string, g: string) => [
      "Ni con 15 % menos llega a convenir: no hay un precio objetivo.",
      ...(sube ? [`Para convenir tendría que subir ${sube} al año; lo esperable en ${comuna} es ${g}.`] : []),
    ],
    noConviene: (sube: string | null, comuna: string, g: string) =>
      sube ? [`No hay un precio objetivo: para convenir tendría que subir ${sube} al año, y lo esperable en ${comuna} es ${g}.`]
        : ["No hay un precio objetivo: ni subiendo mucho de valor llega a convenir."],
  },
  plusvalia: {
    valor: (g: string) => `${g} al año`,
    apellido: "Lo esperable",
    ksub: (proy: number) => `escenario a 10 años ${proy} %`,
    /** VALORIZACIÓN HISTÓRICA (16-dic-2026, decisión de Fabrizio): el gráfico se queda, rotulado como lo que es, sin titular que diga
     *  cuánto se valorizó la comuna. */
    tituloSerie: (desde: string, hasta: string) => `Precios publicados de deptos nuevos, ${desde} a ${hasta}`,
    entra: (comuna: string, g: string, proy: number) =>
      `Para decidir si conviene, Franco usa lo esperable en ${comuna}: ${g} al año. El ${proy} % es solo el escenario de «Tu resultado a 10 años»: proyecta sobre lo que vale el depto en el mercado, no sobre lo que pagaste.`,
    /** Se queda la idea, sin la cifra histórica como afirmación suelta. «Más conservador» solo cuando lo es: lo esperable bajo la historia
     *  (en El Bosque la serie cae 0,7 % al año y lo esperable es 1 %). */
    significa: (lugar: string, desde: string, hasta: string, comuna: string, g: string, masConservador: boolean) =>
      `El gráfico es historia: los precios publicados de deptos nuevos en ${lugar} entre ${desde} y ${hasta}, no lo que va a pasar. Para decidir si conviene, Franco usa lo esperable en ${comuna}, ${g} al año${masConservador ? ", que es más conservador" : ""}.`,
  },
  /** El rótulo de lo que se calcula con 3 % al año: un escenario, no la decisión. */
  escenario: (proy: number) => `si sube ${proy} % al año`,
  /** El mismo rótulo como apellido de la cifra de «Tu resultado a 10 años». */
  escenarioValor: (proy: number) => `Si sube ${proy} % al año`,
  zona: (proy: number) => `el escenario a 10 años usa ${proy} %`,
} as const;

/** Lo que dibuja el interior del informe con la regla. */
export interface InteriorRegla {
  nivel: NivelRegla;
  /** null en un informe creado antes de la segunda parte de la tanda 7 (sin tabla guardada): la TIR del motor queda como estaba. */
  tabla: { titulo: string; cols: readonly [string, string]; filas: Array<{ sube: string; esperable: string | null; depto: string; plata: string }>; nota: string } | null;
  precio: { valor: string; texto: string[] };
  /** Datos planos (viaja del servidor al cliente): el título de la serie y el cierre los arma el capítulo con INTERIOR_REGLA_COPY. */
  /** `gNum`: lo esperable como número, para decir «más conservador» solo cuando queda bajo la historia (16-dic-2026). */
  plusvalia: { apellido: string; valor: string; ksub: string; entra: string; g: string; gNum?: number | null };
  escenario: string;
  escenarioValor: string;
  zona: string;
}

const PROY = 3;
const pctTabla = (t: number | null) => (t == null ? "—" : pct1(t).replace(/^-/, "−"));

/** EL INTERIOR DEL INFORME CON LA REGLA. */
export function interiorRegla(r: ReglaInforme, comuna: string): InteriorRegla {
  const C = INTERIOR_REGLA_COPY;
  const n = nivelVisible(r);
  const g = pctG(r.gEsperable);
  const sube = r.gEmpate != null ? pctG(r.gEmpate) : null;
  let precio: InteriorRegla["precio"];
  if (n === "Comprar") precio = { valor: C.precio.valorComprar, texto: C.precio.comprar(r.precioUF, g) };
  else if (n === "Ajustar") {
    const obj = r.objetivoUF!;
    const pct = Math.max(1, Math.round((1 - obj / r.precioUF) * 100));
    precio = { valor: C.precio.valorAjustar(obj), texto: porPoco(r) ? C.precio.porPoco(obj, pct, r.precioUF) : C.precio.ajustar(obj, pct, r.precioUF, comuna, g, tir(r.tirObjetivo)) };
  } else precio = { valor: C.precio.valorNo, texto: r.rebajaSobre15 === true ? C.precio.ni15(sube, comuna, g) : C.precio.noConviene(sube, comuna, g) };
  const tabla = Array.isArray(r.tabla) && r.tabla.length > 0
    ? {
        titulo: C.tabla.titulo,
        cols: C.tabla.cols,
        filas: r.tabla.map((f) => ({ sube: C.tabla.sube(pctG(f.g)), esperable: f.esperable ? C.tabla.esperable(comuna) : null, depto: pctTabla(f.depto), plata: pctTabla(f.plata) })),
        nota: C.tabla.nota(r.piePct, r.plazo),
      }
    : null;
  return {
    nivel: n,
    tabla,
    precio,
    plusvalia: {
      apellido: C.plusvalia.apellido, valor: C.plusvalia.valor(g), ksub: C.plusvalia.ksub(PROY), entra: C.plusvalia.entra(comuna, g, PROY), g, gNum: r.gEsperable,
    },
    escenario: C.escenario(PROY),
    escenarioValor: C.escenarioValor(PROY),
    zona: C.zona(PROY),
  };
}

/** Lo que dice el nivel, en la forma del aviso del cobro y de la línea del cambio: «conviene», «conviene desde UF X», «conviene por
 *  poco», «no conviene». */
export function frasePorNivel(r: ReglaInforme): string {
  const n = nivelVisible(r);
  if (n === "Comprar") return "conviene";
  if (n === "No conviene") return "no conviene";
  return porPoco(r) ? "conviene por poco" : `conviene desde UF ${miles(r.objetivoUF!)}`;
}

/** El aviso del cobro cuando lo de hoy no es lo que se mostró: «Cambió desde que lo viste: ahora conviene desde UF X.» */
export const avisoCambioRegla = (r: ReglaInforme): string => `Cambió desde que lo viste: ahora ${frasePorNivel(r)}.`;

/** Una fila de «lo que pesa»: flecha arriba (azul) o abajo (ciruela), el texto y la cifra a la derecha. */
export interface FilaPesa { dir: "arriba" | "abajo"; texto: string; cifra: string | null }

/** Lo que dibuja la portada del informe con la regla. */
export interface PortadaRegla {
  nivel: NivelRegla;
  clase: "c" | "a" | "b";
  linea: string;
  chip: string;
  titular: string;
  cifra: string;
  /** La línea chica bajo la cifra de un No conviene: «lo esperable en Ñuñoa es 1 %». */
  cifraNota: string | null;
  subtitulo: string;
  filas: FilaPesa[];
  capa: { titulo: string; tir: string | null; tirNota: string | null; score: string | null };
  cambio: string | null;
  /** El interior del informe con la regla (tanda 7, segunda parte). */
  interior: InteriorRegla;
}

/** La fila del arriendo: cubre o no la cuota, con lo que se pone o sobra al mes a miles. */
function filaArriendo(flujo: number | null): FilaPesa | null {
  if (flujo == null || !Number.isFinite(flujo)) return null;
  const r = Math.round(flujo / 1000) * 1000;
  if (r < 0) return { dir: "abajo", texto: INFORME_REGLA_COPY.fila.noCubre, cifra: `$${milesMes(r)}` };
  return { dir: "arriba", texto: INFORME_REGLA_COPY.fila.cubre, cifra: r === 0 ? "$0" : `+$${milesMes(r)}` };
}

/** La fila del precio contra el valor del medio (los vecinos y el arriendo). */
function filaPrecio(r: ReglaInforme): FilaPesa | null {
  if (r.valorMedioUF == null || !(r.precioUF > 0)) return null;
  const dif = (r.valorMedioUF / r.precioUF - 1) * 100;
  const cifra = `UF ${miles(r.valorMedioUF)}`;
  if (Math.abs(dif) <= TOLERANCIA_EN_LINEA_PCT) return { dir: "arriba", texto: INFORME_REGLA_COPY.fila.enLinea, cifra };
  return dif > 0 ? { dir: "arriba", texto: INFORME_REGLA_COPY.fila.bajo, cifra } : { dir: "abajo", texto: INFORME_REGLA_COPY.fila.sobre, cifra };
}

/** La cifra grande de un Comprar o un No conviene: lo que se pone o sobra al mes. */
function cifraMes(flujo: number | null): string {
  if (flujo == null || !Number.isFinite(flujo)) return "";
  const r = Math.round(flujo / 1000) * 1000;
  if (r < 0) return INFORME_REGLA_COPY.cifraPones(milesMes(r));
  return r === 0 ? INFORME_REGLA_COPY.cifraNoPones : INFORME_REGLA_COPY.cifraSobran(milesMes(r));
}

// El mismo glifo que la tabla «Si el depto sube de valor» (tanda 7, segunda parte): la caja y su fila dicen el mismo número, también negativo.
const tir = (t: number | null) => (t == null ? null : pct1(t).replace(/^-/, "−"));

/** El titular de la portada (el mismo para la imagen para compartir y la descripción de la vista previa). */
export function titularRegla(r: ReglaInforme): string {
  const C = INFORME_REGLA_COPY;
  const n = nivelVisible(r);
  if (n === "Comprar") return C.titular.Comprar;
  if (n === "Ajustar") return porPoco(r) ? C.titular.porPoco(r.objetivoUF!) : C.titular.Ajustar(r.objetivoUF!);
  return C.titular.noConviene;
}

/** LO QUE SE COMPARTE (tanda 7, segunda parte): la imagen de /api/og y la descripción de la vista previa dicen el nivel de la regla y su
 *  titular, sin el Franco Score. */
export const COMPARTIR_REGLA = {
  rotulo: "El veredicto de Franco",
  nivel: { Comprar: "COMPRAR", Ajustar: "AJUSTAR", "No conviene": "NO CONVIENE" } as Record<NivelRegla, string>,
  descripcion: (creador: string, r: ReglaInforme, comuna: string) => `${creador}${titularRegla(r)} Análisis de inversión inmobiliaria en ${comuna}.`,
} as const;

/** LA PORTADA DEL INFORME CON LA REGLA (láminas 20 y 20a). `flujo`: lo que se pone al mes con el crédito del informe (el del motor);
 *  `score`: el Franco Score del informe; `codigo`: «F-48210» o null. */
export function portadaRegla(r: ReglaInforme, p: { flujo: number | null; score: number | null; comuna: string; codigo: string | null }): PortadaRegla {
  const C = INFORME_REGLA_COPY;
  const n = nivelVisible(r);
  const g = pctG(r.gEsperable);
  const filas: Array<FilaPesa | null> = [];
  let titular: string, cifra: string, cifraNota: string | null = null;
  if (n === "Comprar") {
    titular = C.titular.Comprar;
    cifra = cifraMes(p.flujo);
    filas.push({ dir: "arriba", texto: C.fila.dejaGanancia(g), cifra: tir(r.tirDepto) }, filaPrecio(r));
  } else if (n === "Ajustar") {
    const obj = r.objetivoUF!;
    const poco = porPoco(r);
    titular = poco ? C.titular.porPoco(obj) : C.titular.Ajustar(obj);
    cifra = C.cifraRebaja(Math.max(1, Math.round((1 - obj / r.precioUF) * 100)));
    filas.push(
      poco ? { dir: "arriba", texto: C.fila.dejaGanancia(g), cifra: tir(r.tirDepto) } : { dir: "abajo", texto: C.fila.cortaAjustar, cifra: tir(r.tirDepto) },
      { dir: "arriba", texto: poco ? C.fila.conHolgura(obj) : C.fila.pasaAComprar(obj), cifra: tir(r.tirObjetivo) },
    );
  } else {
    titular = C.titular.noConviene;
    // La razón arriba: cuánto tendría que subir (o que ni con 15 % menos llega), con lo esperable en su comuna en la línea chica.
    const sube = r.gEmpate != null ? pctG(r.gEmpate) : null;
    if (r.rebajaSobre15 === true) {
      cifra = C.cifraNi15;
      cifraNota = sube ? C.notaSubirYEsperable(sube, p.comuna, g) : C.notaEsperable(p.comuna, g);
    } else {
      cifra = sube ? C.cifraSubir(sube) : C.cifraNiSubiendo;
      cifraNota = C.notaEsperable(p.comuna, g);
    }
    // Las filas no repiten la cifra: la ganancia del depto si sube lo esperable, el precio contra sus vecinos y, tercera, lo del mes.
    filas.push(r.nivelSinMargen === "Comprar"
      ? { dir: "abajo", texto: C.fila.porPocoPublicado, cifra: tir(r.tirDepto) }
      : { dir: "abajo", texto: C.fila.ganaEsperable, cifra: tir(r.tirDepto) });
    filas.push(filaPrecio(r));
  }
  filas.push(filaArriendo(p.flujo));
  return {
    nivel: n,
    clase: n === "Comprar" ? "c" : n === "Ajustar" ? "a" : "b",
    linea: [p.comuna, C.modalidad, p.codigo].filter(Boolean).join(" · "),
    chip: C.chip[n],
    titular,
    cifra,
    cifraNota,
    subtitulo: C.subtitulo[n],
    filas: filas.filter((f): f is FilaPesa => f != null),
    capa: { titulo: C.capa.titulo(r.piePct, r.plazo), tir: tir(r.tirPlata), tirNota: r.tirPlata != null ? C.capa.tirNota : null, // Con No conviene la caja del Franco Score no va (revisión de la tanda 7): queda solo la ganancia de tu plata.
      score: n === "No conviene" || p.score == null ? null : C.capa.scoreValor(Math.round(p.score)) },
    cambio: lineaCambio(r),
    interior: interiorRegla(r, p.comuna),
  };
}

/** La línea del cambio: solo si la persona cambió el precio o el arriendo. */
export function lineaCambio(r: ReglaInforme): string | null {
  if (!r.cambio) return null;
  const C = INFORME_REGLA_COPY.cambio;
  const q = r.cambio === "precio" ? C.quien.precio(r.precioUF) : C.quien[r.cambio];
  const n = nivelVisible(r);
  if (n === "Comprar") return C.Comprar(q);
  if (n === "No conviene") return C.noConviene(q);
  return porPoco(r) ? C.porPoco(q) : C.Ajustar(q, r.objetivoUF!);
}

// ── EL POP-UP «ANALIZAR» CON LA REGLA (tanda 7, decisión de Fabrizio: «Con pie 10 % cambia a…» desaparece) ─────────────────────────────
// El nivel no cambia con el pie ni el plazo (la regla mira el depto sin deuda), así que el chip va sin puntaje, con «conviene» en vez del
// nombre del nivel, y cambiar el pie o el plazo recalcula solo lo que se pone (o sobra) al mes, a miles.
export const POPUP_REGLA = {
  /** Lo que dice la tarjeta después del chip: «conviene», «conviene desde UF 3.680», «no conviene». */
  frase: (v: string | null | undefined, objetivoUF: number | null | undefined): string =>
    v === "COMPRAR" ? "conviene" : v === "AJUSTA SUPUESTOS" && objetivoUF != null && objetivoUF > 0 ? `conviene desde UF ${miles(objetivoUF)}` : "no conviene",
  /** LO DEL MES EN LA LÍNEA DEL CHIP (revisión de la tanda 7, 15-dic-2026): «Te sobran al mes +$12.000» o «Pones al mes $120.000», a miles
   *  y sin rojo, en vez de «flujo +$12.383 te queda». Es la única cifra que cambia con el pie y el plazo, y va en la misma línea del chip,
   *  que no se va al cambiarlos. */
  mes: (flujo: number): string => {
    const m = Math.round(Math.abs(flujo) / 1000) * 1000;
    return flujo < 0 && m > 0 ? `Pones al mes $${miles(m)}` : `Te sobran al mes +$${miles(m)}`;
  },
  /** Los dos derivados del pop-up con la regla: «Rinde al año (bruto)» en vez de «Retorno bruto», y el dividendo a miles. */
  derivado: (x: { label: string; valor: string }): { label: string; valor: string } => {
    if (x.label === "Retorno bruto") return { label: "Rinde al año (bruto)", valor: x.valor.replace(/ anual$/, "") };
    if (x.label === "Dividendo") {
      const n = Number(x.valor.replace(/[^\d]/g, ""));
      return n > 0 ? { label: x.label, valor: `$${miles(Math.round(n / 1000) * 1000)}/mes` } : x;
    }
    return x;
  },
} as const;
