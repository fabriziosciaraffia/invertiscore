// ─────────────────────────────────────────────────────────────────────────────
// LA REGLA DE COMPRAR EN EL SEMANAL, EL INMEDIATO, LA GUÍA E INVIERTE CON FRANCO (tanda 6, 15-dic-2026; docs/motor/regla-comprar-diseno.md
// §D, lugares 8 a 11). Funciones puras: las usan los servidores, los correos y las pantallas, y las prueba el tier REGLA-COMPRAR §18.
//
//   · LO QUE MANDA UN MENSAJE NO SE PRENDE EN «PRUEBA» (decisión de Fabrizio, 15-dic-2026): el semanal, el correo del día, el inmediato y
//     el aviso de la vigilancia de Invierte usan la regla SOLO encendida para todos (`reglaEnLosMensajesDe`). Con el interruptor en
//     «prueba», o con el candado puesto (interruptor.ts › ENCENDIDA_PARA_TODOS = false), salen exactamente como hoy, también para las
//     cuentas de prueba: ningún correo sale a nadie con la regla nueva.
//   · LA MARCA (`regla`): con qué regla salió cada depto del semanal, del inmediato y de la guía. Lo guardado antes de la marca no la
//     tiene y se lee como regla vieja (`reglaDeLoGuardado`), para que el cobro de la tanda 7 compare nivel con nivel o veredicto con
//     veredicto, nunca uno contra otro.
//   · EL NIVEL COMO VEREDICTO para elegir: Comprar es «COMPRAR»; un Ajustar entra como «AJUSTA SUPUESTOS» solo con precio objetivo, o sea
//     con una rebaja de 15 % o menos; sobre 15 %, o «No conviene», no entra («BUSCAR OTRA»).
// ─────────────────────────────────────────────────────────────────────────────
import type { NivelActivo } from "@/lib/activo/regla-activo";
import type { Veredicto } from "@/lib/types";
import type { EstadoRegla } from "./interruptor";
import { cifraMesRegla, etiquetaRegla, precioObjetivoUF, REBAJA_MAX_OBJETIVO_PCT, REGLA_TARJETA_COPY } from "./tarjeta";

/** Con qué regla salió un depto: «activo» (la regla nueva) o «motor» (el veredicto del motor, la de antes). */
export type ReglaMarca = "activo" | "motor";

/** La marca que guarda cada depto de un correo o de una guía. `nivel` y `rebajaPct` solo con la regla nueva. */
export interface MarcaRegla {
  regla?: ReglaMarca;
  nivel?: NivelActivo | null;
  rebajaPct?: number | null;
  /** Solo en pantalla (corrección de la tanda 6, decisión de Fabrizio, 15-dic-2026): un depto de la selección ya armada que hoy no es
   *  Comprar ni Ajustar hasta 15 %. Se muestra «Ya no conviene», sin puntaje y sin botón para abrirlo; no se reemplaza. Nunca se guarda. */
  yaNoConviene?: boolean;
}

/** El rótulo de un depto de la selección que hoy ya no conviene. */
export const YA_NO_CONVIENE = "Ya no conviene";

/** Lo guardado sin marca (antes de la tanda 6) es de la regla vieja. */
export const reglaDeLoGuardado = (x: object | null | undefined): ReglaMarca => ((x as { regla?: unknown } | null | undefined)?.regla === "activo" ? "activo" : "motor");

/** Si los MENSAJES (correos y avisos) usan la regla nueva: solo encendida para todos y sin el candado. «prueba» no basta: con ella, los
 *  mensajes salen como hoy, también a las cuentas de prueba. */
export const reglaEnLosMensajesDe = (estado: EstadoRegla, encendidaParaTodos: boolean): boolean => encendidaParaTodos && estado === "encendida";

/** Un Ajustar con precio objetivo: rebaja mayor que 0 y de 15 % o menos (la misma condición que «Conviene desde UF X»). */
export const ajustarConObjetivo = (nivel: unknown, rebajaPct: number | null | undefined): boolean =>
  nivel === "Ajustar" && rebajaPct != null && Number.isFinite(rebajaPct) && rebajaPct > 0 && rebajaPct <= REBAJA_MAX_OBJETIVO_PCT;

/** El nivel de la noche como el veredicto con que se elige: Comprar, Ajustar con precio objetivo, y lo demás no entra. null sin nivel. */
export function veredictoParaElegir(nivel: unknown, rebajaPct: number | null | undefined): Veredicto | null {
  if (nivel === "Comprar") return "COMPRAR";
  if (nivel === "Ajustar") return ajustarConObjetivo(nivel, rebajaPct) ? "AJUSTA SUPUESTOS" : "BUSCAR OTRA";
  if (nivel === "No conviene") return "BUSCAR OTRA";
  return null;
}

/** El rango con que se ordena con la regla: primero el nivel (Comprar antes que Ajustar), después el puntaje de hoy, sin mostrarlo. */
export const rangoNivel = (v: string | null | undefined): number => (v === "COMPRAR" ? 0 : v === "AJUSTA SUPUESTOS" ? 1 : 2);

/** Lo que dice un depto con la regla, igual que la tarjeta del mapa: la etiqueta sin puntaje, «Pones al mes $X» (sin signo, a miles,
 *  nunca en rojo) o «Te sobran al mes +$X», y en un Ajustar con precio objetivo, «Conviene desde UF X» (en ciruela donde se dibuja). */
export interface LineaRegla {
  etiqueta: string;
  mes: { etiqueta: string; texto: string } | null;
  convieneDesde: string | null;
}
export function lineaRegla(d: { veredicto: string | null; flujo: number | null; precioUF: number; rebajaPct?: number | null; yaNoConviene?: boolean }): LineaRegla {
  if (d.yaNoConviene === true) return { etiqueta: YA_NO_CONVIENE, mes: null, convieneDesde: null };
  const c = cifraMesRegla(d.flujo);
  const objetivo = d.veredicto === "AJUSTA SUPUESTOS" ? precioObjetivoUF(d.precioUF, d.rebajaPct) : null;
  return {
    etiqueta: etiquetaRegla(d.veredicto) ?? "—",
    mes: c ? { etiqueta: c.etiqueta, texto: c.texto } : null,
    convieneDesde: objetivo != null ? REGLA_TARJETA_COPY.convieneDesde(objetivo) : null,
  };
}

/** LA SELECCIÓN YA ARMADA, CON EL NIVEL DE HOY (tanda 6, punto 5 de Fabrizio, 15-dic-2026): para la persona con la regla, cada depto de
 *  la selección que ya está en el inicio (o en /semanal) se muestra con su nivel de hoy, sin puntaje: un Comprar como «Comprar», un
 *  Ajustar con precio objetivo como «Ajustar» con su «Conviene desde UF X». Lo guardado no cambia (el cobro lee el ítem del correo).
 *  Un depto que hoy no es ninguno de los dos (corrección de la tanda 6, decisión de Fabrizio, 15-dic-2026) se marca «Ya no conviene»: sin
 *  puntaje, sin la cifra del mes y sin botón para abrirlo (`yaNoConviene`). No se reemplaza. Sin nivel de hoy, queda como se guardó. */
export function itemConNivelDeHoy<T extends { veredicto: string | null; score: number | null } & MarcaRegla>(it: T, n: { nivel: NivelActivo; rebajaPct: number | null } | undefined): T {
  if (!n) return it;
  const v = veredictoParaElegir(n.nivel, n.rebajaPct);
  if (v !== "COMPRAR" && v !== "AJUSTA SUPUESTOS") return { ...it, veredicto: "BUSCAR OTRA", score: null, regla: "activo", nivel: n.nivel, rebajaPct: n.rebajaPct, yaNoConviene: true };
  return { ...it, veredicto: v, score: null, regla: "activo", nivel: n.nivel, rebajaPct: n.rebajaPct };
}

// ── EL ASUNTO, EL TITULAR Y EL CUERPO DE LOS CORREOS CON LA REGLA (corrección de la tanda 6, revisión de Claude, 15-dic-2026) ──────────
// Un correo no dice «N que te convienen» si trae Ajustar: los Comprar «te convienen», los Ajustar son «para negociar», con singular y
// plural. Solo para un correo con la marca «activo»; los de hoy no pasan por acá.

/** Cuántos Comprar y cuántos Ajustar trae un correo con la regla. */
export function cuentaRegla(deptos: ReadonlyArray<{ veredicto?: string | null }>): { comprar: number; ajustar: number } {
  // (yaNoConviene es solo de pantalla y su veredicto es BUSCAR OTRA: no cuenta ni como Comprar ni como Ajustar.)
  let comprar = 0, ajustar = 0;
  for (const d of deptos) { if (d.veredicto === "COMPRAR") comprar++; else if (d.veredicto === "AJUSTA SUPUESTOS") ajustar++; }
  return { comprar, ajustar };
}

/** ¿El correo salió con la regla nueva? (todos sus deptos llevan la misma marca). */
export const correoConRegla = (deptos: ReadonlyArray<object>): boolean => deptos.some((d) => reglaDeLoGuardado(d) === "activo");

/** «2 que te convienen y 1 para negociar», «1 que te conviene», «3 para negociar». */
export function fraseRegla(c: { comprar: number; ajustar: number }): string {
  const conv = c.comprar === 1 ? "1 que te conviene" : `${c.comprar} que te convienen`;
  const neg = `${c.ajustar} para negociar`;
  if (c.comprar > 0 && c.ajustar > 0) return `${conv} y ${neg}`;
  return c.ajustar > 0 ? neg : conv;
}

/** El asunto y el titular del semanal con la regla: «Encontré 3 que te convienen», «Encontré 2 que te convienen y 1 para negociar»,
 *  «Encontré 1 para negociar». */
export const asuntoRegla = (c: { comprar: number; ajustar: number }): string => `Encontré ${fraseRegla(c)}`;

/** El del inmediato: el verbo concuerda con el PRIMER número de la frase (ajuste a de la tanda 6, 15-dic-2026): «Apareció 1 que te
 *  conviene», «Apareció 1 que te conviene y 3 para negociar», «Aparecieron 2 que te convienen y 1 para negociar», «Apareció 1 para
 *  negociar», «Aparecieron 3 para negociar». */
export const asuntoInmediatoRegla = (c: { comprar: number; ajustar: number }): string =>
  `${(c.comprar > 0 ? c.comprar : c.ajustar) === 1 ? "Apareció" : "Aparecieron"} ${fraseRegla(c)}`;

/** La frase del cuerpo, con la misma regla: «Esta semana, entre los deptos publicados como los que buscas —…—, encontré 2 que te
 *  convienen y 1 para negociar.» `cuando`: «Esta semana», «Hoy» (el del día) o «Desde ayer» (el inmediato). */
export const introRegla = (c: { comprar: number; ajustar: number }, busca: string, cuando = "Esta semana"): string =>
  `${cuando}, entre los deptos publicados como los que buscas —${busca}—, encontré ${fraseRegla(c)}.`;
