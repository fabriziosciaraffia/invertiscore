// ─────────────────────────────────────────────────────────────────────────────
// EXAMEN DEL LECTOR · paso 3: corre el lector sobre el examen con uno o más modelos, por el contador común (tope de la corrida y del día;
// SOLO la llave de pruebas), y compara con la lectura de las reglas. Reporta por modelo: cuántas lee bien, cuántas de las que las reglas
// leen mal arregla, cuántas de las que las reglas leen bien rompe, costo por frase y tiempo de respuesta (mediana y p90).
//
// Uso: node --env-file=.env.local --import tsx scripts/eval/franco-conversa/lector/medir.ts --tope 1.5 --modelos claude-haiku-5-5,claude-sonnet-5-5 [--salida X.json] [--solo id,id]
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { abrirCorrida, llamar, clientePruebas, totalCorrida, TopeExcedido } from "../../gasto/gasto.mjs";
import { paramsLector, variableLector } from "../../../../src/lib/franco-conversa/base/prompt-lector";
import { validarFicha, type Ficha } from "../../../../src/lib/franco-conversa/base/ficha";
import { puntuar, type Esperado } from "./puntuar";

type Item = { id: string; grupo: string; frase: string; preguntaAbierta: never; franco: string[]; pantalla: string[]; perfil: Record<string, unknown>; esperado: Esperado; reglas: Ficha };
const arg = (k: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] ?? null : null; };

async function main() {
  const tope = Number(arg("--tope"));
  if (!(tope > 0)) throw new Error("falta --tope");
  const modelos = (arg("--modelos") ?? "claude-haiku-5-5").split(",");
  const solo = arg("--solo")?.split(",");
  const ex = JSON.parse(readFileSync(join(__dirname, "examen.json"), "utf8")) as { uf: number; items: Item[] };
  const items = ex.items.filter((i) => !solo || solo.includes(i.id));
  const cliente = await clientePruebas();
  const corrida = abrirCorrida({ nombre: `lector-examen`, topeUSD: tope });
  const reglasMal = new Set(items.filter((i) => puntuar(i.reglas, i.esperado, ex.uf).length).map((i) => i.id));
  console.log(`examen: ${items.length} frases · las reglas leen mal ${reglasMal.size}`);
  const salida: Record<string, unknown> = {};
  for (const modelo of modelos) {
    const res: Array<{ id: string; ms: number; usd: number; ficha: Ficha | null; fallas: string[] }> = [];
    let i = 0;
    const antes = totalCorrida(corrida.id);
    const trabajador = async () => {
      while (i < items.length) {
        const it = items[i++];
        const t = Date.now();
        try {
          const m = await llamar({ cliente, corrida, etiqueta: `lector:${modelo}:${it.id}`, params: paramsLector(modelo, variableLector(it)), intentos: 2 }) as { content: Array<{ type: string; text?: string }>; usage: Record<string, number> };
          const ms = Date.now() - t;
          let ficha: Ficha | null = null;
          try { ficha = validarFicha(JSON.parse(m.content.filter((b) => b.type === "text").map((b) => b.text).join(""))); } catch { ficha = null; }
          res.push({ id: it.id, ms, usd: 0, ficha, fallas: ficha ? puntuar(ficha, it.esperado, ex.uf) : ["ficha inválida"] });
        } catch (e) {
          if (e instanceof TopeExcedido) { console.log(`✗ ${e.message}`); i = items.length; return; }
          res.push({ id: it.id, ms: Date.now() - t, usd: 0, ficha: null, fallas: [`error ${String((e as Error)?.message ?? e).slice(0, 400)}`] });
        }
      }
    };
    await Promise.all(Array.from({ length: 6 }, trabajador));
    const gastado = totalCorrida(corrida.id) - antes;
    const bien = res.filter((r) => !r.fallas.length);
    const arregla = res.filter((r) => reglasMal.has(r.id) && !r.fallas.length).length;
    const rompe = res.filter((r) => !reglasMal.has(r.id) && r.fallas.length);
    const ms = res.map((r) => r.ms).sort((a, b) => a - b);
    const q = (p: number) => ms[Math.min(ms.length - 1, Math.floor(p * ms.length))];
    console.log(`\n${modelo}: lee bien ${bien.length}/${res.length} · arregla ${arregla} de ${reglasMal.size} que las reglas leen mal · rompe ${rompe.length} de ${res.length - [...reglasMal].filter((x) => res.some((r) => r.id === x)).length} buenas`);
    console.log(`  costo US$ ${gastado.toFixed(4)} (US$ ${(gastado / res.length).toFixed(5)} por frase) · tiempo mediana ${q(0.5)} ms, p90 ${q(0.9)} ms, máx ${ms[ms.length - 1]} ms`);
    for (const r of res.filter((x) => x.fallas.length)) console.log(`  ✗ ${r.id}${reglasMal.has(r.id) ? " (reglas mal)" : ""}: ${r.fallas.join("; ")} «${items.find((x) => x.id === r.id)!.frase.slice(0, 90)}»`);
    salida[modelo] = { gastado, res };
  }
  const out = arg("--salida");
  if (out) writeFileSync(out, JSON.stringify(salida, null, 1));
  console.log(`\ntotal de la corrida: US$ ${totalCorrida(corrida.id).toFixed(3)}`);
}
void main();
