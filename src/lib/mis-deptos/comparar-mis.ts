// ─────────────────────────────────────────────────────────────────────────────
// LA COMPARACIÓN DENTRO DE MIS DEPTOS (15-dic-2026; lámina 15a, con las decisiones de Fabrizio del mismo día). «Comparar estos N» abre
// esto en /mis-deptos?comparar=<informes>: el MISMO bloque de la comparación del mapa —la frase de quién gana arriba (quienGana), las
// columnas con las filas del mapa (cifraAlMes, nombresComparar, las etiquetas de COMPARAR_MAPA_COPY) y la línea del supuesto—, hasta tres.
// Lo que cambia contra el mapa:
//   · TODAS las cifras salen del INFORME de cada depto, con un solo supuesto (pie 20 %, 30 años y la tasa del motor: SUPUESTO_MIS; las
//     calcula el lector de Mis deptos). Un depto con orden también: su columna dice lo de su informe, no lo de la orden.
//   · Sin «Puntaje»: el veredicto es una fila y la frase no desempata por puntaje (score null).
//   · «Precio para ofertar» va solo si al menos uno tiene orden: el de la orden dice su precio (el monto de la oferta, o el rango que
//     recomienda Franco); el que solo tiene informe dice «En el informe», sin cifra. Nunca el precio sugerido del informe.
//   · Un depto que ya salió del mapa se compara igual desde su informe: «Ya no está publicado» en su columna, sin foto.
//   · Renta corta solo con renta corta (la de la primera marcada manda); su fila dice «Ingreso estimado».
// Puro: lo usan la página, /dev/mis-deptos, el tier MIS-DEPTOS-COMPARAR y el banco.
// ─────────────────────────────────────────────────────────────────────────────
import { COMPARAR_MAPA_COPY as K, arriendoDicho, nombresComparar, type DeptoCmpMapa } from "@/lib/explorar/comparar-mapa";
import { MARCADOS_MAX, MARCADOS_MIN, PARAM_COMPARAR, hrefFila, SUPUESTO_MIS, URL_MIS_DEPTOS, type CifrasMis, type FilaMisDeptos, type OfertaMis, type VeredictoMis } from "./mis-deptos";

export const COMPARAR_MIS_COPY = {
  titulo: K.titulo,
  volver: "Volver a Mis deptos",
  ofertar: "Precio para ofertar",
  enElInforme: "En el informe",
  sinOferta: "Sin oferta todavía",
  verInforme: "Ver el informe",
  verDepto: "Ver el depto",
  /** La etiqueta del precio en la columna de un depto que ya salió del mapa (15-dic-2026, revisión de Fabrizio): no está publicado. */
  precioInforme: "Precio del informe",
  /** La línea del supuesto, igual que en el mapa. */
  condiciones: K.condiciones(SUPUESTO_MIS.piePct, SUPUESTO_MIS.plazo),
  // EN COMPUTADOR (lámina 25a, 19-dic-2026): la frase de quién gana va en una columna al costado, con su título y la clave del azul; el
  // espacio libre de la tercera columna lleva a sumar otro; y la frase del círculo ofrece calcular una baja de precio.
  conclusion: "La conclusión de Franco",
  azul: "En azul, el que gana en cada fila.",
  agregar: "Agregar otro depto",
  fraseCirculo: "¿Y si bajo el precio de uno? Te lo calculo.",
} as const;

/** Los informes de la dirección: ids válidos, sin repetir, hasta el tope. */
export function idsCompararMis(raw: string | string[] | null | undefined): string[] {
  const s = Array.isArray(raw) ? raw.join(",") : raw ?? "";
  const ids = s.split(",").map((x) => x.trim()).filter((x) => /^[0-9a-f-]{36}$/i.test(x));
  return Array.from(new Set(ids)).slice(0, MARCADOS_MAX);
}

/** La dirección de la comparación. */
export const hrefCompararMis = (informes: readonly string[]): string => `${URL_MIS_DEPTOS}?${PARAM_COMPARAR}=${informes.join(",")}`;

/** Las filas a comparar, en el orden de la dirección: solo las de la persona, con informe, y de la misma modalidad que la primera.
 *  Con menos de dos, ninguna (la página vuelve a la lista). */
export function filasAComparar(filas: readonly FilaMisDeptos[], ids: readonly string[]): FilaMisDeptos[] {
  const xs = ids.map((id) => filas.find((f) => f.informeId === id)).filter((f): f is FilaMisDeptos => !!f);
  const una = xs.filter((f) => f.modalidad === xs[0]?.modalidad);
  return una.length >= MARCADOS_MIN ? una.slice(0, MARCADOS_MAX) : [];
}

/** Lo que dice el informe de una fila (la de orden, lo de SU informe). */
export function delInformeMis(f: FilaMisDeptos): { cifras: CifrasMis; veredicto: VeredictoMis | null } {
  if (f.tipo === "orden") return f.delInforme ?? { cifras: { precioUF: null, arriendo: null, rindePct: null, alMes: null }, veredicto: null };
  return { cifras: f.cifras, veredicto: f.veredicto };
}

/** Las columnas: el mismo tipo que las del mapa (DeptoCmpMapa), con los nombres del mapa («Pedro de Valdivia · F-74442»). Sin puntaje
 *  y sin el «conviene desde» (sería otro precio: el del informe). Un informe sin veredicto queda como Ajustar para la frase, y su fila
 *  dice «—» (veredictoVisible). */
export function columnasMisDeptos(filas: readonly FilaMisDeptos[]): DeptoCmpMapa[] {
  const nombres = nombresComparar(filas.map((f) => ({
    avisoId: f.avisoId, lugar: f.lugar, comuna: f.comuna ?? "Depto", precioUF: delInformeMis(f).cifras.precioUF ?? 0, codigo: f.codigo,
  })));
  return filas.map((f) => {
    const { cifras: c, veredicto } = delInformeMis(f);
    return {
      avisoId: f.avisoId, nombre: nombres[f.avisoId], dormitorios: f.dormitorios, m2: f.m2, banos: f.banos,
      // A miles, como en el mapa (15-dic-2026, revisión de Fabrizio): «+$5.000», y la frase dice «$20.000 de diferencia».
      precioUF: c.precioUF ?? 0, arriendo: aMiles(c.arriendo), rindePct: c.rindePct, flujo: aMiles(c.alMes),
      clase: veredicto ?? "ajustar", score: null, convieneDesdeUF: null,
    };
  });
}

/** El arriendo y el flujo como se dicen en el mapa: a miles (arriendoDicho). */
const aMiles = (n: number | null): number | null => (n == null || !Number.isFinite(n) ? null : arriendoDicho(n) || 0);

/** La etiqueta del precio de una columna: «Publicado», o «Precio del informe» si el depto ya salió del mapa. */
export const etiquetaPrecio = (f: Pick<FilaMisDeptos, "publicado">): string => (f.publicado ? K.publicado : COMPARAR_MIS_COPY.precioInforme);

/** EL ENLACE DEL INICIO (15-dic-2026, decisión de Fabrizio): «Comparar» en los informes del dashboard deja de ir a /comparar y abre la
 *  comparación de Mis deptos con los dos deptos más recientes que se pueden comparar (con informe y de la misma modalidad; la lista ya
 *  viene con las de orden primero y los informes del más nuevo al más viejo). Sin dos así, null: no hay enlace. */
export function enlaceCompararCasa(filas: readonly FilaMisDeptos[]): string | null {
  for (const m of ["larga", "corta"] as const) {
    const ids = filas.filter((f) => f.modalidad === m && f.informeId).map((f) => f.informeId as string);
    if (ids.length >= MARCADOS_MIN) return hrefCompararMis(ids.slice(0, MARCADOS_MIN));
  }
  return null;
}

/** La comparación de antes, la de todos los informes de la persona, también los hechos a mano (30-sep-2026). Es el ÚNICO enlace a
 *  /comparar fuera de su página (MIS-DEPTOS-COMPARAR §8). */
export const COMPARAR_TODOS_HREF = "/comparar";

/** ⚠ ACTA 17-dic-2026 (Fabrizio): NADIE PIERDE EL «COMPARAR» DEL INICIO. Con dos análisis cualesquiera el enlace está, como en master.
 *  Va a la comparación de Mis deptos solo si la persona pasa su puerta, tiene ahí dos deptos comparables (`enlaceMis`) y NINGÚN
 *  análisis queda fuera de Mis deptos (`fueraDeMis`: los hechos a mano, que siguen fuera por la decisión del 09-dic). Si alguno queda
 *  fuera, va a /comparar, que los compara todos; la comparación de Mis deptos sigue en su página, desde el menú. */
export function enlaceCompararInicio(p: { total: number; enlaceMis: string | null; fueraDeMis: number }): string | null {
  if (!(p.total >= 2)) return null;
  return p.enlaceMis && p.fueraDeMis === 0 ? p.enlaceMis : COMPARAR_TODOS_HREF;
}

/** ¿Va la fila «Precio para ofertar»? Solo si al menos uno de los comparados tiene orden. */
export const conFilaOfertar = (filas: readonly FilaMisDeptos[]): boolean => filas.some((f) => f.tipo === "orden");

const miles = (n: number) => Math.round(n).toLocaleString("es-CL");
/** Lo que dice la celda «Precio para ofertar» de una columna. */
export function celdaOfertar(f: FilaMisDeptos): { v: string; cifra: boolean } {
  if (f.tipo !== "orden") return { v: COMPARAR_MIS_COPY.enElInforme, cifra: false };
  const o: OfertaMis | null | undefined = f.oferta;
  if (!o) return { v: COMPARAR_MIS_COPY.sinOferta, cifra: false };
  return o.tipo === "monto" ? { v: `UF ${miles(o.uf)}`, cifra: true } : { v: `UF ${miles(o.piso)} a ${miles(o.alto)}`, cifra: true };
}

/** El veredicto como se dice en la columna, o null sin veredicto. */
export const veredictoVisible = (f: FilaMisDeptos): VeredictoMis | null => delInformeMis(f).veredicto;

/** Adónde lleva el botón de cada columna: el informe (con orden, la página del depto, como la fila). */
export function verColumna(f: FilaMisDeptos): { texto: string; href: string } {
  return { texto: f.tipo === "orden" ? COMPARAR_MIS_COPY.verDepto : COMPARAR_MIS_COPY.verInforme, href: hrefFila(f) };
}
