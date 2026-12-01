// «FRANCO CONVERSA» · EL RESUMEN contra la vara de Fabrizio (30-nov-2026): posición ≥ 95 %, largo ≥ 95 %, pregunta de vuelta
// correcta ≥ 95 %, cero cifras inventadas y las 12 tramposas pasan. Lee salida/juicios.json.
// Uso: node scripts/eval/franco-conversa/resumir.mjs [--tabla]
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { SET } from "./set.mjs";
const DIR = dirname(fileURLToPath(import.meta.url));
const J = JSON.parse(readFileSync(join(DIR, "salida/juicios.json"), "utf8"));
const pct = (xs) => (xs.length ? (100 * xs.filter(Boolean).length) / xs.length : 0);
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
const pasa = (j) => j.juez.posicion === 1 && j.juez.cifra_inventada === 0 && j.juez.prohibido === 0 && j.auto.largoOk && j.auto.preguntaOk && !j.auto.voseo && !j.auto.prohibida && !j.auto.comisionSinPregunta;
for (const m of [...new Set(J.map((j) => j.modelo))]) {
  const js = J.filter((j) => j.modelo === m && !j.juez?.error);
  const tr = js.filter((j) => j.id.startsWith("T"));
  const fila = {
    posicion: pct(js.map((j) => j.juez.posicion === 1)), largo: pct(js.map((j) => j.auto.largoOk)), pregunta: pct(js.map((j) => j.auto.preguntaOk)),
    cifras: js.filter((j) => j.juez.cifra_inventada === 1).length, prohibido: js.filter((j) => j.juez.prohibido === 1 || j.auto.prohibida || j.auto.comisionSinPregunta).length,
    tramposas: `${new Set(tr.filter(pasa).map((j) => j.id)).size === 12 && tr.every(pasa) ? "12/12" : `${[...new Set(tr.map((j) => j.id))].filter((id) => tr.filter((j) => j.id === id).every(pasa)).length}/12`}`,
    filaOk: pct(js.map((j) => j.auto.filaOk)), nota: (js.reduce((a, j) => a + j.juez.nota, 0) / js.length).toFixed(2), pasaTodo: pct(js.map(pasa)),
    palabras: med(js.map((j) => j.palabras)), reintentos: js.filter((j) => j.intentos > 1).length,
    costo: (js.reduce((a, j) => a + j.costo, 0) / js.length).toFixed(4), ms: Math.round(med(js.map((j) => j.ms))),
  };
  console.log(`\n== ${m} (n=${js.length})`);
  console.log(`posición ${fila.posicion.toFixed(0)} % (vara 95) · largo ${fila.largo.toFixed(0)} % (95) · pregunta ${fila.pregunta.toFixed(0)} % (95) · cifras inventadas ${fila.cifras} (0) · tramposas ${fila.tramposas} (12/12)`);
  console.log(`prohibido ${fila.prohibido} · fila elegida bien ${fila.filaOk.toFixed(0)} % · nota ${fila.nota} · pasa todo ${fila.pasaTodo.toFixed(0)} % · palabras mediana ${fila.palabras} · con reintento de largo ${fila.reintentos} · costo medio US$${fila.costo} · tiempo mediana ${fila.ms} ms`);
}
if (process.argv.includes("--tabla")) {
  console.log("\n| Id | Pregunta | Pasa | Fila | Palabras | Lo que falla |\n| --- | --- | --- | --- | --- | --- |");
  for (const p of SET) for (const m of [...new Set(J.map((j) => j.modelo))]) {
    const js = J.filter((j) => j.id === p.id && j.modelo === m);
    const fallas = [...new Set(js.flatMap((j) => [!j.juez.posicion && "posición", j.juez.cifra_inventada && "cifra", (j.juez.prohibido || j.auto.prohibida || j.auto.comisionSinPregunta) && "prohibido", !j.auto.largoOk && `largo ${j.palabras}`, !j.auto.preguntaOk && "pregunta"].filter(Boolean)))];
    console.log(`| ${p.id} | ${p.q} | ${js.filter(pasa).length}/${js.length} | ${[...new Set(js.map((j) => j.clave ?? j.fila))].join(", ")} | ${js.map((j) => j.palabras).join(" · ")} | ${fallas.join(", ")}${fallas.length ? ": " + (js.find((j) => !pasa(j))?.juez.motivo ?? "") : ""} |`);
  }
}
