// ─────────────────────────────────────────────────────────────────────────────
// LOS TEXTOS DE MI PERFIL DE INVERSIÓN (paso 4 del recorrido, láminas 16, 16a y 16b del canvas, 15-dic-2026). Los de las láminas van
// tal como están escritos; los estados que las láminas no dibujan (sin tope, sin pie, sin deptos, la hoja del aporte y la de los datos)
// son propuesta y van en el reporte. Sin «pide» para lo que cuesta un depto (lo que se pone al mes se «pone»), y sin «cap rate»: lo que
// rinde se dice en palabras («rinde 3,6 % al año»). Va al navegador: sin dependencias del servidor. Lo fija el tier MI-PERFIL.
// ─────────────────────────────────────────────────────────────────────────────
import type { TipoRenta } from "@/lib/tope/regla";
import { miles, pesos, uf } from "./copy";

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
  /** El chip del tipo de perfil y su frase (lámina 16; frases de Fabrizio, 15-dic-2026). */
  tipoPerfil: {
    primer_paso: { chip: "Primer paso", frase: "Primera inversión: quieres que se pague sola y no quedar apretado." },
    rentista: { chip: "Rentista", frase: "Ya invertiste antes: buscas que el arriendo pague el dividendo." },
    patrimonial: { chip: "Patrimonial", frase: "Ya invertiste antes: buscas que gane valor con los años." },
    equilibrado: { chip: "Equilibrado", frase: "Ya invertiste antes: buscas que se pague y que gane valor." },
  },
  mapa: "Mapa",
  // ── Lámina 16 ──
  alcanza: "Te alcanza para deptos de hasta",
  conPie: "Con tu pie de",
  dividendo: "Dividendo",
  pondriasAlMes: "Pondrías al mes",
  pondrias: "Pondrías",
  agregar: "Agregar",
  ariaAporte: (a: number | null) => (a == null ? "Agregar cuánto pondrías al mes" : `Cambiar lo que pondrías al mes, hoy ${pesos(a)}`),
  dentro: (n: number) => ({ fuerte: `${miles(n)} ${n === 1 ? "depto" : "deptos"}`, resto: n === 1 ? " que conviene está dentro de ese monto." : " que convienen están dentro de ese monto." }),
  verAlcanzan: "Ver los deptos que me alcanzan",
  razonPie: {
    t: "Tu ahorro cubre el pie y los gastos de la compra",
    /** Cuando no alcanza (puede pasar con una preaprobación por más de lo que cubre el ahorro): el título no puede decir que cubre. */
    tNo: "Tu ahorro no alcanza para el pie y los gastos",
    c: (pie: number, tope: number, necesita: number, gastos: number) => `Tienes ${uf(pie)}. Para un depto de ${uf(tope)} necesitas ${uf(necesita)} de pie y ${uf(gastos)} de gastos.`,
  },
  razonDividendo: {
    t: "El dividendo cabe en lo que recibes",
    tNo: "El dividendo pasa del tope de lo que recibes",
    c: (pct: number, tope: number) => `Es el ${pct} % de lo que recibes al mes; el tope es ${tope} %.`,
  },
  razonAprobada: { t: "El banco ya te aprobó el crédito", c: "Tu tope sale de tu preaprobación vigente." },
  razonPre: {
    no: { t: "Sin preaprobación no puedes ofertar hoy", c: "Con una, Franco puede ofertar apenas elijas." },
    tramite: { t: "Tu preaprobación está en trámite", c: "Cuando llegue, Franco puede ofertar apenas elijas." },
    tengo: { t: "Tienes preaprobación", c: "Franco puede ofertar apenas elijas." },
  },
  // Lo que las láminas no dibujan (propuesta, va en el reporte).
  sinTope: { t: "Todavía no sé hasta cuánto te alcanza", c: "Cuéntale a Franco lo que recibes al mes y cuánto tienes para el pie." },
  // El tope en cero por las deudas (revisión con sesión del 15-dic-2026): no es que falten datos.
  // Textos de Fabrizio al aprobar el paso 5 (15-dic-2026); el botón negro, en este estado, abre la hoja de deudas.
  sinCredito: { t: "Con tus deudas de hoy, no te alcanza para un crédito", c: "Lo que pagas al mes en deudas no deja espacio para un dividendo. Revísalo en «Tus deudas y cuotas».", boton: "Revisar mis deudas" },
  sinPie: { t: "Con tu pie de hoy todavía no alcanza para un usado.", c: "Si juntas pie, cuéntaselo a Franco y lo recalculo." },
  contarle: "Contarle a Franco",
  // ── Lámina 16a ──
  tres: "Los 3 que mejor calzan hoy",
  tocaUno: "Toca uno para verlo en el mapa.",
  sinDeptos: "Hoy no hay deptos que calcen con tu perfil.",
  flujo: (f: number) => { const x = aMilesFlujo(f); return x < 0 ? `Pondrías ${pesos(-x)}` : x > 0 ? `Te deja ${pesos(x)}` : "No pones nada"; },
  noConviene: "Lo que hoy no te conviene",
  caro: {
    t: (precio: number) => `Un depto de ${uf(precio)}`,
    c: (pone: number, aporte: number | null, tope: number) =>
      aporte != null && aporte > 0 && pone > 2 * aporte ? `Pondrías ${pesos(pone)} al mes, más del doble de lo que quieres poner.`
        : aporte != null && pone > aporte ? `Pondrías ${pesos(pone)} al mes, más de lo que quieres poner.`
          : `Pasa tu tope de ${uf(tope)}.`,
  },
  rinde: {
    t: (dormitorios: number, comuna: string) => `Un ${tipologiaCorta(dormitorios)} en ${comuna}`,
    c: (pct: number) => `Rinde ${pct1(pct)} % al año, menos que tu crédito.`,
  },
  banco: "Lo que vas a necesitar para el banco",
  bancoTexto: (t: TipoRenta) => `${DOCS[t]} No los necesitas todavía: te aviso cuando toque.`,
  actualiza: "Se actualiza cuando cambian los deptos o la tasa.",
  // ── Lámina 16b ──
  calculo: "Cómo se calculó",
  cambiar: "Cambiar mis datos",
  recibes: "Recibes al mes",
  pie: "Pie",
  ingresos: "Tus ingresos",
  ingresosV: (t: TipoRenta | null) => (t ? TEXTO_RENTA[t] : `${TEXTO_RENTA.contrato} (supuesto)`),
  credito: "Crédito",
  creditoV: (anios: number, tasa: number) => `${anios} años · tasa ${pct1(tasa)} %`,
  dividendoMax: "Dividendo máximo",
  dividendoMaxV: (p: number) => `${p} % de lo que recibes`,
  subeUnPunto: "Si la tasa sube un punto",
  subeUnPuntoV: (x: number) => `${pesos(aMilesFlujo(x))} más al mes`,
  mejora: "Lo que mejora tu resultado",
  masPie: { t: (mas: number) => `${uf(mas)} más de pie`, c: (n: number, tope: number) => (n > 0 ? `${miles(n)} ${n === 1 ? "depto" : "deptos"} más` : `hasta ${uf(tope)}`) },
  preaprobacion: { t: "Una preaprobación", c: "Ofertas hoy" },
  // ── La hoja del aporte (decisión 2) ──
  aporte: {
    t: "¿Cuánto pondrías al mes?",
    c: "Si el arriendo no cubre todo, lo que pondrías de tu bolsillo.",
    ejemplo: "Ejemplo: 100.000",
    campo: "Lo que pondrías al mes",
    guardar: "Guardar",
    // El tope técnico (paso 6, decisión 2): ningún texto dice un rango.
    mucho: "Revisa el monto.",
    error: "No se pudo guardar. Prueba de nuevo.",
  },
  // ── La hoja de los datos (decisión 3) ──
  datos: {
    t: "Cambiar mis datos",
    ingresos: "¿Cómo recibes tus ingresos?",
    resto: "Lo que recibes, tu pie, tu edad y tus deudas se los cuentas a Franco.",
    conFranco: "Cambiarlos con Franco",
    guardar: "Guardar",
  },
  // ── Afinar mi perfil (paso 5, lámina 16b, 15-dic-2026) ──
  // La línea chica no promete (decisión de Fabrizio): antes de responder, qué dato es y para qué sirve; después, el efecto real.
  // Las preguntas, las opciones y los ejemplos son los de la conversación (plantillas.ts › GUION_TEXTO, decidir.ts › OPC_GUION y
  // conversacion.tsx › MONTO_GUIADO); el tier MI-PERFIL los compara. «Complementar renta», nunca «codeudor»; sin «pide».
  afinar: {
    k: "Afinar mi perfil (opcional)",
    nota: "Los documentos solo hacen falta cuando inviertes con Franco y toca ir al banco.",
    efecto: (e: { k: "baja" | "sube" | "igual" | "cero"; topeUF: number; desdeUF: number }) => (e.k === "cero" ? "Con esto, hoy no te alcanza para un crédito" : e.k === "baja" ? `Tu tope baja de ${uf(e.desdeUF)} a ${uf(e.topeUF)}` : e.k === "sube" ? `Tu tope sube de ${uf(e.desdeUF)} a ${uf(e.topeUF)}` : "Tu tope no cambia"),
    guardar: "Guardar",
    error: "No se pudo guardar. Prueba de nuevo.",
    deudas: {
      t: "Tus deudas y cuotas",
      tV: (n: number) => (n === 0 ? "Tus deudas y cuotas · No tienes" : `Tus deudas y cuotas · ${pesos(n)} al mes`),
      antes: "Lo que pagas al mes en créditos y cuotas. Sirve para calcular tu tope.",
      pregunta: "¿Cuánto pagas al mes en otras deudas? Si no tienes, escribe 0.",
      campo: "Lo que pagas al mes en otras deudas",
      ejemplo: "Ejemplo: 150.000",
      rango: "Escríbelo en pesos al mes, por ejemplo 150.000, o 0 si no tienes.",
      cmf: "Revisa tus deudas en la CMF",
    },
    renta2: {
      t: "Complementar renta",
      tV: (v: { rentaCLP: number; tipo: TipoRenta | null } | "solo") => (v === "solo" ? "Complementar renta · Compras solo" : `Complementar renta · ${pesos(v.rentaCLP)}${v.tipo ? ` ${TEXTO_RENTA[v.tipo].toLowerCase()}` : ""}`),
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
      tV: (n: number) => `Tu edad · ${n} años`,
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
