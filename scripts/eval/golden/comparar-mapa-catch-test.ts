// ──────────────────────────────────────────────────────────────────────────────────
// TIER COMPARAR-MAPA · COMPARAR EN EL MAPA, NIVEL 1 (el recorrido de la página, tanda 1, 09-dic-2026; láminas 14 y 14a). Corre dentro
// del QUICK. Puro y estático: no escribe en la base, no lee el mapa (ni gasta su cupo) ni llama al modelo. Cada bloque se verificó en
// rojo mutando la línea que vigila (el reporte de la rama dice cuál).
//  1 · la frase de quién gana: el veredicto primero; con el mismo, lo que queda al mes y lo que rinde; parejos, el puntaje desempata;
//      de distinto tamaño, manda lo que rinde (fase 0, sección B, y decisión 12). La de la lámina 14a, textual.
//  2 · la selección: hasta tres, por pestaña y por modalidad (cambiar de modalidad la vacía: nunca renta corta contra renta larga).
//  3 · la tarjeta del pin suma «+ Comparar» (de borde) y, sin cuenta, pide la cuenta (decisión 4).
//  4 · la tira «Comparar N» aparece con dos o más, es la acción principal del mapa y, en el teléfono, no tapa ni el botón de Franco ni la
//      tarjeta del depto.
//  5 · la vista: la foto de la calle con su rótulo (decisión 9), las mismas cifras que la tarjeta, la mejor en azul, «Ver este depto»
//      vuelve al pin, la nota de lo que no se ve en el mapa y, en renta corta, la del ingreso por zona (decisión 5).
// ──────────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { COMPARAR_MAPA_COPY as K, COMPARAR_MAPA_MAX, alternarSeleccion, leerSeleccion, nombresComparar, quienGana, quienGanaDos, type DeptoCmpMapa } from "../../../src/lib/explorar/comparar-mapa";
import { MOTIVOS_REGISTRO, textosHoja, REGISTRO_COPY } from "../../../src/lib/explorar/abierto";

const leer = (p: string) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");
const sinComentarios = (s: string) => s.replace(/\/\*[^]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");

const D = (o: Partial<DeptoCmpMapa> & { nombre: string }): DeptoCmpMapa => ({ avisoId: `${o.nombre}-0000-4000-8000-000000000000`, dormitorios: 1, precioUF: 3000, arriendo: 600000, rindePct: 6, flujo: 50000, clase: "comprar", score: 80, ...o });

export async function runCompararMapa(F: (m: string) => void, o: { mostrar?: boolean } = {}): Promise<void> {
  // ── 1 · LA FRASE ──
  {
    const leones = D({ nombre: "Los Leones", precioUF: 3691, arriendo: 809000, rindePct: 6.3, flujo: 99047, score: 82 });
    const valdivia = D({ nombre: "Pedro de Valdivia", precioUF: 3201, arriendo: 602000, rindePct: 5.4, flujo: 5392, score: 71 });
    const casos: Array<[string, string, string]> = [
      ["gana en las dos (lámina 14a)", quienGanaDos(leones, valdivia), "Por los números, el de Los Leones: te sobran $99.047 al mes contra $5.392, y rinde 6,3 % contra 5,4 %."],
      ["el orden no cambia al ganador", quienGanaDos(valdivia, leones), "Por los números, el de Los Leones: te sobran $99.047 al mes contra $5.392, y rinde 6,3 % contra 5,4 %."],
      ["cada uno gana en una", quienGanaDos(D({ nombre: "Ñuble", flujo: 80000, rindePct: 5.2 }), D({ nombre: "Irarrázaval", flujo: 20000, rindePct: 6.1 })), "Cada uno gana en algo: el de Ñuble deja más al mes ($60.000 de diferencia) y el de Irarrázaval rinde más (6,1 % contra 5,2 %)."],
      ["parejos, desempata el puntaje", quienGanaDos(D({ nombre: "Ñuble", flujo: 50000, rindePct: 6.0, score: 79 }), D({ nombre: "Irarrázaval", flujo: 45000, rindePct: 6.1, score: 84 })), "Por los números van parejos; el puntaje desempata a favor del de Irarrázaval (84 contra 79)."],
      ["parejos y el mismo puntaje", quienGanaDos(D({ nombre: "Ñuble", flujo: 50000, rindePct: 6.0 }), D({ nombre: "Irarrázaval", flujo: 45000, rindePct: 6.1 })), "Por los números van parejos: el informe de cada uno dice cuál te conviene más."],
      ["Comprar contra Ajustar", quienGanaDos(D({ nombre: "Ñuble", clase: "ajustar", convieneDesdeUF: 2810, flujo: 90000, rindePct: 7 }), D({ nombre: "Irarrázaval" })), "El de Irarrázaval dice Comprar al precio publicado; el de Ñuble conviene desde UF 2.810."],
      ["Comprar contra No conviene", quienGanaDos(D({ nombre: "Ñuble" }), D({ nombre: "Irarrázaval", clase: "no" })), "El de Ñuble dice Comprar al precio publicado; el de Irarrázaval no conviene a ese precio."],
      ["de distinto tamaño", quienGanaDos(D({ nombre: "Ñuble", dormitorios: 1, rindePct: 6.4, flujo: 10000 }), D({ nombre: "Irarrázaval", dormitorios: 3, rindePct: 5.1, flujo: 90000 })), "Son de distinto tamaño, así que manda lo que rinde: el de Ñuble rinde 6,4 % contra 5,1 %."],
      ["los dos ponen plata", quienGanaDos(D({ nombre: "Ñuble", flujo: -20000, rindePct: 5.6 }), D({ nombre: "Irarrázaval", flujo: -90000, rindePct: 4.9 })), "Por los números, el de Ñuble: pones $20.000 al mes contra $90.000, y rinde 5,6 % contra 4,9 %."],
    ];
    for (const [k, v, esp] of casos) { if (v !== esp) F(`1 · ${k}: «${v}» (esperada «${esp}»)`); if (o.mostrar) console.log(`     ${k} → ${v}`); }
    // El puntaje SOLO desempata: con cifras que deciden, gana el de las cifras aunque tenga menos puntaje.
    if (!/^Por los números, el de Ñuble:/.test(quienGanaDos(D({ nombre: "Ñuble", flujo: 90000, rindePct: 6.6, score: 60 }), D({ nombre: "Irarrázaval", flujo: 10000, rindePct: 5.0, score: 95 })))) F("1 · el puntaje decide por sobre las cifras");
    // Los umbrales: $10.000 al mes y 0,2 puntos; justo en el umbral, parejos.
    if (!/parejos/.test(quienGanaDos(D({ nombre: "Ñuble", flujo: 60000, rindePct: 6.2 }), D({ nombre: "Irarrázaval", flujo: 50000, rindePct: 6.0 })))) F("1 · una diferencia de $10.000 y 0,2 puntos no cuenta como parejos");
    // Tres deptos: uno gana a los otros dos, o se dice en qué gana cada uno.
    const tres = quienGana([leones, valdivia, D({ nombre: "Manquehue", flujo: 30000, rindePct: 5.8 })]);
    if (tres !== "Por los números, el de Los Leones: te sobran $99.047 al mes y rinde 6,3 %, más que el de Pedro de Valdivia y el de Manquehue.") F(`1 · con tres, la frase del ganador («${tres}»)`);
    const sinGanador = quienGana([D({ nombre: "A", flujo: 90000, rindePct: 5 }), D({ nombre: "B", flujo: 10000, rindePct: 7 }), D({ nombre: "C", flujo: 40000, rindePct: 6 })]);
    if (sinGanador !== "Ninguno gana en todo: el de A deja más al mes y el de B rinde más (7,0 %).") F(`1 · con tres sin ganador («${sinGanador}»)`);
    if (quienGana([leones]) !== K.elegirOtro) F("1 · con uno solo, no pide otro");
    // Dos con el mismo nombre se distinguen por el precio.
    const n = nombresComparar([{ avisoId: "a", lugar: "Metro Los Leones", comuna: "Providencia", precioUF: 3691 }, { avisoId: "b", lugar: "Metro Los Leones", comuna: "Providencia", precioUF: 3201 }, { avisoId: "c", lugar: null, comuna: "Ñuñoa", precioUF: 2800 }]);
    if (n.a !== "Los Leones, UF 3.691" || n.b !== "Los Leones, UF 3.201" || n.c !== "Ñuñoa") F(`1 · los nombres de la comparación (${JSON.stringify(n)})`);
  }

  // ── 2 · LA SELECCIÓN ──
  {
    const A = "11111111-2222-4333-8444-555555555555", B = "21111111-2222-4333-8444-555555555555", C = "31111111-2222-4333-8444-555555555555", E = "41111111-2222-4333-8444-555555555555";
    if (COMPARAR_MAPA_MAX !== 3) F("2 · el tope no es 3");
    let s: string[] = [];
    for (const id of [A, B, C]) s = alternarSeleccion(s, id).ids;
    const cuarto = alternarSeleccion(s, E);
    if (s.join() !== [A, B, C].join() || !cuarto.tope || cuarto.ids.includes(E)) F("2 · el cuarto entra o no avisa el tope");
    if (alternarSeleccion(s, B).ids.join() !== [A, C].join()) F("2 · tocar uno marcado no lo quita");
    if (leerSeleccion(JSON.stringify({ m: "str", ids: [A, B] }), "ltr").length !== 0) F("2 · la selección de renta corta pasa a renta larga");
    if (leerSeleccion(JSON.stringify({ m: "ltr", ids: [A, A, "x' or 1=1", B, C, E] }), "ltr").join() !== [A, B, C].join()) F("2 · la selección guardada no se limpia (repetidos, ids raros, tope)");
    if (leerSeleccion("no es json", "ltr").length !== 0 || leerSeleccion(null, "ltr").length !== 0) F("2 · una selección rota no se descarta");
    const cli = sinComentarios(leer("src/app/explorar/explorar-cliente.tsx"));
    // Se guarda por pestaña (sessionStorage), con la modalidad; al cambiar de modalidad, se vacía.
    if (!/window\.sessionStorage\.setItem\(CLAVE_COMPARAR_MAPA, JSON\.stringify\(\{ m: filtros\.modalidad, ids: marcados \}\)\)/.test(cli)) F("2 · la selección no se guarda por pestaña con su modalidad");
    // La escritura espera a que lo leído esté en el estado (si no, guarda la lista vacía encima y la selección se pierde al recargar).
    if (!/useEffect\(\(\) => \{\s*if \(!cmpLeida\) return;\s*try \{ window\.sessionStorage\.setItem\(CLAVE_COMPARAR_MAPA/.test(cli) || !/setMarcados\(leerSeleccion\(window\.sessionStorage\.getItem\(CLAVE_COMPARAR_MAPA\), filtros\.modalidad\)\);[^\n]*\n\s*setCmpLeida\(true\);/.test(cli)) F("2 · la selección se escribe antes de leerse (se pierde al recargar)");
    if (!/const modalidadCmp = useRef\(filtros\.modalidad\);[^]*?if \(modalidadCmp\.current !== filtros\.modalidad\) \{ modalidadCmp\.current = filtros\.modalidad; setMarcados\(\[\]\); setVerComparar\(false\); \}/.test(cli)) F("2 · cambiar de modalidad no vacía la selección");
  }

  // ── 3 · «+ COMPARAR» EN LA TARJETA ──
  {
    const pin = sinComentarios(leer("src/app/explorar/tarjeta-pin.tsx"));
    if (!/<button type="button" className="ex-cmp-agregar" aria-pressed=\{marcado\} onClick=\{\(\) => comparar\.alTocar\(p\)\} data-explorar="comparar-agregar">\{marcado \? `✓ \$\{COMPARAR_MAPA_COPY\.marcado\}` : COMPARAR_MAPA_COPY\.agregar\}<\/button>/.test(pin)) F("3 · la tarjeta no lleva «+ Comparar» (o no dice que está marcado)");
    if (!/clase !== "no" && comparar &&/.test(pin) && !/comparar && \(/.test(pin)) F("3 · «+ Comparar» no se dibuja en la tarjeta");
    if (!MOTIVOS_REGISTRO.includes("comparar" as never)) F("3 · «comparar» no es un motivo de registro");
    const hoja = textosHoja({ motivo: "comparar" as never, pin: null });
    if (hoja.cuerpo !== REGISTRO_COPY.cuerpoComparar || !/compara/i.test(String(hoja.cuerpo))) F("3 · la hoja de registro no dice para qué es la cuenta al comparar");
    const cli = sinComentarios(leer("src/app/explorar/explorar-cliente.tsx"));
    if (!/if \(sinCuenta\) \{ pedirRegistro\("comparar", p\); return; \}/.test(cli)) F("3 · sin cuenta, «+ Comparar» no pide la cuenta");
    if (!/if \(it && v\.motivo === "comparar"\) setMarcados\(\(m\) => \(m\.includes\(it\.avisoId\) \? m : alternarSeleccion\(m, it\.avisoId\)\.ids\)\);/.test(cli)) F("3 · de vuelta del alta, el depto tocado no queda marcado");
  }

  // ── 4 · LA TIRA ──
  {
    const cli = sinComentarios(leer("src/app/explorar/explorar-cliente.tsx"));
    if (!/\{vista === "mapa" && pinesComparar\.length >= 2 && !verComparar && \(\s*<button type="button" className="ex-cmp-tira"/.test(cli) || !/\{COMPARAR_MAPA_COPY\.tira\(pinesComparar\.length\)\}/.test(cli)) F("4 · la tira no aparece con dos o más (o no dice cuántos)");
    const css = leer("src/app/explorar/explorar.css");
    const tira = css.match(/\n\.ex-cmp-tira \{([^}]*)\}/)?.[1] ?? "";
    if (!/background: #C8323C;/.test(tira) || !/min-height: 48px;/.test(tira)) F("4 · la tira no es la acción principal (roja, 48 px)");
    const movil = css.slice(css.indexOf("/* ── COMPARAR EN EL MAPA"));
    if (!/@media \(max-width: 767px\) \{\s*\.ex-cmp-tira, \.ex\[data-fab="1"\] \.ex-cmp-tira \{ right: auto; left: 12px; max-width: calc\(100% - 92px\);/.test(movil)) F("4 · en el teléfono la tira puede montarse sobre la columna del botón de Franco");
    if (!/\.ex\[data-tarjeta="1"\] \.ex-cmp-tira \{ display: none; \}/.test(movil)) F("4 · en el teléfono la tira tapa la tarjeta del depto");
    if (!/\.ex\[data-fab="1"\] \.ex-cmp-tira \{ right: 88px; \}/.test(movil)) F("4 · en el PC la tira se monta sobre el botón de Franco");
    // Con la barra de Franco plegada abajo, la tira sube lo que ella ocupa.
    if (!/style=\{\{ \["--ex-cmp-abajo" as string\]: `\$\{filtroAsesoria \? aireAsesoria\?\.abajo \?\? 0 : 0\}px` \}\}/.test(cli)) F("4 · la tira no sube sobre la barra de Franco");
  }

  // ── 5 · LA VISTA ──
  {
    const v = sinComentarios(leer("src/app/explorar/comparar-mapa-vista.tsx"));
    if (!/<ImagenDepto avisoId=\{c\.avisoId\} tipo=\{tipos\[c\.avisoId\]\} clase="ex-cmp-img"/.test(v)) F("5 · la foto no es la de la calle (ImagenDepto, con su rótulo)");
    if (!/const frase = quienGana\(cols\);/.test(v) || !/<p className="ex-cmp-frase" data-explorar="comparar-frase">/.test(v)) F("5 · la vista no dice quién gana arriba");
    if (!/\{K\.condiciones\(pie, plazo\)\} \{K\.nota\}/.test(v) || K.nota !== "Esto es lo que se ve en el mapa. El estado, los riesgos y a qué precio ofertar están en el informe de cada depto.") F("5 · la nota de lo que no se ve en el mapa");
    if (!/\{str && <p className="ex-cmp-nota" data-explorar="comparar-nota-str">\{K\.notaStr\}<\/p>\}/.test(v) || K.notaStr !== "El ingreso se estima por zona; la medición fina está en el informe de cada depto.") F("5 · en renta corta no va la línea del ingreso por zona");
    if (!/data-mejor=\{azulRinde === i \? "1" : undefined\}/.test(v) || !/data-mejor=\{azulFlujo === i \? "1" : undefined\}/.test(v) || !/data-mejor=\{azulPrecio === i \? "1" : undefined\}/.test(v)) F("5 · la mejor cifra de cada fila no va en azul");
    if (!/\.ex-cmp-filas dd\[data-mejor="1"\] \{ color: #2B558F; \}/.test(leer("src/app/explorar/explorar.css"))) F("5 · el azul de la mejor cifra no es el de la tríada");
    // Las cifras son las de la tarjeta: el mismo flujo (al plazo del perfil o el del mapa) y el mismo rinde.
    const cli = sinComentarios(leer("src/app/explorar/explorar-cliente.tsx"));
    if (!/<CompararMapa pines=\{pinesComparar\} uf=\{uf\} flujo=\{flujoComparar\} str=\{filtros\.modalidad === "str"\} plazo=\{plazoComparar\}/.test(cli)) F("5 · la vista no recibe el flujo y el plazo de la tarjeta");
    if (!/const plazoCmpPerfil = plazoVivo != null && plazoVivo < PLAZO_POR_DEFECTO && filtros\.plazo === PLAZO_POR_DEFECTO \? plazoVivo : null;/.test(cli) || !/plazo=\{plazoVivo != null && plazoVivo < PLAZO_POR_DEFECTO && filtros\.plazo === PLAZO_POR_DEFECTO \? plazoVivo : null\}/.test(cli)
      || !/const flujoComparar = \(p: PinMapa\): number \| null => \(plazoCmpPerfil != null \? flujosCmp\[p\.avisoId\] \?\? null : p\.flujo\);/.test(cli)) F("5 · el flujo de la comparación no es el de la tarjeta");
    if (!/alVer=\{\(p\) => \{ setVerComparar\(false\); setCarrusel\(cercanos\(visibles, p\.avisoId\)\.map\(\(x\) => x\.avisoId\)\); setSel\(p\.avisoId\); \}\}/.test(cli)) F("5 · «Ver este depto» no vuelve al pin");
    // Una sola letra, Inter: cada font-family del bloque es la de la app o hereda (la de `--font-body` es IBM Plex: la revisión visual la cazó).
    const fuentes = leer("src/app/explorar/explorar.css").slice(leer("src/app/explorar/explorar.css").indexOf("/* ── COMPARAR EN EL MAPA")).match(/font-family:[^;]*;/g) ?? [];
    if (!fuentes.length || fuentes.some((f) => f !== 'font-family: var(--font-ui), "Inter", system-ui, sans-serif;' && f !== "font-family: inherit;")) F("5 · la vista usa otra letra que Inter");
    // Las filas alineadas entre columnas (con tres, un nombre de dos líneas descuadraba todo lo de abajo; revisión visual a 390).
    if (!/\n\.ex-cmp-col \{[^}]*grid-row: span 6; grid-template-rows: subgrid;/.test(leer("src/app/explorar/explorar.css")) || !/<div className="ex-cmp-cols" style=\{\{ \["--ex-cmp-n" as string\]: cols\.length \}\}>/.test(v)) F("5 · las filas de las columnas no van alineadas");
    // Los botones miden 44 px como mínimo.
    const css = leer("src/app/explorar/explorar.css");
    for (const sel of [".ex-cmp-agregar", ".ex-cmp-volver", ".ex-cmp-ver", ".ex-cmp-quitar"]) if (!new RegExp(`\\n\\${sel} \\{[^}]*min-height: 44px;`).test(css)) F(`5 · ${sel} mide menos de 44 px`);
  }
}

/** Para el runner del QUICK: imprime su encabezado y sus fallas, y devuelve cuántas. */
export async function runCompararMapaTier(): Promise<{ hard: number }> {
  console.log("\n─── TIER COMPARAR-MAPA (comparar en el mapa, nivel 1: la frase de quién gana, hasta tres por modalidad, «+ Comparar» con la cuenta, la tira sin tapar a Franco ni la tarjeta, la vista de la lámina 14a · 0 tokens) ───");
  const fallas: string[] = [];
  await runCompararMapa((m) => fallas.push(m));
  for (const f of fallas) console.log(`  ✗ ${f}`);
  console.log(fallas.length ? `  ${fallas.length} falla(s) dura(s)` : "  ✓ COMPARAR-MAPA en orden");
  return { hard: fallas.length };
}

if (process.argv[1]?.endsWith("comparar-mapa-catch-test.ts")) {
  const fallas: string[] = [];
  void runCompararMapa((m) => fallas.push(m), { mostrar: process.argv.includes("--mostrar") }).then(() => {
    for (const f of fallas) console.log(`  ✗ ${f}`);
    console.log(fallas.length ? `  ${fallas.length} falla(s)` : "  ✓ COMPARAR-MAPA en orden");
    process.exit(fallas.length ? 1 : 0);
  });
}
