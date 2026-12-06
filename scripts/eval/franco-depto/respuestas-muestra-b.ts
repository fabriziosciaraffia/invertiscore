// Las respuestas de Franco sobre el depto de muestra de /dev/invierte-v2/depto (las mismas cifras de la ficha y el mismo motor fijo), para la
// revisión visual de la barra en Mis deptos: la ruta solo daría la tarjeta pública (el aviso de muestra no es de nadie). Código real, 0 tokens.
// Uso: node --import tsx scripts/eval/franco-depto/respuestas-muestra-b.ts <carpeta>
import { writeFileSync } from "node:fs";
import { MOTOR_MUESTRA } from "../../../src/lib/invierte-v2/muestra-motor";
import { cifrasDeDepto } from "../../../src/lib/invierte-v2/cifras-motor";
import { recomputeResultsForLegacy } from "../../../src/lib/analysis/recompute-results-for-legacy";
import { deptoDeMisDeptos } from "../../../src/lib/franco-conversa/depto/depto-abierto";
import { decidirEnDepto } from "../../../src/lib/franco-conversa/depto/responder";
import { estadoInicial } from "../../../src/lib/franco-conversa/base/estado";
import { armarRespuesta } from "../../../src/lib/franco-conversa/base/conversar";
import type { AnalisisInput } from "../../../src/lib/types";

const dir = process.argv[2];
const cifras = cifrasDeDepto({ publicadoUF: 3090, arriendoNoche: null, flujoNoche: null, analisis: { arriendoCLP: MOTOR_MUESTRA.arriendoCLP, flujoCLP: null, motor: MOTOR_MUESTRA, comparables: 6 }, uf: MOTOR_MUESTRA.uf, comparables: null });
const input = { ...(MOTOR_MUESTRA.cuerpo as unknown as AnalisisInput), precio: 3090 };
const results = recomputeResultsForLegacy(input, MOTOR_MUESTRA.uf, MOTOR_MUESTRA.mediana as never, new Date(MOTOR_MUESTRA.asOf));
const d = deptoDeMisDeptos({ avisoId: "22222222-3333-4444-8555-666666666666", cifras, veredicto: "COMPRAR", score: 81, lugar: "Avenida Libertador Bernardo O'Higgins, Providencia", loQueVe: [], motor: { results, input } });
const PREGUNTAS = [null, "¿Cuál es el mayor riesgo?", "¿Cuánto me queda al mes?", "¿Por qué dice COMPRAR?", "¿Cuánto es el dividendo?", "¿Qué gastos tiene?", "¿Qué hago ahora?", "¿Dónde queda?"];
let e = estadoInicial({ cuenta: true });
const salida: Record<string, string> = {};
PREGUNTAS.forEach((q, i) => {
  const r = decidirEnDepto(e, q == null ? { tipo: "en_depto" } : { tipo: "dice", texto: q }, { depto: d });
  e = r.estado;
  const resp = { ...armarRespuesta({ estado: r.estado, decision: r.decision, duda: () => "", puntoMuertoS: 40 }), enlaces: r.enlaces };
  writeFileSync(`${dir}/r${i}.json`, JSON.stringify(resp));
  salida[q ?? "(en_depto)"] = resp.mensajes.map((m) => m.texto).join(" ") + (r.enlaces.length ? ` [${r.enlaces.map((x) => x.texto).join(" · ")}]` : "");
});
// Volver a la página con el depto ya saludado: sin saludo, solo las sugerencias.
const otraVez = decidirEnDepto(e, { tipo: "en_depto" }, { depto: d });
writeFileSync(`${dir}/r0b.json`, JSON.stringify({ ...armarRespuesta({ estado: otraVez.estado, decision: otraVez.decision, duda: () => "", puntoMuertoS: 40 }), enlaces: [] }));
console.log(JSON.stringify({ cifras: { arriendo: d.cifras.arriendo, queda: d.cifras.queda, rinde: d.cifras.rinde }, salida }, null, 1));
