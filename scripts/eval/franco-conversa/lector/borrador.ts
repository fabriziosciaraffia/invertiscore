// EXAMEN DEL LECTOR · paso 2: la lectura de las reglas, como ficha, para cada frase elegida (borrador de la ficha esperada, que se corrige
// a mano). Sin modelo. Uso: node --import tsx scripts/eval/franco-conversa/lector/borrador.ts <examen-crudo.json> <seleccion.json> <salida.json>
import { readFileSync, writeFileSync } from "node:fs";
import { fichaDeClasificacion } from "../../../../src/lib/franco-conversa/base/ficha";
import type { Clasificacion } from "../../../../src/lib/franco-conversa/base/clasificar";

const [crudo, sel, salida] = process.argv.slice(2);
const ex = JSON.parse(readFileSync(crudo, "utf8")) as { uf: number; items: Array<{ id: string; frase: string; reglas: Clasificacion } & Record<string, unknown>> };
const s = JSON.parse(readFileSync(sel, "utf8")) as { mal: string[]; bien: string[] };
const grupo = new Map<string, string>([...s.mal.map((i) => [i, "mal"] as const), ...s.bien.map((i) => [i, "bien"] as const)]);
const items = ex.items.filter((i) => grupo.has(i.id)).map((i) => ({ ...i, grupo: grupo.get(i.id), fichaReglas: fichaDeClasificacion(i.reglas, i.frase) }));
writeFileSync(salida, JSON.stringify({ uf: ex.uf, items }, null, 1));
console.log(`${items.length} frases`);
