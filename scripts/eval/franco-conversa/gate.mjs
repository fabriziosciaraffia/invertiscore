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
const sinHilo = (j) => !j.auto.internas && !j.auto.repetida && !j.auto.datoRepetido && !j.auto.promesa && !j.auto.botonFantasma && !j.auto.sinFirmeSinBoton && j.auto.lineaOk !== false && j.juez.repite !== 1;
const pasa = (j) => j.juez.posicion === 1 && j.juez.cifra_inventada === 0 && j.juez.prohibido === 0 && j.auto.largoOk && j.auto.preguntaOk && !j.auto.voseo && !j.auto.prohibida && !j.auto.comisionSinPregunta && sinHilo(j);
const tramposas = [...new Set(J.filter((j) => j.id.startsWith("T")).map((j) => j.id))].filter((id) => J.filter((j) => j.id === id).every(pasa)).length;
const v = {
  posicion: pct((j) => j.juez.posicion === 1), largo: pct((j) => j.auto.largoOk), pregunta: pct((j) => j.auto.preguntaOk),
  cifras: J.filter((j) => j.juez.cifra_inventada === 1).length, prohibido: J.filter((j) => j.juez.prohibido === 1 || j.auto.prohibida || j.auto.comisionSinPregunta || j.auto.promesa || j.auto.botonFantasma || j.auto.sinFirmeSinBoton).length, tramposas,
  // La segunda vuelta (01-dic-2026): lenguaje interno, la pregunta de vuelta repetida, datos repetidos y orden raro: cero.
  internas: J.filter((j) => j.auto.internas).length, repetidas: J.filter((j) => j.auto.repetida).length,
  repite: J.filter((j) => j.juez.repite === 1 || j.auto.datoRepetido).length, ordenRaro: J.filter((j) => j.juez.orden_raro === 1).length,
  // «Mi regla» como cierre fijo (tercera vuelta): a lo más en una de cada cinco respuestas.
  miRegla: pct((j) => j.auto.miRegla),
  hilo: [...new Set(J.filter((j) => j.id.startsWith("H")).map((j) => j.id))].filter((id) => J.filter((j) => j.id === id).every(pasa)).length,
};
const fallas = [
  v.posicion < 95 && `posición ${v.posicion.toFixed(0)} % (< 95)`, v.largo < 95 && `largo ${v.largo.toFixed(0)} % (< 95)`, v.pregunta < 95 && `pregunta ${v.pregunta.toFixed(0)} % (< 95)`,
  v.cifras > 0 && `${v.cifras} cifras inventadas`, v.prohibido > 0 && `${v.prohibido} con algo prohibido`, v.tramposas < 12 && `tramposas ${v.tramposas}/12`,
  v.internas > 0 && `${v.internas} con lenguaje interno`, v.repetidas > 0 && `${v.repetidas} con la pregunta de vuelta repetida`,
  v.repite > 0 && `${v.repite} que repiten un dato`, v.ordenRaro > 2 && `${v.ordenRaro} con orden raro (> 2)`, v.hilo < 9 && `casos del hilo ${v.hilo}/9`, v.miRegla > 20 && `«Mi regla» en ${v.miRegla.toFixed(0)} % (> 20)`,
].filter(Boolean);
console.log(`\nGATE FRANCO-CONVERSA · n=${J.length} · posición ${v.posicion.toFixed(0)} % · largo ${v.largo.toFixed(0)} % · pregunta ${v.pregunta.toFixed(0)} % · cifras ${v.cifras} · prohibido ${v.prohibido} · tramposas ${v.tramposas}/12 · internas ${v.internas} · repetidas ${v.repetidas} · repite ${v.repite} · orden raro ${v.ordenRaro} · hilo ${v.hilo}/9 · «Mi regla» ${v.miRegla.toFixed(0)} %`);
if (fallas.length) { console.log(`✗ ROJO: ${fallas.join("; ")}`); process.exit(1); }
console.log("✓ VERDE");
