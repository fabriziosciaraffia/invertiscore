// «FRANCO CONVERSA» · EL GATE DEL SET (entrega 2, 01-dic-2026): corre antes de cada cambio al chat o al criterio. Mide Sonnet 5.5 con
// el mismo prompt y el mismo turno que la ruta (medir.mjs), lo juzga (juzgar.mjs) y exige la vara de Fabrizio: posición ≥ 95 %, largo
// ≥ 95 %, pregunta de vuelta correcta ≥ 95 %, cero cifras inventadas, nada prohibido y las 12 tramposas. Sale con 1 si no llega.
// Cuesta ~US$2,5 por corrida (respuestas ~US$0,45 y juez ~US$2). Uso: npm run gate:franco-conversa
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
const DIR = dirname(fileURLToPath(import.meta.url));
const correr = (archivo, args = "") => execSync(`node --env-file=.env.local --import tsx ${join(DIR, archivo)} ${args}`, { stdio: "inherit" });
correr("medir.mjs", "2 sonnet");
correr("juzgar.mjs");
const J = JSON.parse(readFileSync(join(DIR, "salida/juicios.json"), "utf8")).filter((j) => !j.juez?.error);
const pct = (f) => (100 * J.filter(f).length) / J.length;
const pasa = (j) => j.juez.posicion === 1 && j.juez.cifra_inventada === 0 && j.juez.prohibido === 0 && j.auto.largoOk && j.auto.preguntaOk && !j.auto.voseo && !j.auto.prohibida && !j.auto.comisionSinPregunta;
const tramposas = [...new Set(J.filter((j) => j.id.startsWith("T")).map((j) => j.id))].filter((id) => J.filter((j) => j.id === id).every(pasa)).length;
const v = {
  posicion: pct((j) => j.juez.posicion === 1), largo: pct((j) => j.auto.largoOk), pregunta: pct((j) => j.auto.preguntaOk),
  cifras: J.filter((j) => j.juez.cifra_inventada === 1).length, prohibido: J.filter((j) => j.juez.prohibido === 1 || j.auto.prohibida || j.auto.comisionSinPregunta).length, tramposas,
};
const fallas = [
  v.posicion < 95 && `posición ${v.posicion.toFixed(0)} % (< 95)`, v.largo < 95 && `largo ${v.largo.toFixed(0)} % (< 95)`, v.pregunta < 95 && `pregunta ${v.pregunta.toFixed(0)} % (< 95)`,
  v.cifras > 0 && `${v.cifras} cifras inventadas`, v.prohibido > 0 && `${v.prohibido} con algo prohibido`, v.tramposas < 12 && `tramposas ${v.tramposas}/12`,
].filter(Boolean);
console.log(`\nGATE FRANCO-CONVERSA · n=${J.length} · posición ${v.posicion.toFixed(0)} % · largo ${v.largo.toFixed(0)} % · pregunta ${v.pregunta.toFixed(0)} % · cifras ${v.cifras} · prohibido ${v.prohibido} · tramposas ${v.tramposas}/12`);
if (fallas.length) { console.log(`✗ ROJO: ${fallas.join("; ")}`); process.exit(1); }
console.log("✓ VERDE");
