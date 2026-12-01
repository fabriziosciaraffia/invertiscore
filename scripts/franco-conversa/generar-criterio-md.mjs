// Genera src/lib/franco-conversa/criterio-md.ts desde criterio-de-franco.md (la función del chat lo lleva en el bundle: en Vercel no se
// lee el .md del disco). Correr después de cada cambio al criterio: el tier FRANCO-CONVERSA exige que sean idénticos.
// Uso: node scripts/franco-conversa/generar-criterio-md.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
const raiz = join(dirname(fileURLToPath(import.meta.url)), "../..");
const md = readFileSync(join(raiz, "src/lib/franco-conversa/criterio-de-franco.md"), "utf8").replace(/\r\n/g, "\n");
const ts = `// GENERADO por scripts/franco-conversa/generar-criterio-md.mjs desde criterio-de-franco.md. No editar a mano: editar el .md y regenerar.\nexport const CRITERIO_MD = ${JSON.stringify(md)};\n`;
writeFileSync(join(raiz, "src/lib/franco-conversa/criterio-md.ts"), ts);
console.log(`criterio-md.ts: ${md.length} caracteres`);
