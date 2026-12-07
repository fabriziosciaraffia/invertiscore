// ─────────────────────────────────────────────────────────────────────────────
// EL LECTOR DE LA SIMULACIÓN (Franco dentro del depto, parte 2, 06-dic-2026). La frase escrita dentro de un depto pasa por Haiku con una
// ficha CERRADA: qué cambia y a cuánto. El modelo no calcula, no valida ni redacta: lee. El código valida los rangos (simular.ts ›
// casoRaro), corre el motor y la plantilla escribe. Si el modelo falla o tarda, leen las reglas (simular.ts › leerPedidos). Módulo PURO.
// ─────────────────────────────────────────────────────────────────────────────
import type { AnalisisInput } from "@/lib/types";
import { pedidoValido, type PedidoSim } from "./simular";

export const MODELO_LECTOR_SIM = "claude-haiku-5-5";
export const QUE_CAMBIA = ["pie", "pie_sin_cifra", "precio", "rebaja", "plazo", "tasa", "subsidio", "arriendo", "original"] as const;

export const ESQUEMA_SIM = {
  type: "object",
  additionalProperties: false,
  required: ["cambios"],
  properties: {
    cambios: {
      type: "array",
      items: {
        type: "object", additionalProperties: false, required: ["que", "modo", "valor", "unidad", "preaprobada"],
        properties: {
          que: { type: "string", enum: [...QUE_CAMBIA] },
          modo: { anyOf: [{ type: "string", enum: ["total", "mas", "menos"] }, { type: "null" }] },
          valor: { anyOf: [{ type: "number" }, { type: "null" }] },
          unidad: { anyOf: [{ type: "string", enum: ["uf", "pesos", "pct", "anios"] }, { type: "null" }] },
          preaprobada: { type: "boolean" },
        },
      },
    },
  },
} as const;

export const REGLAS_LECTOR_SIM = `Lees UNA frase que una persona le escribió a Franco mientras mira el informe de un depto para invertir, y devuelves en JSON qué quiere simular. No respondes a la persona ni calculas nada: solo dices qué cambia y a cuánto, tal como lo dijo.

Qué puede cambiar («que»):
- "pie": el pie, con cifra. «modo»: "mas" si suma («UF 200 más de pie», «si pongo 10 millones más»), "menos" si resta, "total" si dice el pie entero («con pie de UF 900», «con 30 % de pie»). «unidad»: "uf", "pesos" o "pct". Montos en pesos, enteros: «10 millones» = 10000000, «900 mil» = 900000.
- "pie_sin_cifra": quiere probar otro pie pero no dice cuánto («¿y si pongo más pie?»).
- "precio": un precio de compra en UF («si lo compro en UF 2.300»): «modo» "total», «unidad» "uf".
- "rebaja": un descuento sobre el precio («si me bajan 5 %», «con 3 % de rebaja»): «valor» el %, «unidad» "pct".
- "plazo": los años del crédito («a 20 años»): «unidad» "anios". La edad de la persona («tengo 40 años») NO es plazo.
- "tasa": la tasa del crédito en % («con tasa 4 %»). «preaprobada» = true solo si dice que un banco se la preaprobó o se la ofreció.
- "subsidio": el subsidio a la tasa.
- "arriendo": otro arriendo mensual, como el pie. «modo»: "total" si dice el arriendo entero («si lo arriendo en 900 mil», «si baja a 600 mil»), "mas" si sube («en 100 mil más», «en 10 % más»), "menos" si baja («si el arriendo baja 5 %»). «unidad»: "pesos" o "pct".
- "original": quiere volver a las cifras del informe («vuelve al original», «deshaz los cambios»).

Puede haber más de un cambio («con 30 % de pie a 20 años» son dos). Si la frase no pide simular nada (pregunta otra cosa del depto, compara, saluda), «cambios» va vacío. «preaprobada» es false salvo en una tasa preaprobada. Los campos que no aplican van en null.`;

/** Lo que el modelo recibe: la frase y las cifras de hoy del informe (para leer «200 más» sobre lo que corresponde). */
export function variableSim(p: { frase: string; input: Pick<AnalisisInput, "precio" | "piePct" | "plazoCredito" | "tasaInteres" | "arriendo"> | null }): string {
  const i = p.input;
  const datos = i ? `Cifras de hoy del informe: precio UF ${Math.round(i.precio)}, pie ${Math.round(i.piePct)} %, plazo ${i.plazoCredito} años, tasa ${i.tasaInteres} %, arriendo $${Math.round(i.arriendo)}.` : "Sin cifras del informe.";
  return `${datos}\nFrase: «${p.frase.replace(/[«»]/g, "\"")}»`;
}

export function paramsLectorSim(modelo: string, variable: string) {
  return {
    model: modelo, max_tokens: 300,
    thinking: modelo.includes("haiku") ? { type: "disabled" } : { type: "between_tools" },
    output_config: { format: { type: "json_schema", schema: ESQUEMA_SIM } },
    system: [{ type: "text", text: REGLAS_LECTOR_SIM, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: variable }],
  };
}

/** LA FICHA, EN PEDIDOS. Lo que no calza con la ficha cerrada se descarta (null = la ficha no sirve: leen las reglas). */
export function pedidosDeFicha(x: unknown): PedidoSim[] | null {
  if (!x || typeof x !== "object" || !Array.isArray((x as { cambios?: unknown }).cambios)) return null;
  const out: PedidoSim[] = [];
  for (const c of (x as { cambios: unknown[] }).cambios.slice(0, 6)) {
    if (!c || typeof c !== "object") return null;
    const o = c as { que?: unknown; modo?: unknown; valor?: unknown; unidad?: unknown; preaprobada?: unknown };
    const v = typeof o.valor === "number" && Number.isFinite(o.valor) ? o.valor : null;
    let p: unknown = null;
    switch (o.que) {
      case "pie": p = v != null ? { k: "pie", modo: o.modo ?? "total", valor: v, forma: o.unidad } : null; break;
      case "pie_sin_cifra": p = { k: "pie_sin_cifra" }; break;
      case "precio": p = v != null ? { k: "precio", modo: "total", uf: v } : null; break;
      case "rebaja": p = v != null ? { k: "precio", modo: "rebaja", pct: v } : null; break;
      case "plazo": p = v != null ? { k: "plazo", anios: Math.round(v) } : null; break;
      case "tasa": p = v != null ? { k: "tasa", pct: v, pre: o.preaprobada === true } : null; break;
      case "subsidio": p = { k: "subsidio" }; break;
      case "arriendo": p = v != null ? { k: "arriendo", modo: o.modo ?? "total", valor: v, forma: o.unidad === "pct" ? "pct" : "pesos" } : null; break;
      case "original": p = { k: "original" }; break;
      default: return null;
    }
    const ok = pedidoValido(p);
    if (ok) out.push(ok);
  }
  return out;
}
