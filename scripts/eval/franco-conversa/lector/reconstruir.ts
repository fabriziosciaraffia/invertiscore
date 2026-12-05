// ─────────────────────────────────────────────────────────────────────────────
// EXAMEN DEL LECTOR · paso 1 (05-dic-2026, encargo «el modelo lee cada frase escrita, el código decide»). Reconstruye, SIN LLAMAR A
// NINGÚN MODELO, el contexto de cada frase escrita por las personas simuladas en las rondas guardadas: la última pregunta abierta y los
// datos anotados (volviendo a pasar la conversación por `decidir`), lo último que dijo Franco y lo que había en pantalla (de las líneas
// guardadas), y lo que hoy lee el código con sus reglas (`clasificar`). Las dudas no se contestan: el estado sigue igual que en la ruta.
//
// Uso: node --env-file=.env.local --require ./scripts/eval/franco-conversa/sin-cache-next.cjs --import tsx \
//        scripts/eval/franco-conversa/lector/reconstruir.ts <carpeta de la corrida> <salida.json>
// ─────────────────────────────────────────────────────────────────────────────
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createServiceClient } from "../../../../src/lib/supabase/service";
import { decidir, deptosEnPantalla, type Ctx } from "../../../../src/lib/franco-conversa/base/decidir";
import { clasificar } from "../../../../src/lib/franco-conversa/base/clasificar";
import { estadoInicial, type EstadoConversacion, type Evento } from "../../../../src/lib/franco-conversa/base/estado";
import { ctxConversacion } from "../../../../src/lib/franco-conversa/conversar-servidor";
import { universoRapido } from "../../../../src/lib/franco-conversa/datos-servidor";

type Linea = { quien: "persona" | "franco" | "pantalla"; texto: string; turno: number };

async function main() {
  const [dir, salida] = process.argv.slice(2);
  if (!dir || !salida) throw new Error("uso: reconstruir.ts <carpeta> <salida.json>");
  await universoRapido();
  const ctx0: Ctx = { ...(await ctxConversacion(createServiceClient() as never)), creditos: null };
  const items: unknown[] = [];
  const archivos = readdirSync(join(dir, "conversaciones")).filter((f) => /-r[1-6]\.json$/.test(f)).sort();
  for (const f of archivos) {
    const j = JSON.parse(readFileSync(join(dir, "conversaciones", f), "utf8")) as { persona: { id: string }; lineas: Linea[] };
    const ronda = Number(f.match(/-r(\d)\.json$/)![1]);
    let e: EstadoConversacion | null = null;
    const paso = (ev: Evento) => { const r = decidir(e ?? estadoInicial(), ev, ctx0); e = r.estado; return r; };
    for (const l of j.lineas) {
      if (l.quien !== "persona") continue;
      if (l.texto.startsWith("(se va")) break;
      if (l.texto.startsWith("(se queda")) { if (e) paso({ tipo: "quieto", s: 60 }); continue; }
      const toque = l.texto.match(/^\[toca «(.+)»\]$/);
      if (toque) {
        if (!e && toque[1] === "Empezar") { paso({ tipo: "empezar" }); continue; }
        const op = (e as EstadoConversacion | null)?.opciones.find((o) => o.texto === toque[1]);
        if (op) paso({ tipo: "toca", id: op.id });
        continue;
      }
      const est: EstadoConversacion = e ?? estadoInicial();
      const previas = j.lineas.filter((x) => x.turno === l.turno - 1);
      const franco = previas.filter((x) => x.quien === "franco").map((x) => x.texto);
      const pantalla = previas.filter((x) => x.quien === "pantalla").map((x) => x.texto);
      const reglas = clasificar(l.texto, est, ctx0.uf, deptosEnPantalla(est, ctx0));
      items.push({
        id: `${j.persona.id}-r${ronda}-t${l.turno}`, persona: j.persona.id, ronda, turno: l.turno, frase: l.texto,
        preguntaAbierta: est.preguntaAbierta, franco, pantalla,
        perfil: Object.fromEntries(Object.entries(est.perfil).map(([k, v]) => [k, v?.valor])),
        lugar: est.mirando.lugar?.nombre ?? null, filtro: est.mirando.filtro, cifras: est.cifras ?? [], ultimoDato: est.ultimoDato,
        reglas,
      });
      paso({ tipo: "dice", texto: l.texto });
    }
  }
  writeFileSync(salida, JSON.stringify({ uf: ctx0.uf, items }, null, 1));
  console.log(`${items.length} frases de ${archivos.length} conversaciones · UF ${ctx0.uf}`);
}
void main();
