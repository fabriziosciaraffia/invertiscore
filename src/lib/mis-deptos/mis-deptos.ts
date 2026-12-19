// ─────────────────────────────────────────────────────────────────────────────
// MIS DEPTOS, CON SU PROPIA PUERTA (15-dic-2026; láminas 21 y 21a del canvas «Franco en celular», que reemplazan a la 15 y a la C).
// Fuera de /invierte: la lista de los deptos de la persona, de dos tipos que se distinguen sin leer:
//   · CON INFORME: un informe de un aviso, sin pago pendiente. Etiqueta gris «Con informe», sin barra de pasos; lleva a su informe.
//   · CON ORDEN: un depto elegido con la orden firmada de Invierte con Franco. El chip de su estado (ciruela si le toca a la persona),
//     la barra de seis pasos y «Paso N de 6 · título»; lleva a la página del depto. Es la única fila que abre una pantalla de Invierte.
// Un solo botón negro abajo: «Comparar estos 2/3» con dos o tres marcados; si no, el paso del depto al que le toca a la persona; si no
// hay ninguno así, no hay botón. Las pestañas «Renta larga» y «Renta corta», solo con informes de las dos modalidades.
// QUIÉN ENTRA lo decide el servidor (mis-deptos-servidor.ts), sin mirar el interruptor de Invierte: al menos un informe de un aviso
// sin pago pendiente, o una orden firmada; y el interruptor propio, `config.mis_deptos_modo` (apagado, lista, todos; sin fila o con
// un valor que no se entiende, apagado). En «lista», solo los correos de `config.mis_deptos_lista`.
// Este archivo es puro: lo usan la página, la página de prueba, el tier MIS-DEPTOS y el banco.
// ─────────────────────────────────────────────────────────────────────────────
import { textoCodigo } from "@/lib/explorar/codigo";

/** La dirección de Mis deptos (una sola constante: la página, el menú y las pruebas la leen de aquí). */
export const URL_MIS_DEPTOS = "/mis-deptos";
/** El parámetro de la comparación: `/mis-deptos?comparar=<informe>,<informe>[,<informe>]`. */
export const PARAM_COMPARAR = "comparar";
/** «Agregar otro depto» (lámina 25a): vuelve a la lista con los de la comparación ya marcados: `/mis-deptos?marcar=<informe>,<informe>`. */
export const PARAM_MARCAR = "marcar";

// ── EL INTERRUPTOR ───────────────────────────────────────────────────────────
export const CLAVE_MODO_MIS_DEPTOS = "mis_deptos_modo";
export const CLAVE_LISTA_MIS_DEPTOS = "mis_deptos_lista";
export const MODOS_MIS_DEPTOS = ["apagado", "lista", "todos"] as const;
export type ModoMisDeptos = (typeof MODOS_MIS_DEPTOS)[number];

/** El modo guardado; sin fila, vacío o con un valor que no se entiende, apagado. */
export function leerModoMisDeptos(valor: unknown): ModoMisDeptos {
  const v = typeof valor === "string" ? valor.trim().toLowerCase() : "";
  return (MODOS_MIS_DEPTOS as readonly string[]).includes(v) ? (v as ModoMisDeptos) : "apagado";
}

/** La lista del modo «lista»: un arreglo JSON de correos, o correos separados por comas o líneas. Un `*` al final de la parte de
 *  antes de la arroba vale por cualquier final («qa-puertac-1016-*@refranco.ai»). Lo que no parece un correo se ignora. */
export function leerListaMisDeptos(valor: unknown): string[] {
  let xs: unknown[] = [];
  if (Array.isArray(valor)) xs = valor;
  else if (typeof valor === "string") {
    const t = valor.trim();
    try { const j = JSON.parse(t); xs = Array.isArray(j) ? j : [t]; } catch { xs = t.split(/[,\n;]+/); }
  }
  return Array.from(new Set(xs.map((x) => (typeof x === "string" ? x.trim().toLowerCase() : "")).filter((x) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x))));
}

/** ¿Este correo está en la lista? Exacto, o por el prefijo de una entrada con `*`. */
export function correoEnLista(email: string | null | undefined, lista: readonly string[]): boolean {
  const c = (email ?? "").trim().toLowerCase();
  if (!c.includes("@")) return false;
  return lista.some((e) => {
    if (!e.includes("*")) return e === c;
    const [loc, dom] = e.split("@");
    const [cl, cd] = c.split("@");
    return dom === cd && loc.endsWith("*") && !loc.slice(0, -1).includes("*") && cl.startsWith(loc.slice(0, -1));
  });
}

/** ¿Ve Mis deptos? Necesita algo que mostrar (un informe de un aviso sin pago pendiente, o una orden firmada) y el interruptor. No mira
 *  el interruptor de Invierte con Franco. */
export function puedeVerMisDeptos(p: { modo: ModoMisDeptos; email: string | null | undefined; lista: readonly string[]; tieneInforme: boolean; tieneOrden: boolean }): boolean {
  if (!p.tieneInforme && !p.tieneOrden) return false;
  if (p.modo === "todos") return true;
  if (p.modo === "lista") return correoEnLista(p.email, p.lista);
  return false;
}

// ── LAS FILAS ────────────────────────────────────────────────────────────────
export type ModalidadMis = "larga" | "corta";
export type VeredictoMis = "comprar" | "ajustar" | "no";
/** Lo que el lector trae de cada depto, con el mismo supuesto para todos (pie 20 %, 30 años y la tasa del motor) para lo del mes:
 *  lo usará la comparación de Mis deptos (lámina 15a), con el mismo bloque de comparación del mapa. */
export interface CifrasMis { precioUF: number | null; arriendo: number | null; rindePct: number | null; alMes: number | null }
export type EstadoPasoMis = "hecho" | "tuyo" | "franco" | "pendiente" | "omitido";

interface FilaBase {
  avisoId: string;
  modalidad: ModalidadMis;
  comuna: string | null;
  /** El metro, el barrio o la avenida del mapa (lugaresDeAvisos); null sin coordenadas. */
  lugar: string | null;
  codigo: number | null;
  dormitorios: number | null;
  banos: number | null;
  m2: number | null;
  veredicto: VeredictoMis | null;
  /** false: el aviso salió del mapa (la fila se arma desde el informe, sin foto, con «Ya no está publicado»). */
  publicado: boolean;
  informeId: string | null;
  cifras: CifrasMis;
}
export interface FilaInforme extends FilaBase { tipo: "informe"; creado: string }
/** El precio de la orden para la comparación (lámina 15a, «Precio para ofertar»): el monto de la oferta, o el rango que recomienda Franco
 *  mientras no hay monto. Nunca el precio sugerido del informe (con la regla nueva serían dos precios distintos para el mismo depto). */
export type OfertaMis = { tipo: "monto"; uf: number } | { tipo: "rango"; piso: number; alto: number };
export interface FilaOrden extends FilaBase {
  tipo: "orden";
  /** Lo que dice SU INFORME (la comparación saca todas las cifras del informe, con el supuesto común); null sin informe. */
  delInforme?: { cifras: CifrasMis; veredicto: VeredictoMis | null } | null;
  /** La oferta de la orden (null: todavía no hay monto ni rango). */
  oferta?: OfertaMis | null;
  estado: { chip: string; tono: "gris" | "ciruela"; titulo: string | null };
  camino: { actual: number; total: number; pasos: EstadoPasoMis[]; nombre: string | null };
}
export type FilaMisDeptos = FilaInforme | FilaOrden;

/** Del veredicto del motor (o del pin) al de la fila. */
export function veredictoMis(v: unknown): VeredictoMis | null {
  const s = typeof v === "string" ? v.trim().toUpperCase() : "";
  if (s === "COMPRAR") return "comprar";
  if (s === "AJUSTA SUPUESTOS" || s === "AJUSTAR") return "ajustar";
  if (s === "BUSCAR OTRA" || s === "NO CONVIENE") return "no";
  return null;
}

/** Junta las dos fuentes en una sola lista: un depto con orden e informe es UNA fila, la de la orden (con su informe para comparar);
 *  el mismo depto con dos informes, una fila con el más reciente. Primero las de orden, en el orden de la base (le toca a la persona,
 *  en curso, recién partiendo); después las de informe, de la más reciente a la más vieja. */
export function filasMisDeptos(informes: readonly FilaInforme[], ordenes: readonly FilaOrden[]): FilaMisDeptos[] {
  const masReciente = new Map<string, FilaInforme>();
  for (const f of informes) {
    const k = `${f.modalidad}|${f.avisoId}`;
    const ya = masReciente.get(k);
    if (!ya || f.creado > ya.creado) masReciente.set(k, f);
  }
  const conOrden = new Set(ordenes.map((o) => o.avisoId));
  const deOrden = ordenes.map((o): FilaOrden => {
    const inf = masReciente.get(`larga|${o.avisoId}`);
    if (!inf) return o;
    // Con su informe: se puede marcar para comparar, y lo que la orden no trae (el arriendo, cuánto rinde) sale del informe.
    const c = o.cifras, i = inf.cifras;
    return { ...o, informeId: o.informeId ?? inf.informeId, delInforme: { cifras: i, veredicto: inf.veredicto }, cifras: { precioUF: c.precioUF ?? i.precioUF, arriendo: c.arriendo ?? i.arriendo, rindePct: c.rindePct ?? i.rindePct, alMes: c.alMes ?? i.alMes } };
  });
  const deInforme = Array.from(masReciente.values())
    .filter((f) => !(f.modalidad === "larga" && conOrden.has(f.avisoId)))
    .sort((a, b) => (a.creado < b.creado ? 1 : a.creado > b.creado ? -1 : 0));
  return [...deOrden, ...deInforme];
}

/** Las pestañas: solo si tiene filas de las dos modalidades. */
export function pestanasMisDeptos(filas: readonly FilaMisDeptos[]): ModalidadMis[] {
  const hay = new Set(filas.map((f) => f.modalidad));
  return hay.has("larga") && hay.has("corta") ? ["larga", "corta"] : [];
}

/** Cuántas se pueden marcar para comparar. */
export const MARCADOS_MIN = 2;
export const MARCADOS_MAX = 3;
/** Se puede marcar una fila con informe (la comparación es entre informes). */
export const sePuedeMarcar = (f: FilaMisDeptos): boolean => !!f.informeId;

/** El único botón negro: comparar los marcados (2 o 3), o el paso del depto al que le toca a la persona, o ninguno. «Comparar estos N»
 *  abre la comparación DENTRO de Mis deptos (lámina 15a; comparar-mis.ts), con los informes en la dirección: atrás vuelve a la lista. */
export function botonMisDeptos(filas: readonly FilaMisDeptos[], marcados: readonly string[]): { texto: string; href: string; tipo: "comparar" | "paso" } | null {
  const ids = marcados.map((a) => filas.find((f) => f.avisoId === a)?.informeId).filter((x): x is string => !!x);
  if (ids.length >= MARCADOS_MIN && ids.length <= MARCADOS_MAX) return { texto: MIS_DEPTOS_COPY.comparar(ids.length), href: `${URL_MIS_DEPTOS}?${PARAM_COMPARAR}=${ids.join(",")}`, tipo: "comparar" };
  const tuya = filas.find((f): f is FilaOrden => f.tipo === "orden" && f.estado.tono === "ciruela" && !!f.estado.titulo);
  return tuya ? { texto: tuya.estado.titulo!, href: hrefFila(tuya), tipo: "paso" } : null;
}

/** Adónde lleva tocar la fila: el informe, o la página del depto si tiene orden. */
export function hrefFila(f: FilaMisDeptos): string {
  if (f.tipo === "orden") return `/invierte/depto/${encodeURIComponent(f.avisoId)}`;
  return f.modalidad === "corta" ? `/analisis/renta-corta/${f.informeId}` : `/analisis/${f.informeId}`;
}

// ── LO QUE DICE CADA FILA ────────────────────────────────────────────────────
export const MIS_DEPTOS_COPY = {
  titulo: "Mis deptos",
  soloInformes: "Los que tienen informe.",
  larga: "Renta larga",
  corta: "Renta corta",
  conInforme: "Con informe",
  yaNoEsta: "Ya no está publicado",
  comparar: (n: number) => `Comparar estos ${n}`,
  paso: (n: number, de: number) => `Paso ${n} de ${de}`,
  marcar: (nombre: string) => `Marcar ${nombre} para comparar`,
  maximo: `Puedes comparar hasta ${MARCADOS_MAX}.`,
  veredicto: { comprar: "Comprar", ajustar: "Ajustar", no: "No conviene" } as Record<VeredictoMis, string>,
} as const;

/** «Ñuñoa · Chile España»: la comuna y el lugar del mapa; sin lugar, la comuna. */
export function tituloFila(f: Pick<FilaBase, "comuna" | "lugar">): string {
  // Como en la lámina, sin «Metro»: «Providencia · Pedro de Valdivia».
  const lugar = f.lugar ? f.lugar.replace(/^Metro\s+/i, "").trim() : null;
  return [f.comuna, lugar].filter((x): x is string => !!x && !!x.trim()).join(" · ") || "Depto";
}
/** «F-69173», en su propio renglón; sin código, nada. */
export const codigoFila = (f: Pick<FilaBase, "codigo">): string | null => (f.codigo ? textoCodigo(f.codigo) : null);
/** «3D2B · 90 m² · UF 6.401». */
export function lineaFila(f: Pick<FilaBase, "dormitorios" | "banos" | "m2" | "cifras">): string {
  const tipo = f.dormitorios != null ? `${f.dormitorios}D${f.banos ?? 1}B` : null;
  const m2 = f.m2 ? `${Math.round(f.m2)} m²` : null;
  const precio = f.cifras.precioUF ? `UF ${Math.round(f.cifras.precioUF).toLocaleString("es-CL")}` : null;
  return [tipo, m2, precio].filter(Boolean).join(" · ");
}

/** El supuesto común de lo del mes (el estándar de todo el sitio: pie 20 %, 30 años y la tasa del motor). */
export const SUPUESTO_MIS = { piePct: 20, plazo: 30 } as const;
