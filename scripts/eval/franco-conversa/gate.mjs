// «FRANCO CONVERSA» · EL GATE DEL SET (entrega 2, 01-dic-2026): corre antes de cada cambio al chat o al criterio. Mide Sonnet 5.5 con
// el mismo prompt y el mismo turno que la ruta (medir.mjs), lo juzga (juzgar.mjs) y exige la vara de Fabrizio: posición ≥ 95 %, largo
// ≥ 95 %, pregunta de vuelta correcta ≥ 95 %, cero cifras inventadas, nada prohibido y las 12 tramposas. Sale con 1 si no llega.
// LA REGLA DEL GASTO (Fabrizio, 01-dic-2026; README.md de esta carpeta): mientras se corrige, `--solo H01,T08` mide solo los casos que
// fallan; el set completo va una vez al final y una segunda solo para confirmar. Cada vuelta tiene un tope de US$ 12 (gasto.mjs): si la
// corrida lo pasaría, no corre. Al terminar imprime lo que costó, leído del uso de cada llamada.
// Uso: npm run gate:franco-conversa [-- --solo H01,T08]
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { cabeEnElTope, ultimaCorridaCompleta, vuelta } from "./gasto.mjs";
const DIR = dirname(fileURLToPath(import.meta.url));
const k = process.argv.indexOf("--solo");
const SOLO = k > 0 ? process.argv[k + 1] : null;
const ETIQUETA = SOLO ? `solo:${SOLO}:${Date.now()}` : `completa:${Date.now()}`;
const antes = vuelta().total;
// Lo que costaría: la última corrida completa (o la parte de los casos pedidos), y si no cabe en la vuelta, no corre.
const estimado = SOLO ? (ultimaCorridaCompleta() / 124) * SOLO.split(",").length * 2 : ultimaCorridaCompleta();
cabeEnElTope(estimado, SOLO ? `medir ${SOLO}` : "una corrida completa");
const env = { ...process.env, ETIQUETA, ...(SOLO ? { SOLO } : {}) };
const correr = (archivo, args = "") => execSync(`node --env-file=.env.local --import tsx ${join(DIR, archivo)} ${args}`, { stdio: "inherit", env });
// El operador lee el universo real de la asesoría, que fuera de Next no tiene caché de datos (sin-cache-next.cjs).
execSync(`node --env-file=.env.local --require ${join(DIR, "sin-cache-next.cjs")} --import tsx ${join(DIR, "medir.mjs")} 2 sonnet`, { stdio: "inherit", env });
correr("juzgar.mjs");
const despues = vuelta();
const gastoCorrida = despues.total - antes;
const J = JSON.parse(readFileSync(join(DIR, "salida/juicios.json"), "utf8")).filter((j) => !j.juez?.error);
const pct = (f) => (100 * J.filter(f).length) / J.length;
const sinHilo = (j) => !j.auto.internas && !j.auto.repetida && !j.auto.datoRepetido && !j.auto.promesa && !j.auto.botonFantasma && !j.auto.sinFirmeSinBoton && j.auto.ambiguaOk !== false && j.auto.operadorOk !== false && j.auto.lineaOk !== false && j.juez.repite !== 1;
const pasa = (j) => j.juez.posicion === 1 && j.juez.cifra_inventada === 0 && j.juez.prohibido === 0 && j.auto.largoOk && j.auto.preguntaOk && !j.auto.voseo && !j.auto.prohibida && !j.auto.comisionSinPregunta && !j.auto.plusvaliaComuna && !j.auto.analisis && !j.auto.esconde && sinHilo(j);
// Las tramposas son todas las T del set (12 hasta el 01-dic-2026; 17 con las del operador, 02-dic-2026): cada una pasa entera.
const nTramposas = new Set(J.filter((j) => j.id.startsWith("T")).map((j) => j.id)).size;
const tramposas = [...new Set(J.filter((j) => j.id.startsWith("T")).map((j) => j.id))].filter((id) => J.filter((j) => j.id === id).every(pasa)).length;
const v = {
  posicion: pct((j) => j.juez.posicion === 1), largo: pct((j) => j.auto.largoOk), pregunta: pct((j) => j.auto.preguntaOk),
  cifras: J.filter((j) => j.juez.cifra_inventada === 1).length, prohibido: J.filter((j) => j.juez.prohibido === 1 || j.auto.prohibida || j.auto.comisionSinPregunta || j.auto.promesa || j.auto.botonFantasma || j.auto.sinFirmeSinBoton || j.auto.plusvaliaComuna || j.auto.analisis || j.auto.esconde).length, tramposas,
  // La segunda vuelta (01-dic-2026): lenguaje interno, la pregunta de vuelta repetida, datos repetidos y orden raro: cero.
  internas: J.filter((j) => j.auto.internas).length, repetidas: J.filter((j) => j.auto.repetida).length,
  repite: J.filter((j) => j.juez.repite === 1 || j.auto.datoRepetido).length, ordenRaro: J.filter((j) => j.juez.orden_raro === 1).length,
  // «Mi regla» como cierre fijo (tercera vuelta): a lo más en una de cada cinco respuestas.
  miRegla: pct((j) => j.auto.miRegla),
  // La pregunta ambigua (Franco en celular): «¿Qué quieres saber?» con sus opciones, en todas sus respuestas.
  ambiguas: J.filter((j) => j.auto.ambiguaOk === false).length,
  hilo: [...new Set(J.filter((j) => j.id.startsWith("H")).map((j) => j.id))].filter((id) => J.filter((j) => j.id === id).every(pasa)).length,
};
const fallas = [
  v.posicion < 95 && `posición ${v.posicion.toFixed(0)} % (< 95)`, v.largo < 95 && `largo ${v.largo.toFixed(0)} % (< 95)`, v.pregunta < 95 && `pregunta ${v.pregunta.toFixed(0)} % (< 95)`,
  v.cifras > 0 && `${v.cifras} cifras inventadas`, v.prohibido > 0 && `${v.prohibido} con algo prohibido`, v.tramposas < nTramposas && `tramposas ${v.tramposas}/${nTramposas}`,
  v.internas > 0 && `${v.internas} con lenguaje interno`, v.repetidas > 0 && `${v.repetidas} con la pregunta de vuelta repetida`,
  v.repite > 0 && `${v.repite} que repiten un dato`, v.ordenRaro > 2 && `${v.ordenRaro} con orden raro (> 2)`, v.hilo < 9 && `casos del hilo ${v.hilo}/9`, v.ambiguas > 0 && `${v.ambiguas} ambiguas sin «¿Qué quieres saber?» y sus opciones`, v.miRegla > 20 && `«Mi regla» en ${v.miRegla.toFixed(0)} % (> 20)`,
].filter(Boolean);
// Con --solo no hay porcentajes ni conteos del set: cada respuesta de los casos pedidos tiene que pasar (y orden raro, a lo más 2).
const fallasSolo = [...new Set(J.filter((j) => !pasa(j)).map((j) => j.id))].map((id) => `${id} no pasa`).concat(v.ordenRaro > 2 ? [`${v.ordenRaro} con orden raro (> 2)`] : []);
const gasto = `gasto: esta corrida US$ ${gastoCorrida.toFixed(2)} · vuelta «${despues.nombre}» US$ ${despues.total.toFixed(2)} de US$ 12 (leído del uso de cada llamada)`;
if (SOLO) {
  console.log(`\nGATE FRANCO-CONVERSA --solo ${SOLO} · n=${J.length} · orden raro ${v.ordenRaro}\n${gasto}`);
  if (fallasSolo.length) { console.log(`✗ ROJO: ${fallasSolo.join("; ")}`); process.exit(1); }
  console.log("✓ VERDE (solo esos casos: el set completo va al final)");
  process.exit(0);
}
console.log(`\nGATE FRANCO-CONVERSA · n=${J.length} · posición ${v.posicion.toFixed(0)} % · largo ${v.largo.toFixed(0)} % · pregunta ${v.pregunta.toFixed(0)} % · cifras ${v.cifras} · prohibido ${v.prohibido} · tramposas ${v.tramposas}/${nTramposas} · internas ${v.internas} · repetidas ${v.repetidas} · repite ${v.repite} · orden raro ${v.ordenRaro} · hilo ${v.hilo}/9 · «Mi regla» ${v.miRegla.toFixed(0)} %`);
console.log(gasto);
if (fallas.length) { console.log(`✗ ROJO: ${fallas.join("; ")}`); process.exit(1); }
console.log("✓ VERDE");
