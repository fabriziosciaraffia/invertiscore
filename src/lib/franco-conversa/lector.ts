// ─────────────────────────────────────────────────────────────────────────────
// EL LECTOR EN LA RUTA (05-dic-2026, encargo de Fabrizio «el modelo lee cada frase escrita, el código decide»). Toda frase escrita pasa por
// Haiku 5.5, que devuelve la ficha cerrada; si el modelo falla, tarda más que el plazo o devuelve algo que no calza con el esquema, la
// respuesta es null y leen las reglas de siempre. Los toques y los montos del campo guiado no pasan por acá. Examen y medición:
// scripts/eval/franco-conversa/lector/ (FASE 0: 137 de 145 frases bien contra 125 de las reglas; mediana 0,94 s; US$ 0,00013 por frase).
// ─────────────────────────────────────────────────────────────────────────────
import type Anthropic from "@anthropic-ai/sdk";
import type { Ctx } from "./base/decidir";
import { deptosEnPantalla } from "./base/decidir";
import type { EstadoConversacion } from "./base/estado";
import { validarFicha, type Ficha } from "./base/ficha";
import { MODELO_LECTOR, paramsLector, perfilDelEstado, variableLector } from "./base/prompt-lector";

/** Haiku 5.5, US$ por millón: entrada, salida, escritura y lectura de caché. */
const PRECIO = { in: 0.1, out: 0.5, w: 0.125, r: 0.01 };
const costo = (u: Anthropic.Usage) => ((u.input_tokens * PRECIO.in) + (u.output_tokens * PRECIO.out) + ((u.cache_creation_input_tokens ?? 0) * PRECIO.w) + ((u.cache_read_input_tokens ?? 0) * PRECIO.r)) / 1e6;
/** El plazo del lector: pasado esto, leen las reglas (el texto visible tiene que salir antes de 2,5 s; p90 medido 1,2 s). */
export const PLAZO_LECTOR_MS = 1_800;

/** Lo que la persona tiene en pantalla, en palabras: los deptos numerados (por su nombre) y los botones. */
export function pantallaDe(e: EstadoConversacion, ctx: Ctx): string[] {
  const nombres = new Map(deptosEnPantalla(e, ctx).map((d) => [d.id, d.nombres.join(" / ")]));
  const out: string[] = [];
  if (e.mirando.tres.length) out.push(`Los 3 deptos numerados: ${e.mirando.tres.map((id, i) => `${i + 1}) ${nombres.get(id) ?? "depto"}`).join("; ")}.`);
  if (e.mirando.deptoAbierto && !e.mirando.tres.includes(e.mirando.deptoAbierto)) out.push(`Depto abierto: ${nombres.get(e.mirando.deptoAbierto) ?? "un depto"}.`);
  if (e.mirando.lugar) out.push(`El mapa muestra ${e.mirando.lugar.nombre}${e.mirando.filtro.dormitorios?.length ? `, ${e.mirando.filtro.dormitorios.join(" o ")} dormitorios` : ""}.`);
  if (e.opciones.length) out.push(`Botones: ${e.opciones.map((o) => `«${o.texto}»`).join(", ")}.`);
  return out;
}

export interface Lectura { ficha: Ficha | null; costoUSD: number; ms: number; motivo: "ok" | "invalida" | "tiempo" | "error" }

export async function leerFrase(p: { cliente: Anthropic; texto: string; e: EstadoConversacion; ctx: Ctx; ultimoFranco: string[]; plazoMs?: number }): Promise<Lectura> {
  const t = Date.now();
  const corte = new AbortController();
  const reloj = setTimeout(() => corte.abort(), p.plazoMs ?? PLAZO_LECTOR_MS);
  try {
    const variable = variableLector({ frase: p.texto, preguntaAbierta: p.e.preguntaAbierta, franco: p.ultimoFranco, pantalla: pantallaDe(p.e, p.ctx), perfil: perfilDelEstado(p.e) });
    const m = await p.cliente.messages.create(paramsLector(MODELO_LECTOR, variable) as unknown as Anthropic.MessageCreateParamsNonStreaming, { signal: corte.signal, maxRetries: 0 });
    const texto = m.content.filter((b): b is Anthropic.TextBlock => b.type === "text").map((b) => b.text).join("");
    let ficha: Ficha | null = null;
    try { ficha = m.stop_reason === "max_tokens" ? null : validarFicha(JSON.parse(texto)); } catch { ficha = null; }
    return { ficha, costoUSD: costo(m.usage), ms: Date.now() - t, motivo: ficha ? "ok" : "invalida" };
  } catch {
    return { ficha: null, costoUSD: 0, ms: Date.now() - t, motivo: corte.signal.aborted ? "tiempo" : "error" };
  } finally {
    clearTimeout(reloj);
  }
}
