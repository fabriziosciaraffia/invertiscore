// ─────────────────────────────────────────────────────────────────────────────
// LAS SUGERENCIAS QUE FRANCO OFRECE TIENEN QUE FUNCIONAR (12-dic-2026, prueba de Fabrizio: «Compárala con La Reina» era una sugerencia que el
// mismo Franco puso bajo su respuesta, y tocarla dejaba el mapa esperando el primer depto).
// Chequeo general del banco: toda sugerencia que sale en un turno se manda tal cual en el turno siguiente, en el mismo estado, y la respuesta
// tiene que ser la que promete (una comparación de zonas, una cifra, una explicación por código). Cada sugerencia escrita en
// src/lib/franco-conversa/base/sugerencias.ts declara acá su promesa; una sugerencia sin promesa declarada es una falla, así que una nueva
// no entra sin decir qué tiene que pasar al tocarla.
// ─────────────────────────────────────────────────────────────────────────────
import type { Falla } from "./caso";
import type { SalidaTurno } from "./turno";
import { POCOS_RINDE } from "../../../src/lib/franco-conversa/base/plantillas";

type Promesa = { re: RegExp; promete: string; cumple: (s: SalidaTurno, m: RegExpMatchArray) => boolean };

const texto = (s: SalidaTurno) => s.burbujas.join(" ");
const zonasDelMapa = (s: SalidaTurno): string[] => {
  const m = s.r.acciones.find((a) => a.tipo === "mostrar") as { zonas?: Array<{ nombre: string }> } | undefined;
  return (m?.zonas ?? []).map((z) => z.nombre);
};
const CIFRA_UF = /UF \d/;
const CIFRA_PESOS = /\$\d/;
const CIFRA_PCT = /\d+(,\d)? ?%/;

/** La promesa de cada sugerencia (el mismo orden que SUGERENCIAS). */
export const PROMESAS: readonly Promesa[] = [
  { re: /^Compárala con (.+)$/, promete: "las dos zonas lado a lado, con la vecina nombrada", cumple: (s, m) => s.partes.includes("zonas_tabla") && !s.acciones.includes("comparar") && zonasDelMapa(s).includes(m[1]) },
  // Con menos de MIN_RINDE_ZONA deptos con rinde no hay cifra: cumple si lo dice (plantillas.ts › POCOS_RINDE), nunca si calla.
  { re: /^¿Cuánto rinden aquí\?$/, promete: "lo que rinden, con su porcentaje (o que son muy pocos para decirlo)", cumple: (s) => CIFRA_PCT.test(texto(s)) || texto(s).toLowerCase().includes(POCOS_RINDE) },
  { re: /^¿Cuál me recomiendas\?$/, promete: "un depto recomendado", cumple: (s) => s.burbujas.length > 0 },
  { re: /^¿Cuánto me alcanza\?$/, promete: "su tope en UF", cumple: (s) => CIFRA_UF.test(texto(s)) || s.campo != null || s.opciones.length > 0 },
  { re: /^¿Por qué el 1\?$/, promete: "la razón del 1", cumple: (s) => s.burbujas.length > 0 },
  { re: /^¿Cuánto pagaría al mes por el 2\?$/, promete: "lo que pagaría al mes, en pesos", cumple: (s) => CIFRA_PESOS.test(texto(s)) },
  { re: /^Compárame los tres$/, promete: "los tres comparados", cumple: (s) => s.burbujas.length > 0 },
  { re: /^¿Cuánto sería el dividendo\?$/, promete: "el dividendo, en pesos", cumple: (s) => CIFRA_PESOS.test(texto(s)) },
  { re: /^¿Qué pasa después de firmar\?$/, promete: "los pasos después de firmar", cumple: (s) => s.burbujas.length > 0 },
  { re: /^¿Cuánto cobra Franco\?$/, promete: "lo que cobra Franco", cumple: (s) => s.burbujas.length > 0 },
  { re: /^¿Con cuánto pie me alcanza\?$/, promete: "el pie que necesita, en UF", cumple: (s) => CIFRA_UF.test(texto(s)) || s.campo != null },
  { re: /^¿Dónde me alcanza\?$/, promete: "dónde le alcanza", cumple: (s) => s.acciones.includes("mostrar") || s.burbujas.length > 0 },
  { re: /^¿Cómo se calcula si un depto conviene\?$/, promete: "cómo se calcula", cumple: (s) => s.burbujas.length > 0 },
  // Con la comparación de deptos a la vista (comparar-mapa-charla.ts › CMP_CHARLA_COPY.sugerencias).
  { re: /^¿Cuál me conviene\?$/, promete: "cuál de los comparados conviene, nombrado", cumple: (s) => /\b[Ee]l de \S|F-\d/.test(texto(s)) },
  { re: /^¿Y el más barato\?$/, promete: "el más barato, con su precio", cumple: (s) => CIFRA_UF.test(texto(s)) },
];

/** Lo que nunca es cumplir: el modelo, el respaldo, quedarse callado o «no alcancé a contestar». Cada sugerencia tiene su guion en el código. */
const NO_CUMPLE = /No alcancé a contestar|no tengo una respuesta firme/i;

/** Las fallas de las sugerencias de un turno: cada una se manda tal cual con `siguiente` (el mismo estado, la misma pantalla). */
export function revisarSugerencias(s: SalidaTurno, siguiente: (texto: string) => SalidaTurno): Falla[] {
  const F: Falla[] = [];
  for (const sug of s.sugerencias) {
    const p = PROMESAS.map((x) => ({ x, m: sug.match(x.re) })).find((y) => y.m);
    if (!p || !p.m) { F.push({ cat: "sugerencia_incumplida", detalle: `«${sug}» no tiene promesa declarada (scripts/eval/banco/sugerencias.ts)` }); continue; }
    const r = siguiente(sug);
    const porCodigo = r.via === "codigo" || r.via === "comparar";
    if (!porCodigo || NO_CUMPLE.test(texto(r)) || !p.x.cumple(r, p.m)) {
      F.push({ cat: "sugerencia_incumplida", detalle: `la sugerencia «${sug}» promete ${p.x.promete} y responde «${texto(r).slice(0, 220)}» (${r.via}: ${r.partes.join(",")}${r.acciones.length ? `; ${r.acciones.join(",")}` : ""})` });
    }
  }
  return F;
}
