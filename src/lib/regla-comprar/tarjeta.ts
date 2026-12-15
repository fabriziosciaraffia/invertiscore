// ─────────────────────────────────────────────────────────────────────────────
// LA REGLA DE COMPRAR EN EL MAPA, LA TARJETA, LA COMPARACIÓN Y GUARDADOS (tanda 3, 13-dic-2026; docs/motor/regla-comprar-diseno.md §D,
// lugares 1, 2, 3, 7, 18 y 19). Todo lo de acá corre SOLO con la regla encendida para la persona (interruptor.ts › reglaEncendida):
// apagada, cada pantalla usa el código de antes sin pasar por este archivo.
// LOS TEXTOS SON LOS DE LAS LÁMINAS 19 Y 19a (mandan sobre el documento del diseño). Reglas:
//   · las etiquetas son «Comprar», «Ajustar» y «No conviene», sin puntaje al lado en todo lo que es mapa;
//   · «Pones al mes» va SIN signo; cuando el depto deja plata, «Te sobran al mes» con el «+». Las dos, redondeadas a miles y en el color
//     normal del texto, nunca en rojo, en ningún nivel (revisión del 14-dic-2026: el rojo está reservado);
//   · «Rinde al año (bruto)» es el arriendo de un año sobre el precio (la cifra de antes, con el nombre nuevo);
//   · el GRIS POR APORTE: con perfil, un Comprar en que se pone al mes más de lo que la persona dijo que pondría; sin perfil (o con el
//     aporte libre) no hay grises, y con «Muéstrame todos» todos van en color;
//   · un Ajustar con rebaja de 15 % o menos dice «Conviene desde UF X» (también con una rebaja chica); con más, no dice precio;
//   · la comparación: gana primero el nivel y después lo que se pone al mes («con el que pones menos al mes»);
//   · nunca «pide» para lo que un depto cuesta: «pones», «necesitas», «tendrías que poner».
// Lo fija el tier REGLA-COMPRAR (propiedades 5 a 9).
// ─────────────────────────────────────────────────────────────────────────────
import { precioRecomendadoUF } from "@/lib/reanalisis";
import type { Veredicto } from "@/lib/types";
import { PLAZO_POR_DEFECTO } from "@/lib/deptos/estandar";

const miles = (n: number) => Math.round(Math.abs(n)).toLocaleString("es-CL");
/** Las cifras de cada mes van redondeadas a miles (corrección 4 de la revisión del 14-dic-2026): «$79.081» se dice «$79.000». */
export const milesMes = (n: number) => (Math.round(Math.abs(n) / 1000) * 1000).toLocaleString("es-CL");
const pctUno = (n: number) => `${(Math.round(n * 10) / 10).toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;

/** El nivel guardado por el cron (`avisos_evaluados.nivel_activo`) como el veredicto que persiste el sitio. null si no tiene nivel. */
export const VEREDICTO_DE_NIVEL: Readonly<Record<string, Veredicto>> = { Comprar: "COMPRAR", Ajustar: "AJUSTA SUPUESTOS", "No conviene": "BUSCAR OTRA" };
export const veredictoDeNivel = (nivel: unknown): Veredicto | null => (typeof nivel === "string" ? VEREDICTO_DE_NIVEL[nivel] ?? null : null);

/** Las tres etiquetas de la regla (lámina 19): sin puntaje al lado. */
export const ETIQUETA_REGLA: Readonly<Record<Veredicto, string>> = { COMPRAR: "Comprar", "AJUSTA SUPUESTOS": "Ajustar", "BUSCAR OTRA": "No conviene" };
export const etiquetaRegla = (v: string | null | undefined): string | null => (v && v in ETIQUETA_REGLA ? ETIQUETA_REGLA[v as Veredicto] : null);

/** El tope de la rebaja con que se muestra el precio objetivo (el mismo del cron: regla-activo.ts › REBAJA_MAX_OBJETIVO, en %). */
export const REBAJA_MAX_OBJETIVO_PCT = 15;
/** El margen de seguridad en el arriendo (15-dic-2026, decisión de Fabrizio): un depto es Comprar si sigue conviniendo con el arriendo
 *  este % más bajo que el estimado. El cálculo vive en activo/regla-activo.ts › MARGEN_ARRIENDO_PCT (rama del margen); este es el número que
 *  dicen los textos. Cuando las dos ramas se junten, el tier REGLA-COMPRAR exige que sean iguales. */
export const MARGEN_ARRIENDO_TEXTO_PCT = 10;
/** Lo que dice Franco cuando el depto conviene sin margen y no con él (textos aprobados el 15-dic-2026). Sin «pide», sin el origen del 10 %. */
export const MARGEN_COPY = {
  porPoco: "conviene por poco: si el arriendo sale algo más bajo, deja de convenir.",
  conHolgura: (uf: string) => `Con holgura, conviene desde UF ${uf}.`,
  sobre15: "Para convenir con holgura, el precio tendría que bajar más de 15 %.",
  queEsConvenir: `Y tiene que seguir conviniendo aunque el arriendo salga ${MARGEN_ARRIENDO_TEXTO_PCT} % más bajo.`,
  comoSeCalcula: `conviene al precio publicado, aunque el arriendo salga ${MARGEN_ARRIENDO_TEXTO_PCT} % más bajo.`,
} as const;

export const REGLA_TARJETA_COPY = {
  publicado: "Publicado",
  arriendo: "Arriendo estimado",
  rinde: "Rinde al año (bruto)",
  pones: "Pones al mes",
  sobran: "Te sobran al mes",
  /** Un Comprar dentro de lo que la persona pondría al mes (lámina 19). */
  dentro: { titular: "Conviene y pones plata al mes.", linea: (aporte: number) => `Está dentro de lo que pondrías: hasta $${miles(aporte)}.` },
  /** Un Comprar que pasa lo que la persona pondría (lámina 19a): la tarjeta va en gris. */
  gris: { titular: "Tendrías que poner más de lo que quieres al mes.", linea: (aporte: number) => `Tu perfil dice hasta $${miles(aporte)}.` },
  /** Un Ajustar con rebaja de 15 % o menos. */
  convieneDesde: (uf: number) => `Conviene desde UF ${miles(uf)}`,
} as const;

/** El titular de un Comprar que se paga solo o deja plata (aprobado en la revisión del 14-dic-2026). Lleva el titular sin segunda
 *  línea: no hay aporte que comparar. Solo con perfil, como los otros dos. */
export const TITULAR_SE_PAGA = { cero: "Conviene y no pones plata al mes.", sobra: "Conviene y te sobra plata al mes." } as const;

/** La cuarta celda: «Pones al mes $78.000» (sin signo: el rótulo ya dice que la pones) o «Te sobran al mes +$79.000», a miles. Lo que
 *  redondea a $0 es «Te sobran al mes $0»: ni se pone ni sobra. Sin flujo, null. */
export function cifraMesRegla(flujo: number | null | undefined): { etiqueta: string; texto: string; pones: boolean } | null {
  if (flujo == null || !Number.isFinite(flujo)) return null;
  const r = Math.round(flujo / 1000) * 1000;
  if (r < 0) return { etiqueta: REGLA_TARJETA_COPY.pones, texto: `$${milesMes(r)}`, pones: true };
  return { etiqueta: REGLA_TARJETA_COPY.sobran, texto: r === 0 ? "$0" : `+$${milesMes(r)}`, pones: false };
}

/** EL PLAZO EN EL RÓTULO (15-dic-2026, corrección de la tanda 4): con un plazo que no es el de por defecto, el rótulo lo dice —«Pones al
 *  mes · 20 años», «Te sobran al mes · 20 años»—; a 30 años queda como está. Lo usan la tarjeta y la lista; Guardados es siempre a 30
 *  (su subtítulo lo dice). Sin plazo conocido, como está. */
export const conPlazo = (etiqueta: string, plazo: number | null | undefined): string =>
  plazo != null && Number.isFinite(plazo) && plazo !== PLAZO_POR_DEFECTO ? `${etiqueta} · ${plazo} años` : etiqueta;

/** LA CELDA «AL MES» DE LA COMPARACIÓN DE GUARDADOS (15-dic-2026, propuesta aprobada): cada celda con su verbo y sin signo, porque en
 *  una misma fila uno pone y a otro le sobra: «Pones $268.000», «Te sobran $41.000». Sin flujo, null. */
export function celdaMesRegla(flujo: number | null | undefined): string | null {
  const c = cifraMesRegla(flujo);
  if (!c) return null;
  return c.pones ? `Pones ${c.texto}` : `Te sobran ${c.texto.replace(/^\+/, "")}`;
}

/** «Rinde al año (bruto)»: el arriendo de un año sobre el precio, «5,8 %». null sin arriendo, precio o UF. */
export function rindeBrutoRegla(arriendo: number | null | undefined, precioUF: number, uf: number | null | undefined): string | null {
  if (arriendo == null || arriendo <= 0 || !uf || uf <= 0 || !(precioUF > 0)) return null;
  return pctUno((arriendo * 12) / (precioUF * uf) * 100);
}

/** EL GRIS POR APORTE: un Comprar en que se pone al mes MÁS de lo que dice el perfil. `aporte` null = sin perfil o con el aporte libre
 *  (no hay grises); `todos` = «Muéstrame todos» (todos en color). Justo en el aporte NO es gris: el perfil dice «hasta». */
export function grisPorAporte(p: { comprar: boolean; flujo: number | null | undefined; aporte: number | null | undefined; todos?: boolean }): boolean {
  if (!p.comprar || p.todos || p.aporte == null || !Number.isFinite(p.aporte) || p.flujo == null || !Number.isFinite(p.flujo)) return false;
  return p.flujo < -p.aporte;
}

/** El titular y la segunda línea de un Comprar con perfil. null sin perfil o sin flujo. El que se paga solo (pone $0 al mes, a miles) o
 *  deja plata lleva su titular sin segunda línea (`linea` vacía). */
export function titularComprar(p: { flujo: number | null | undefined; aporte: number | null | undefined; todos?: boolean }): { titular: string; linea: string; gris: boolean } | null {
  if (p.aporte == null || !Number.isFinite(p.aporte) || p.flujo == null || !Number.isFinite(p.flujo)) return null;
  if (p.flujo < -p.aporte) return { titular: REGLA_TARJETA_COPY.gris.titular, linea: REGLA_TARJETA_COPY.gris.linea(p.aporte), gris: !p.todos };
  const r = Math.round(p.flujo / 1000) * 1000;
  if (r < 0) return { titular: REGLA_TARJETA_COPY.dentro.titular, linea: REGLA_TARJETA_COPY.dentro.linea(p.aporte), gris: false };
  return { titular: r === 0 ? TITULAR_SE_PAGA.cero : TITULAR_SE_PAGA.sobra, linea: "", gris: false };
}

/** EL PRECIO OBJETIVO de un Ajustar: solo con rebaja de 15 % o menos (también si es chica), redondeado como el botón del re-análisis
 *  (reanalisis.ts › precioRecomendadoUF). Con más, o sin rebaja, null: la tarjeta no dice precio. */
export function precioObjetivoUF(precioUF: number, rebajaPct: number | null | undefined): number | null {
  if (rebajaPct == null || !Number.isFinite(rebajaPct) || rebajaPct <= 0 || rebajaPct > REBAJA_MAX_OBJETIVO_PCT || !(precioUF > 0)) return null;
  return precioRecomendadoUF(precioUF, rebajaPct);
}

// ── LA COMPARACIÓN DEL MAPA CON LA REGLA (lugar 3) ─────────────────────────
/** Lo que la comparación necesita de cada depto (el mismo DeptoCmpMapa de comparar-mapa.ts, en lo que la regla mira). */
export interface DeptoCmpRegla { nombre: string; clase: "comprar" | "ajustar" | "no"; flujo: number | null; precioUF: number; convieneDesdeUF?: number | null }
const RANGO_REGLA: Record<DeptoCmpRegla["clase"], number> = { comprar: 0, ajustar: 1, no: 2 };
/** Por debajo de esta diferencia al mes, dos deptos quedan parejos (el mismo umbral de la comparación de siempre). */
export const UMBRAL_MES_REGLA = 10_000;

const elR = (d: DeptoCmpRegla) => `el de ${d.nombre}`;
const ElR = (d: DeptoCmpRegla) => `El de ${d.nombre}`;
const alMes = (f: number) => (f < 0 ? `pones $${milesMes(f)} al mes` : `te sobran $${milesMes(f)} al mes`);
/** Lo que dice la frase de cada depto: un depto no «dice» (revisión del 14-dic-2026): «conviene al precio publicado», «conviene desde
 *  UF 2.996», «no conviene a ese precio». */
const condicionRegla = (d: DeptoCmpRegla): string => (d.clase === "comprar" ? "conviene al precio publicado"
  : d.clase === "ajustar" ? (d.convieneDesdeUF != null ? `conviene desde UF ${miles(d.convieneDesdeUF)}` : "conviene solo con un precio bastante menor")
  : "no conviene a ese precio");
/** Después del primero, un «conviene» que repite el del primero se calla: «el de Macul, desde UF 2.996». */
const condicionSegunda = (g: DeptoCmpRegla, b: DeptoCmpRegla): string => {
  const c = condicionRegla(b);
  return condicionRegla(g).startsWith("conviene ") && c.startsWith("conviene ") ? `, ${c.slice("conviene ".length)}` : ` ${c}`;
};

/** ¿`a` le gana a `b`? Primero el nivel; con el mismo nivel, el que deja más (o con el que pones menos) al mes, por más del umbral. */
export function ganaRegla(a: DeptoCmpRegla, b: DeptoCmpRegla): boolean {
  if (RANGO_REGLA[a.clase] !== RANGO_REGLA[b.clase]) return RANGO_REGLA[a.clase] < RANGO_REGLA[b.clase];
  if (a.flujo == null || b.flujo == null) return false;
  return Math.round(a.flujo - b.flujo) > UMBRAL_MES_REGLA;
}

/** La frase de la comparación con la regla (dos o tres deptos), sin puntaje: el nivel y, a igual nivel, con cuál pones menos al mes. */
export function quienGanaRegla(ds: readonly DeptoCmpRegla[]): string {
  if (ds.length < 2) return "Toca otro depto para compararlo.";
  const g = ds.find((a) => ds.every((b) => b === a || ganaRegla(a, b)));
  if (!g) return "Al mes quedan parecidos: el informe de cada uno dice cuál te conviene más.";
  const resto = ds.filter((b) => b !== g);
  const mismoNivel = resto.every((b) => b.clase === g.clase);
  if (mismoNivel) {
    // «pones $60.000 al mes, contra $140.000» (retoque A3, 14-dic-2026): con el mismo signo que el primero, la cifra sola; con el otro
    // signo, el verbo, para que no se lea igual.
    const mismoSigno = (b: DeptoCmpRegla) => g.flujo != null && b.flujo != null && (b.flujo < 0) === (g.flujo < 0);
    const otros = resto.map((b) => (b.flujo == null ? elR(b) : mismoSigno(b) ? `$${milesMes(b.flujo)} en ${elR(b)}` : `${alMes(b.flujo)} en ${elR(b)}`)).join(" y ");
    return `${ElR(g)}, con el que pones menos al mes: ${g.flujo != null ? alMes(g.flujo) : ""}, contra ${otros}.`.replace(": , contra", ", contra");
  }
  const demas = resto.map((b) => `${elR(b)}${condicionSegunda(g, b)}`).join("; ");
  return `${ElR(g)} ${condicionRegla(g)}; ${demas}.`;
}
