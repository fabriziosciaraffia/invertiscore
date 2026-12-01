import { FLOW_PRODUCTS } from "@/lib/flow-products";

const miles = (n: number) => Math.round(n).toLocaleString("es-CL");

/** LOS PRECIOS VIGENTES (paseo de Franco en celular, 01-dic-2026): el criterio dice que el precio del detalle «lo toma del sistema», y
 *  la medición se lo daba, pero el chat de verdad no: a «¿Cuánto cuesta ver el detalle?» respondía «no tengo una respuesta firme».
 *  Sale de los montos que se cobran (flow-products), no de un texto aparte. Dice «créditos» y «ver un depto», nunca «análisis»
 *  (decisión de Fabrizio, 01-dic-2026). */
export function lineaPreciosVigentes(): string {
  const s = FLOW_PRODUCTS.single, t = FLOW_PRODUCTS.tres_analisis, p = FLOW_PRODUCTS.plan10_mensual;
  return `- precios_vigentes: ver un depto completo usa 1 crédito; un crédito suelto cuesta $${miles(s.amount)}, tres créditos $${miles(t.amount)}, y el Plan Franco $${miles(p.amount)} al mes con ${p.capacity} créditos.`;
}
