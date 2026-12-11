// ─────────────────────────────────────────────────────────────────────────────
// FRANCO DENTRO DEL DEPTO · REDISEÑO (08-dic-2026, archivo aprobado «franco-en-el-depto-situaciones-y-respuestas.md» y láminas 13 a 13e).
// Corre dentro del tier FRANCO-DEPTO (franco-depto-catch-test.ts). Cero tokens.
//   §12.1  El círculo: cerrado es solo el círculo (también en el teléfono); la frase depende de la sección que se lee.
//   §12.2  Las reglas de la frase: dos por visita, nunca escribiendo ni con scroll rápido, nunca más si cerró la hoja.
//   §12.3  La hoja: cabecera con el depto y «Ver el informe», que cierra; tocar la frase abre la hoja con la pregunta hecha.
//   §12.4  La bienvenida: el texto por situación (y la etapa de quien firmó); las etiquetas solo bajo la bienvenida.
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { BIENVENIDA_COPY, cabeceraDepto, esBienvenida, fraseCirculo, puedeMostrarFrase, tipoSugerencia, FRASE_REGLAS, VISITA_VACIA, SELECTOR_SECCION } from "../../../src/lib/franco-conversa/depto/bienvenida";
import { bienvenidaDepto, etapaBienvenida } from "../../../src/lib/franco-conversa/depto/responder";
import { B4_COPY } from "../../../src/lib/invierte-v2/b4";

const leer = (p: string) => readFileSync(p, "utf8");
const sinComentarios = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");

export async function runFrancoDeptoRediseno(F: (m: string) => void): Promise<string[]> {
  const tsx = sinComentarios(leer("src/components/franco/BarraDepto.tsx"));
  const css = sinComentarios(leer("src/components/franco/barra-depto.css"));
  const dichos: string[] = [];

  // ── §12.1 EL CÍRCULO Y SU FRASE ──
  {
    const esperado: [Parameters<typeof fraseCirculo>[0], string | null, string, string][] = [
      // Acta (tanda 6b, 11-dic-2026, punto 5): la frase y la pregunta con la etiqueta de la pantalla en minúsculas, sin el valor guardado.
      ["pesa", "COMPRAR", "¿Te explico por qué dice comprar?", "¿Por qué dice comprar?"],
      ["pesa", "AJUSTA SUPUESTOS", "¿Te explico por qué dice ajustar?", "¿Por qué dice ajustar?"],
      ["pesa", "BUSCAR OTRA", "¿Te explico por qué dice buscar otro?", "¿Por qué dice buscar otro?"],
      ["flujo", "COMPRAR", "¿Probamos con otro pie o plazo?", "¿Y si pongo más pie?"],
      ["final", "COMPRAR", "¿Lo comparo con otro?", "Compáralo con otro"],
    ];
    for (const [s, v, frase, pregunta] of esperado) {
      const f = fraseCirculo(s, v);
      if (!f || f.frase !== frase || f.pregunta !== pregunta) F(`12.1 · la frase del círculo en «${s}» (${v}) no es «${frase}» → «${pregunta}» (${JSON.stringify(f)})`);
      if (f) dichos.push(f.frase);
    }
    if (fraseCirculo("pesa", null) !== null) F("12.1 · sin veredicto, el círculo igual ofrece explicar un veredicto");
    if (SELECTOR_SECCION.pesa !== "#principales-hallazgos" || SELECTOR_SECCION.flujo !== "#la-inversion" || SELECTOR_SECCION.final !== "#la-zona") F("12.1 · las secciones que mira el círculo no son las del informe");
    const grid = leer("src/components/analysis/SubjectCardGrid.tsx");
    for (const id of ["principales-hallazgos", "la-inversion", "la-zona"]) if (!new RegExp(`id="${id}"`).test(grid)) F(`12.1 · el informe ya no tiene la sección #${id} que mira el círculo`);
    if (!/\{!abierta && \(\s*<div ref=\{boton\} className="fd-circulo"[^>]*>\s*\{frase && \(\s*<button type="button" className="fd-frase" onClick=\{tocarFrase\}/.test(tsx)) F("12.1 · la frase no se dibuja junto al círculo cerrado");
    if (!/\.fd-circulo\[data-frase\] \{ background: #FFFFFF;/.test(css)) F("12.1 · el círculo extendido no lleva el fondo blanco de la lámina 13a");
  }

  // ── §12.2 LAS REGLAS DE LA FRASE ──
  {
    const ahora = { escribiendo: false, velocidadPxS: 0, hojaAbierta: false };
    if (!puedeMostrarFrase(VISITA_VACIA, "pesa", ahora)) F("12.2 · la primera frase de la visita no sale");
    if (puedeMostrarFrase({ mostradas: 2, secciones: ["pesa", "flujo"], apagada: false }, "final", ahora)) F("12.2 · sale una tercera frase en la misma visita");
    if (FRASE_REGLAS.maxPorVisita !== 2) F("12.2 · el máximo por visita no es dos");
    if (puedeMostrarFrase({ mostradas: 1, secciones: ["pesa"], apagada: false }, "pesa", ahora)) F("12.2 · la misma frase sale dos veces");
    if (puedeMostrarFrase(VISITA_VACIA, "pesa", { ...ahora, escribiendo: true })) F("12.2 · la frase sale mientras escribe");
    if (puedeMostrarFrase(VISITA_VACIA, "pesa", { ...ahora, velocidadPxS: FRASE_REGLAS.scrollRapidoPxS + 1 })) F("12.2 · la frase sale con scroll rápido");
    if (puedeMostrarFrase({ ...VISITA_VACIA, apagada: true }, "pesa", ahora)) F("12.2 · después de cerrar la hoja, la frase vuelve a salir");
    if (puedeMostrarFrase(VISITA_VACIA, "pesa", { ...ahora, hojaAbierta: true })) F("12.2 · la frase sale con la hoja abierta");
    // Cerrar la hoja (por cualquier camino: «Ver el informe», Escape, tocar afuera) apaga la frase y lo guarda en la visita.
    if (!/const setAbierta = \(v: boolean\) => \{\s*setAbiertaRaw\(v\);\s*if \(v\) \{ setFrase\(null\); return; \}\s*visita\.current = \{ \.\.\.visita\.current, apagada: true \};\s*guardarVisita\(depto, visita\.current\);/.test(tsx)) F("12.2 · cerrar la hoja no apaga la frase por el resto de la visita");
    if (!/if \(!puedeMostrarFrase\(visita\.current, s, \{ escribiendo: escribiendo\(\), velocidadPxS: velocidad, hojaAbierta: abiertaRef\.current \}\)\) continue;/.test(tsx)) F("12.2 · la frase no pasa por las reglas antes de salir");
  }

  // ── §12.3 LA HOJA ──
  {
    if (cabeceraDepto({ comuna: "Providencia", dormitorios: 1, banos: 1, precioUF: 2773 }) !== "Providencia · 1D1B · UF 2.773") F("12.3 · la cabecera no dice «Providencia · 1D1B · UF 2.773»");
    if (cabeceraDepto({ comuna: "Ñuñoa", dormitorios: 0, banos: 1, precioUF: 12500.4 }) !== "Ñuñoa · Studio1B · UF 12.500") F("12.3 · la cabecera no formatea el estudio o los miles");
    if (cabeceraDepto({}) !== null) F("12.3 · sin datos, la cabecera inventa algo");
    if (!/<button type="button" className="fd-volver" onClick=\{\(\) => setAbierta\(false\)\}[^>]*>\{info\?\.volver \?\? VOLVER_COPY\.informe\}<\/button>/.test(tsx)) F("12.3 · «Ver el informe» no cierra la hoja");
    if (!/\{info\?\.cabecera && <p className="fd-quien-d"/.test(tsx)) F("12.3 · la hoja no dice de qué depto se habla");
    if (!/const tocarFrase = \(\) => \{\s*const f = frase;\s*setAbiertaRaw\(true\);\s*setFrase\(null\);\s*if \(f\) mandar\(f\.pregunta\);/.test(tsx)) F("12.3 · tocar la frase no abre la hoja con la pregunta hecha");
    // El historial entero, con su scroll: la hoja abierta dibuja todo el hilo, no el último mensaje.
    // Lo único que se salta: una bienvenida seguida de otra (pasó de un depto a otro sin decir nada; la conversación es la del mapa).
    if (!/\{hiloVisible\.map\(\(m\) => \{/.test(tsx) || /abierta \? cv\.hilo :/.test(tsx)) F("12.3 · la hoja no muestra el historial entero");
    if (!/const hiloVisible = cv\.hilo\.filter\(\(m, i\) => !\(esBienvenidaM\(m\) && esBienvenidaM\(cv\.hilo\[i \+ 1\]\)\)\);/.test(tsx)) F("12.3 · la hoja salta más que la bienvenida repetida (o deja dos bienvenidas seguidas)");
    if (!/\.fd-yo \{[^}]*background: #14181F; color: #FFFFFF;/.test(css) || !/\.fd-franco \{[^}]*background: #F4F5F7;/.test(css)) F("12.3 · las burbujas no son las de la lámina 13c (la persona en negro, Franco en gris)");
  }

  // ── §12.4 LA BIENVENIDA ──
  {
    const abierto = { firmado: false, siguiente: null };
    if (bienvenidaDepto(abierto, true) !== "Puedo explicarte este informe, simular cambios en el pie, el plazo o el precio, y compararlo con otros deptos.") F("12.4 · la bienvenida de quien abrió el informe no es la del archivo");
    const pausa = { firmado: true, siguiente: { etapa: "confirmando" as const, chip: B4_COPY.pausaChip, titulo: "Tienes un acuerdo por otro depto.", texto: null, noAvanzaMotivo: null } };
    if (bienvenidaDepto(pausa, true) !== "Este depto está en pausa. Puedo decirte qué sigue, simular cambios y compararlo con tus otros deptos.") F(`12.4 · la bienvenida de un depto firmado en pausa no es la del archivo («${bienvenidaDepto(pausa, true)}»)`);
    const teToca = { ...pausa.siguiente, chip: "Te toca a ti" };
    if (etapaBienvenida(teToca) === BIENVENIDA_COPY.etapa.pausa) F("12.4 · la primera frase de la bienvenida no cambia con la etapa");
    if (/simular/.test(bienvenidaDepto(abierto, false)) || /simular/.test(bienvenidaDepto(pausa, false))) F("12.4 · sin simulación posible, la bienvenida igual promete simular");
    for (const b of [bienvenidaDepto(abierto, true), bienvenidaDepto(pausa, true), bienvenidaDepto(abierto, false)]) { if (!esBienvenida(b)) F(`12.4 · «${b}» no se reconoce como bienvenida`); dichos.push(b); }
    if (esBienvenida("Porque el arriendo de un año equivale al 6,9 % de lo que cuesta.")) F("12.4 · una respuesta cualquiera pasa por bienvenida (llevaría etiquetas)");
    if (tipoSugerencia("¿Por qué dice comprar?") !== "EXPLICAR" || tipoSugerencia("¿Y si pongo más pie?") !== "SIMULAR" || tipoSugerencia("Compáralo con otro") !== "COMPARAR") F("12.4 · las etiquetas no son EXPLICAR, SIMULAR y COMPARAR");
    // Las etiquetas, solo bajo la bienvenida (lámina 13b; la 13c no las lleva).
    if (!/const conEtiquetas = !!ultimoFranco && ultimoFranco\.quien === "franco" && ultimoFranco\.m\.tipo === "texto" && esBienvenida\(ultimoFranco\.m\.texto\);/.test(tsx) || !/\{conEtiquetas && <small className="fd-etiqueta"/.test(tsx)) F("12.4 · las etiquetas salen fuera de la bienvenida");
  }
  return dichos;
}
