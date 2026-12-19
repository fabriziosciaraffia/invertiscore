// ─────────────────────────────────────────────────────────────────────────────
// LOS TEXTOS DE MI PERFIL DE INVERSIÓN (paso 4 del recorrido, láminas 16, 16a y 16b del canvas, 15-dic-2026; paso 6, láminas 22 a 22e, 18-dic-2026). Los de las láminas van
// tal como están escritos; los estados que las láminas no dibujan (sin tope, sin pie, sin deptos, la hoja del aporte y la de los datos)
// son propuesta y van en el reporte. Sin «pide» para lo que cuesta un depto (lo que se pone al mes se «pone»), y sin «cap rate»: lo que
// rinde se dice en palabras («rinde 3,6 % al año»). Va al navegador: sin dependencias del servidor. Lo fija el tier MI-PERFIL.
// ─────────────────────────────────────────────────────────────────────────────
import type { TipoRenta } from "@/lib/tope/regla";
import { miles, pesos } from "./copy";
import { URL_PREAPROBACION } from "@/lib/invierte-v2/preaprobacion";

/** «en Ñuñoa, San Miguel y Estación Central»; con más de tres, «en tus 5 comunas». */
const enComunas = (c: readonly string[]): string => (c.length <= 3 ? c.join(", ").replace(/, ([^,]*)$/, " y $1") : `tus ${c.length} comunas`);

/** «UF 3.010» con espacio duro: la sigla no se separa de su número al final de una línea (corrección 4 de la parte C, 18-dic-2026: la
 *  misma regla que el «%»). Solo en Mi perfil; el chat usa el de copy.ts. Lo fija el tier MI-PERFIL §12.4. */
export const uf = (n: number): string => `UF ${miles(n)}`;

/** Los rangos de Afinar (paso 5): los mismos del campo de monto de la conversación (recorrido.ts › RANGOS_MONTO; la segunda renta usa el
 *  de la renta). Acá y no en las cuentas, porque la vista los usa y va al navegador. Lo fija el tier MI-PERFIL. */
export const RANGOS_AFINAR = { deudas: { min: 0, max: 20_000_000 }, renta2: { min: 200_000, max: 100_000_000 }, edad: { min: 18, max: 85 } } as const;
/** Los rangos de las hojas de «Tu perfil» (paso 6, parte B, 18-dic-2026): lo que recibe y el pie (en UF), los del chat (RANGOS_MONTO); el
 *  aporte al mes sin máximo de producto, con un tope técnico contra errores de tipeo (decisión 2 de la FASE 0: «Revisa el monto»). */
export const RANGOS_PERFIL = { renta: { min: 200_000, max: 100_000_000 }, pie: { min: 0, max: 100_000 }, aporte: { min: 0, max: 5_000_000 } } as const;

/** Lo que pone o le deja al mes, a miles como en el mapa. */
export const aMilesFlujo = (n: number): number => Math.round(n / 1000) * 1000 || 0;
/** Un monto en pesos que calcula Franco, a miles (corrección de Fabrizio del 15-dic-2026: «$483.000», no «$482.916»). Lo que la persona
 *  dijo (lo que recibe, lo que pondría) va tal como lo dijo. */
export const pesosMiles = (n: number): string => pesos(aMilesFlujo(n));
/** «2D2B», como en el resto de la app (tipologiaDe); sin baños, «2D». */
export const tipologiaDepto = (dormitorios: number, banos: number | null | undefined): string =>
  `${dormitorios === 0 ? "Studio" : `${dormitorios}D`}${banos != null && Number.isFinite(banos) && banos > 0 ? `${Math.round(banos)}B` : ""}`;
const pct1 = (x: number): string => x.toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const tipologiaCorta = (d: number): string => (d === 0 ? "estudio" : `${d}D`);
const TEXTO_RENTA: Record<TipoRenta, string> = { contrato: "Con contrato", boletas: "Con boletas", ambas: "Las dos" };
export const OPCIONES_RENTA: ReadonlyArray<{ id: TipoRenta; texto: string }> = [
  { id: "contrato", texto: TEXTO_RENTA.contrato }, { id: "boletas", texto: TEXTO_RENTA.boletas }, { id: "ambas", texto: TEXTO_RENTA.ambas },
];
// Los documentos por tipo de renta. Sin el informe de la CMF: «el banco NO pide el informe de la CMF» (corrección de Fabrizio del
// 30-nov-2026, mi-perfil.ts); la lámina 16a lo nombra y el reporte lo deja como pregunta.
const DOCS: Record<TipoRenta, string> = {
  contrato: "Liquidaciones de 3 meses y cotizaciones de AFP de 12 meses.",
  boletas: "Declaraciones de renta de 2 años y boletas de 6 meses.",
  ambas: "Liquidaciones de 3 meses, cotizaciones de AFP de 12 meses, declaraciones de renta de 2 años y boletas de 6 meses.",
};

export const PERFIL_PAGINA = {
  titulo: "Mi perfil de inversión",
  mapa: "Mapa",
  // ── B · La tarjeta del tope (lámina 22) ──
  alcanza: "Te alcanza para deptos de hasta",
  /** LA SEGUNDA LÍNEA DE LA TARJETA (lámina 23, 19-dic-2026): «Revisé 19.231 deptos. Te alcanzan y convienen 38.», con las cifras en
   *  negrita. N = los que revisó la noche (el resumen de la landing y /deptos); M = el MISMO conjunto que abre «Ver los deptos que me
   *  alcanzan» (ajuste 2 de la C, 18-dic-2026). Sin el resumen, solo la segunda frase. */
  revise: (revisados: number | null, m: number): Array<{ t: string; b?: true }> => [
    ...(revisados ? [{ t: "Revisé " }, { t: `${miles(revisados)} deptos`, b: true as const }, { t: ". " }] : []),
    { t: m === 1 ? "Te alcanza y conviene " : "Te alcanzan y convienen " }, { t: miles(m), b: true as const }, { t: "." },
  ],
  verCalculo: "Ver cómo se calcula",
  // ── C · El botón negro ──
  verAlcanzan: "Ver los deptos que me alcanzan",
  // ── 22c · A medias ──
  medias: {
    t: (n: number) => (n === 1 ? "Te falta 1 dato para saber hasta cuánto te alcanza" : `Te faltan ${n} datos para saber hasta cuánto te alcanza`),
    c: (n: number) => (n === 1 ? "Es 1 pregunta. Franco te la hace en el chat." : `Son ${n} preguntas. Franco te las hace en el chat.`),
    boton: "Completar con Franco",
  },
  // ── 22e · No alcanza ──
  noAlcanza: {
    t: (cerca: boolean) => `Hoy todavía no te alcanza${cerca ? ", y estás cerca" : ""}`,
    /** El tope (sin cifra si es cero: nunca «UF 0») y el precio más bajo que conviene, en sus comunas o, si ahí no hay, en todo el mapa. */
    /** Sin cifra de tope, por qué: sin pie (la frase de siempre, MI_PERFIL_COPY.sinPieTope), por las deudas o por lo que recibe. */
    c: (tope: number | null, desde: { precioUF: number; sinEnComunas: boolean } | null, motivo: "pie" | "deudas" | "renta") =>
      [tope != null ? `Tu tope es ${uf(tope)}.` : motivo === "pie" ? "Con tu pie de hoy todavía no alcanza para un usado." : motivo === "deudas" ? "Con tus deudas de hoy, el banco no te presta." : "Con lo que recibes hoy, el banco no te presta.",
        desde ? (desde.sinEnComunas ? `En tus comunas no hay deptos que convengan; en todo el mapa parten en ${uf(desde.precioUF)}.` : `Los deptos que convienen parten en ${uf(desde.precioUF)}.`) : ""].filter(Boolean).join(" "),
    queFalta: "Qué te falta",
    pie: { t: (mas: number) => `Juntar ${uf(mas)} más de pie`, c: (tope: number) => `Con eso, tu tope llega a ${uf(tope)}.` },
    deudas: { t: "Terminar de pagar tus deudas", c: (tope: number) => `Sin esas cuotas, tu tope llega a ${uf(tope)}.` },
    // Propuesta b, aprobada con cambios el 18-dic-2026: el título dice el camino y la línea, cuánto y hasta dónde llega.
    renta: { t: "Complementar renta con otra persona", c: (mas: number, tope: number) => `Con ${pesos(mas)} más al mes, tu tope llega a ${uf(tope)}.` },
  },
  // ── D · Tu perfil ──
  perfil: {
    k: "Tu perfil",
    completo: "Completo",
    nDe: (n: number) => `${n} de 6`,
    sub: "Lo armamos conversando. Toca un dato para ver qué cambia.",
    falta: "Falta",
    experiencia: {
      k: "Tu experiencia",
      v: { primera: "Primera vez", uno: "Ya tengo uno", varios: "Tengo varios" },
      que: "Qué cambia: si es tu primera inversión, parto por los deptos que se pagan solos o casi.",
    },
    donde: {
      k: "Dónde buscas",
      convenga: "Donde convenga",
      metro: "Cerca del metro",
      v: (comunas: readonly string[]) => (comunas.length <= 2 ? comunas.join(" y ") : `${comunas[0]} y ${comunas.length - 1} más`),
      que: "Los deptos que te muestro primero son de ahí. En el mapa puedes mirar cualquier comuna y tu perfil no cambia.",
    },
    renta: {
      k: "Recibes al mes",
      que: "Lo habitual es que el banco acepte un dividendo de hasta el 25 % de lo que recibes. Qué cambia: tu tope.",
    },
    pie: { k: "Tu pie", que: "Tu ahorro tiene que cubrir el pie y los gastos de la compra. Qué cambia: tu tope." },
    aporte: {
      k: "Si el arriendo no cubre, pones",
      v: (n: number) => (n === 0 ? "Nada: que se pague solo" : `Hasta ${pesos(n)}`),
      que: "Hay deptos que convienen aunque el arriendo no alcance a pagar el dividendo y los gastos. Esto es lo máximo que pondrías tú cada mes en ese caso. Qué cambia: no te muestro deptos que te exijan más que eso.",
    },
    preaprobado: {
      k: "Preaprobación del banco",
      v: { tengo: "Sí", tramite: "En trámite", no: "Todavía no" },
      sin: "Con una preaprobación el banco confirma cuánto te presta y puedes ofertar apenas elijas un depto.",
      con: "Tu tope viene de lo que te preaprobó el banco. Tus deudas y tu edad ya las miró el banco, así que aquí no lo cambian.",
      dicha: "Me dijiste que tienes una. Cuando la subas, tu tope pasa a ser el que te aprobó el banco.",
      // Ajuste 1 de la C (18-dic-2026): con una aprobada la fila no tiene «Cambiar» (la manda el documento); dice cómo se actualiza.
      nueva: "Si tu preaprobación cambió, sube la nueva.",
      subir: "Subir la nueva",
      urlSubir: `${URL_PREAPROBACION}?subir=1`,
    },
  },
  cambiar: "Cambiar",
  agregar: "Agregar",
  // ── E · Para afinar ──
  paraAfinar: { k: "Para afinar (opcional)", sub: "Con esto, tu tope se acerca más a lo que te diría un banco." },
  /** La razón de «Tu tope no cambia» (decisión 7): sin razón no se dice «no cambia». */
  razonIgual: {
    plazo: "ya alcanzas el plazo más largo, 30 años",
    pie: "lo que limita es tu pie, no tu renta",
    margen: "tus cuotas caben en el margen que deja el banco",
  },
  // ── F · Tu camino al crédito ──
  camino: {
    k: "Tu camino al crédito",
    paso: (n: number) => `Paso ${n} de 4`,
    sub: "Mientras más avanzas, más firme es tu número y más seria tu oferta.",
    estasAqui: "Estás aquí",
    hecho: "Hecho",
    // Corrección 2 de la parte C (18-dic-2026): un paso con visto dice lo logrado, no la instrucción; y el 2 sin hacer nombra solo lo
    // que falta (corrección 3).
    estimado: {
      t: "Tope estimado",
      c: (o: { tope: number | null; aprobada: boolean }) =>
        o.tope == null ? "Con tu renta y tu pie." : o.aprobada ? `Con lo que te aprobó el banco: ${uf(o.tope)}.` : `Con tu renta y tu pie: ${uf(o.tope)}.`,
    },
    afinado: {
      t: "Tope afinado",
      c: (o: { hecho: boolean; aprobada: boolean; edad: boolean; deudas: boolean }) =>
        o.aprobada ? "El banco ya miró tus deudas y tu edad."
          : o.hecho ? "Ya cuenta tus deudas y tu edad."
            : o.edad && !o.deudas ? "Suma tus deudas y el número se acerca a lo que te diría un banco."
              : o.deudas && !o.edad ? "Suma tu edad y el número se acerca a lo que te diría un banco."
                : "Suma tus deudas y tu edad, y el número se acerca a lo que te diría un banco.",
      accion: "Afinar ahora",
    },
    preaprobacion: {
      t: "Preaprobación",
      c: (hecho: boolean) => (hecho ? "Tu banco ya confirmó cuánto te presta." : "El banco confirma cuánto te presta. Con ella puedes ofertar apenas elijas un depto."),
    },
    carpeta: { t: "Carpeta lista", c: "Tus documentos ordenados. Solo hacen falta cuando inviertes con Franco." },
  },
  // ── G · Los 3 que mejor calzan hoy ──
  tres: "Los 3 que mejor calzan hoy",
  tresLinea: (o: { donde: "comunas" | "metro" | "convenga"; comunas: readonly string[]; topeUF: number; aporte: number | null }) => {
    const lugar = o.donde === "comunas" && o.comunas.length ? `En ${enComunas(o.comunas)}` : o.donde === "metro" ? "Cerca del metro" : "Donde convenga";
    const aporte = o.aporte == null ? "" : o.aporte === 0 ? " y sin poner nada al mes" : ` y poniendo ${pesos(o.aporte)} o menos al mes`;
    return `${lugar}, hasta ${uf(o.topeUF)}${aporte}.`;
  },
  flujo: (f: number) => { const x = aMilesFlujo(f); return x < 0 ? { k: "Pones al mes", v: pesos(-x) } : { k: "Te sobran al mes", v: pesos(x) }; },
  tocaUno: "Toca uno para verlo en el mapa.",
  // ── Hoja «Cómo se calcula» (lo de «Cómo se calculó» de la lámina 16b) ──
  calculo: "Cómo se calcula",
  conPie: "Con tu pie de",
  dividendo: "Dividendo",
  recibes: "Recibes al mes",
  pie: "Pie",
  ingresos: "Tus ingresos",
  ingresosV: (t: TipoRenta | null) => (t ? TEXTO_RENTA[t] : `${TEXTO_RENTA.contrato} (supuesto)`),
  credito: "Crédito",
  // Antes del «%» va un espacio duro: «25 %» no se parte en dos líneas (revisión visual del 18-dic-2026, hoja del cálculo a 390).
  creditoV: (anios: number, tasa: number) => `${anios} años · tasa ${pct1(tasa)} %`,
  dividendoMax: "Dividendo máximo",
  dividendoMaxV: (p: number) => `${p} % de lo que recibes`,
  subeUnPunto: "Si la tasa sube un punto",
  subeUnPuntoV: (x: number) => `${pesos(aMilesFlujo(x))} más al mes`,
  razonPie: {
    t: "Tu ahorro cubre el pie y los gastos de la compra",
    /** Cuando no alcanza (puede pasar con una preaprobación por más de lo que cubre el ahorro): el título no puede decir que cubre. */
    tNo: "Tu ahorro no alcanza para el pie y los gastos",
    c: (pie: number, tope: number, necesita: number, gastos: number) => `Tienes ${uf(pie)}. Para un depto de ${uf(tope)} necesitas ${uf(necesita)} de pie y ${uf(gastos)} de gastos.`,
  },
  razonDividendo: {
    t: "El dividendo cabe en lo que recibes",
    tNo: "El dividendo pasa del tope de lo que recibes",
    c: (pct: number, tope: number) => `Es el ${pct} % de lo que recibes al mes; el tope es ${tope} %.`,
  },
  razonAprobada: { t: "El banco ya te aprobó el crédito", c: "Tu tope sale de tu preaprobación vigente." },
  // ── Hoja «Lo que vas a necesitar para el banco» (decisión 9) ──
  banco: { t: "Lo que vas a necesitar para el banco", texto: (t: TipoRenta) => DOCS[t], nota: "Solo hacen falta cuando inviertes con Franco y toca ir al banco." },
  // ── Las hojas de Tu perfil (decisión 6); las preguntas y opciones son las del chat (decidir.ts, GUION_TEXTO) ──
  hojas: {
    experiencia: { t: "Tu experiencia", pregunta: "¿Es tu primera inversión?" },
    donde: { t: "Dónde buscas", pregunta: "¿Dónde buscamos?", nota: "Elige una o más comunas, o déjalo donde convenga." },
    renta: { t: "Recibes al mes", pregunta: "¿Cuánto recibes al mes, líquido?", campo: "Lo que recibes al mes, líquido", ejemplo: "Ejemplo: 2.500.000", rango: "Escríbelo en pesos al mes, por ejemplo 2.500.000.", tipo: "¿Cómo recibes tus ingresos?" },
    pie: { t: "Tu pie", pregunta: "¿Cuánto tienes hoy para el pie, en UF?", campo: "Lo que tienes para el pie, en UF", ejemplo: "Ejemplo: 800", rango: "Escríbelo en UF, por ejemplo 800, o 0 si todavía no tienes." },
    preaprobado: { t: "Preaprobación del banco", pregunta: "¿Tienes preaprobación del banco?" },
    nada: "Nada: que se pague solo",
  },
  calculando: "Calculando tu tope…",
  // ── La hoja del aporte (decisión 2) ──
  aporte: {
    t: "Si el arriendo no cubre, pones",
    c: "Si el arriendo no cubre el dividendo y los gastos, ¿cuánto pondrías al mes como máximo?",
    ejemplo: "Ejemplo: 100.000",
    campo: "Lo que pondrías al mes como máximo",
    guardar: "Guardar",
    // El tope técnico (paso 6, decisión 2): ningún texto dice un rango.
    mucho: "Revisa el monto.",
    error: "No se pudo guardar. Prueba de nuevo.",
  },
  // ── Afinar (paso 5): las hojas de deudas, complementar renta y edad ──
  afinar: {
    efecto: (e: { k: "baja" | "sube" | "igual" | "cero"; topeUF: number; desdeUF: number }, razon: string | null) => (e.k === "cero" ? "Con esto, hoy no te alcanza para un crédito" : e.k === "baja" ? `Tu tope baja de ${uf(e.desdeUF)} a ${uf(e.topeUF)}` : e.k === "sube" ? `Tu tope sube de ${uf(e.desdeUF)} a ${uf(e.topeUF)}` : razon ? `Tu tope no cambia: ${razon}` : null),
    guardar: "Guardar",
    error: "No se pudo guardar. Prueba de nuevo.",
    deudas: {
      t: "Tus deudas y cuotas",
      v: (n: number) => (n === 0 ? "No tienes" : `${pesos(n)} al mes`),
      antes: "Lo que pagas al mes en créditos y cuotas. Sirve para calcular tu tope.",
      pregunta: "¿Cuánto pagas al mes en otras deudas? Si no tienes, escribe 0.",
      campo: "Lo que pagas al mes en otras deudas",
      ejemplo: "Ejemplo: 150.000",
      rango: "Escríbelo en pesos al mes, por ejemplo 150.000, o 0 si no tienes.",
      cmf: "Revisa tus deudas en la CMF",
    },
    renta2: {
      t: "Complementar renta",
      v: (v: { rentaCLP: number; tipo: TipoRenta | null } | "solo") => (v === "solo" ? "Compras solo" : `${pesos(v.rentaCLP)}${v.tipo ? ` ${TEXTO_RENTA[v.tipo].toLowerCase()}` : ""}`),
      antes: "La renta de quien compra contigo, si compras con alguien. Sirve para calcular tu tope.",
      pregunta: "¿Compras solo o complementas renta con alguien?",
      solo: "Compro solo",
      dos: "Complemento renta",
      monto: "¿Cuánto recibe al mes, líquido, la persona que complementa renta?",
      campo: "Lo que recibe al mes la persona que complementa renta",
      ejemplo: "Ejemplo: 1.200.000",
      rango: "Escríbelo en pesos al mes, por ejemplo 2.500.000.",
      tipo: "¿Y cómo recibe sus ingresos?",
    },
    edad: {
      t: "Tu edad",
      v: (n: number) => `${n} años`,
      antes: "Tu edad exacta. Sirve para calcular a cuántos años te prestan.",
      supuesta: (n: number) => `Supuse ${n} años por tu rango. Sirve para calcular a cuántos años te prestan.`,
      pregunta: "¿Qué edad tienes? Mientras más joven, a más años presta el banco.",
      campo: "Tu edad en años",
      ejemplo: "Ejemplo: 35",
      rango: "Escribe tu edad en años, por ejemplo 35.",
    },
  },
  cerrar: "Cerrar",
  abrirChat: "Hablar con Franco",
} as const;
