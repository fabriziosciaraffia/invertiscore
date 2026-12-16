// ─────────────────────────────────────────────────────────────────────────────
// «Por dónde seguir buscando» (FASE 2 de los avisos evaluados, 30-sep-2026): el copy, fijado por
// Fabrizio. Los parecidos son una GUÍA de búsqueda —avisos publicados, revisados con los números de
// la persona—, no el portafolio de Franco: para describirlos nunca «portafolio», «exclusivo» ni
// «oportunidad» (VEDADAS_GUIA). El tier GUIA-BUSQUEDA fija cada frase y barre las vedadas.
// ─────────────────────────────────────────────────────────────────────────────

import type { SupuestaPor } from "./edad-edificio";

/** Palabras que no describen a los parecidos: quedan para el portafolio, que es otra cosa. */
export const VEDADAS_GUIA = ["portafolio", "exclusivo", "oportunidad"] as const;

// La línea de la selección y la urgencia que iban en el ticket del pack (02-oct-2026) salieron el
// 08-oct-2026 con el copy nuevo del ticket: lo que se recibe cada semana lo dice ahora el ticket
// («recibes cada semana oportunidades…») y la urgencia el titular del banner («Los deptos que convienen
// como inversión se van rápido…», `OFERTA_REGISTRO.titular`). La medición de escasez del 15-oct, si da
// cifras, va a ese titular.

// 01-oct-2026: después de pagar, una sola idea —«compraste 3 análisis; empieza por estos»—. El título
// y el cuerpo se funden; «ajustada» y «ninguno» van debajo del título en lugar del cuerpo.
// 02-oct-2026: el título y «usa 1 de tus N» dicen el SALDO REAL (GUIA_SALDO, abajo), no «3» fijo: quien
// ya usó uno, o tenía saldo de antes, leía un número falso.
export const GUIA = {
  // «Publicados hoy» (hasta el 05-nov-2026) prometía de más: son avisos vistos en la semana cuya ficha Franco revisó en las
  // últimas 24 horas (guia-servidor.ts). Lo que es seguro: siguen publicados.
  cuerpo: "Deptos que siguen publicados, parecidos y cercanos al que viste. Franco los revisó con tu pie y tu plazo: estos son los mejores.",
  ajustada: "Ajustamos tu pie y tu plazo porque ninguno calzaba con esa combinación; estos son los mejores.",
  ninguno: "Ninguno conviene, ni con más plazo ni con más pie. Mejor sigue buscando en otra zona.",
  analizar: "Ver este depto",
  analizando: "Generando…",
  otroDepto: "¿Tienes otro depto en mente?",
  otroDeptoEnlace: "Analízalo con tus números ya cargados",
  registroTitulo: "Entra con el correo con que pagaste y te lo mostramos.",
  registroEnviado: (correo: string) => `Te mandamos un código a ${correo}.`,
  entrarYAnalizar: "Entrar y verlo",
  // 01-oct-2026: el aviso se despublicó entre la guía y el clic. No se descuenta nada y la guía lo reemplaza.
  despublicado: "Este aviso ya no está publicado.",
  // LO DE CADA MES (paso 6 del recorrido, 15-dic-2026, decisión de Fabrizio): «Flujo mensual» pasa a «Te sobran al mes» o «Pones al
  // mes» según el signo, con el monto a miles, sin signo y en tinta (el rótulo ya dice si sobra o se pone). Lo fija el tier VOCABULARIO.
  alMes: (flujo: number | null) => (flujo != null && flujo < 0 ? "Pones al mes" : "Te sobran al mes"),
  montoAlMes: (flujo: number) => `$${(Math.round(Math.abs(flujo) / 1000) * 1000).toLocaleString("es-CL")}`,
  veredicto: "Veredicto",
  chipComo: "Como el tuyo:",
  chipRadio: "A menos de",
  chipCombinacion: "Con pie",
  antiguedad: "Calculado con una antigüedad prudente de 25 años; los detalles usan la real si el aviso la tiene.",
  pie: "Vistos en los últimos 7 días. Los precios son los publicados; el arriendo es el que Franco estima para cada uno en su zona.",
} as const;

/** Con el saldo real de la cuenta (`null` = no se pudo leer: la frase no inventa un número). En cero, lo
 *  dice: la guía sigue, pero no promete análisis que no hay. */
export const GUIA_SALDO = {
  titulo: (n: number | null): string =>
    n == null ? "Tus créditos ya están en tu cuenta. Empieza por estos." : n <= 0 ? "Ya usaste tus créditos. Estos son los que mejor calzan contigo." : `Tienes ${n} ${n === 1 ? "crédito" : "créditos"}. Empieza por estos.`,
  /** Junto a «Analizar este». `null` en cero: no hay de dónde usar uno. */
  usaUno: (n: number | null): string | null => (n == null ? "usa 1 de tus créditos" : n <= 0 ? null : n === 1 ? "usa el último que te queda" : `usa 1 de tus ${n}`),
} as const;

/**
 * El informe que sale de un aviso publicado. «Quiero verlo» en banner desde el 17-oct-2026 (decisión de Fabrizio: es lo que
 * la persona pagó y pasaba desapercibido): «Este depto conviene con tus números.» —solo con COMPRAR,
 * quiero-verlo-estado.ts › dicesQueConviene— y «Franco te manda el aviso al correo para que lo veas.»; al tocar, «Mandando
 * el aviso…» con el indicador; después «Listo: te lo mandamos a [correo]» con el visto, o «No pudimos mandarlo.» y
 * «Reintentar».
 * «MANDÁRMELO POR CORREO» (27-oct-2026, decisión de Fabrizio): el enlace a la publicación ya va en la portada
 * (`PUBLICACION_PORTADA`), así que el botón no es la única manera de ver el aviso: es para tenerlo en el correo.
 */
export const INFORME_DE_AVISO = {
  origen: "Este análisis sale de un aviso publicado.",
  // La nota de la antigüedad supuesta (03-nov-2026, goal «la edad del edificio»): dice por qué se supuso —la ficha se leyó y
  // no trae el año, o no se pudo leer—, sin «lo más prudente». Con el año conocido, no hay nota (guia/edad-edificio.ts).
  antiguedadSupuesta: {
    "no-dice": "No sabemos la antigüedad; Franco supuso 25 años.",
    "no-leida": "No pudimos leer la antigüedad; Franco supuso 25 años.",
  } satisfies Record<SupuestaPor, string>,
  boton: "Mandármelo por correo",
  conviene: "Este depto conviene con tus números.",
  bajada: "Franco te manda el aviso al correo para que lo veas.",
  enviando: "Mandando el aviso…",
  listo: (correo: string | null) => (correo ? `Listo: te lo mandamos a ${correo}` : "Listo: te lo mandamos a tu correo"),
  /** El toque repetido (19-oct-2026): el aviso había salido antes y no se vuelve a mandar. `cuando`: «hoy», «ayer» o
   *  «el 17 de octubre»; `asunto`, el del correo, para que lo encuentre. */
  ya: (correo: string | null, cuando: string | null, asunto: string | null) =>
    `Ya te lo mandamos${cuando ? ` ${cuando}` : ""} a ${correo ?? "tu correo"}${asunto ? `, con el asunto «${asunto}»` : ""}.`,
  /** EN DOS LÍNEAS (25-oct-2026, el banner se desbordaba con un correo largo): el título, el correo abajo y, en «ya», el
   *  asunto en una tercera. Las frases enteras (`listo`, `ya`) siguen siendo las mismas, unidas. */
  partes: (tipo: "listo" | "ya", correo: string | null, cuando: string | null, asunto: string | null): { titulo: string; correo: string; cola: string | null } =>
    tipo === "listo"
      ? { titulo: "Listo: te lo mandamos a", correo: correo ?? "tu correo", cola: null }
      : { titulo: `Ya te lo mandamos${cuando ? ` ${cuando}` : ""} a`, correo: correo ?? "tu correo", cola: asunto ? `Con el asunto «${asunto}».` : null },
  despublicado: "Este aviso ya no está publicado.",
  error: "No pudimos mandarlo.",
  reintentar: "Reintentar",
} as const;

/** El enlace de la portada, junto a «Ficha del depto» (27-oct-2026, publicacion-portada.ts). `baja`: el chequeo de la
 *  ficha lo dio por despublicado; va sin enlace. */
export const PUBLICACION_PORTADA = {
  enlace: "Ver la publicación",
  baja: "Ya no está publicado",
} as const;
