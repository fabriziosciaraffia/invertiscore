// ─────────────────────────────────────────────────────────────────────────────
// EL LECTOR DE LA SIMULACIÓN EN LA RUTA (Franco dentro del depto, parte 2, 06-dic-2026). Haiku lee la frase y devuelve la ficha cerrada
// (prompt-sim.ts); si falla, tarda más que el plazo o devuelve algo que no calza, la respuesta es null y leen las reglas. Lo llama la ruta
// solo con una frase escrita (no los toques ni el campo guiado), detrás del tope de costo, y anota el costo.
// ─────────────────────────────────────────────────────────────────────────────
import type Anthropic from "@anthropic-ai/sdk";
import type { AnalisisInput } from "@/lib/types";
import { MODELO_LECTOR_SIM, paramsLectorSim, pedidosDeFicha, variableSim } from "./prompt-sim";
import type { PedidoSim } from "./simular";
import { PLAZO_LECTOR_MS } from "../lector";

/** Haiku 5.5, US$ por millón: entrada, salida, escritura y lectura de caché (los mismos del lector del mapa). */
const PRECIO = { in: 0.1, out: 0.5, w: 0.125, r: 0.01 };
const costo = (u: Anthropic.Usage) => ((u.input_tokens * PRECIO.in) + (u.output_tokens * PRECIO.out) + ((u.cache_creation_input_tokens ?? 0) * PRECIO.w) + ((u.cache_read_input_tokens ?? 0) * PRECIO.r)) / 1e6;

export interface LecturaSim { pedidos: PedidoSim[] | null; costoUSD: number; ms: number; motivo: "ok" | "invalida" | "tiempo" | "error" }

export async function leerSimulacion(p: { cliente: Anthropic; texto: string; input: AnalisisInput | null; plazoMs?: number }): Promise<LecturaSim> {
  const t = Date.now();
  const corte = new AbortController();
  const reloj = setTimeout(() => corte.abort(), p.plazoMs ?? PLAZO_LECTOR_MS);
  try {
    const m = await p.cliente.messages.create(paramsLectorSim(MODELO_LECTOR_SIM, variableSim({ frase: p.texto, input: p.input })) as unknown as Anthropic.MessageCreateParamsNonStreaming, { signal: corte.signal, maxRetries: 0 });
    const texto = m.content.filter((b): b is Anthropic.TextBlock => b.type === "text").map((b) => b.text).join("");
    let pedidos: PedidoSim[] | null = null;
    try { pedidos = m.stop_reason === "max_tokens" ? null : pedidosDeFicha(JSON.parse(texto)); } catch { pedidos = null; }
    return { pedidos, costoUSD: costo(m.usage), ms: Date.now() - t, motivo: pedidos ? "ok" : "invalida" };
  } catch {
    return { pedidos: null, costoUSD: 0, ms: Date.now() - t, motivo: corte.signal.aborted ? "tiempo" : "error" };
  } finally {
    clearTimeout(reloj);
  }
}
