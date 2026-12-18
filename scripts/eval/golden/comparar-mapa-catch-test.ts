// ──────────────────────────────────────────────────────────────────────────────────
// TIER COMPARAR-MAPA · COMPARAR EN EL MAPA EN TRES TOQUES (el recorrido de la página, tanda 1 corregida el 9-dic-2026 a mediodía tras la
// prueba de Fabrizio en su teléfono; láminas 14 a 14d). Corre dentro del QUICK. Puro y estático: no escribe en la base, no lee el mapa (ni
// gasta su cupo) ni llama al modelo. Cada bloque se verificó en rojo mutando la línea que vigila (el reporte de la rama dice cuál).
// ⚠ ACTA (09-dic-2026, corrección de la tanda 1): salieron la tira «Comparar N», el «+ Comparar» que marcaba de a uno con su
// «✓ En comparar» y el aviso del tope. Comparar es un modo: «Comparar» en la tarjeta la cierra y deja el depto marcado; la franja de
// arriba pide el otro; «Comparar con este» abre la comparación; «Agregar otro depto» suma el tercero. La X, cambiar de modalidad o
// «Volver al mapa» terminan el modo y limpian la selección.
//  1 · la frase de quién gana: el veredicto primero; con el mismo, lo que queda al mes y lo que rinde; parejos, el puntaje desempata;
//      de distinto tamaño, manda lo que rinde (fase 0, sección B, y decisión 12). Con tres, la condición del Ajustar o del No conviene.
//  2 · la selección: hasta tres, sin repetir, por pestaña y por modalidad, con la comparación abierta o no (cambiar de modalidad la vacía).
//  3 · la tarjeta: «Comparar» de borde junto a «Invertir con Franco» (lámina 14a); eligiendo, «Comparar con este» es el principal y «Ver
//      este depto» el secundario, sin Invertir (14c). Sin cuenta, los dos piden la cuenta (decisión 4).
//  4 · el modo: «Comparar» cierra la tarjeta y marca el depto; la franja de arriba con su X (14b), «Comparando con el de …» con la
//      tarjeta de otro abierta (14c); el pin marcado se distingue en el mapa; no hay franja roja; la X, la modalidad y «Volver al mapa»
//      terminan el modo.
//  5 · la vista: la foto de la calle con su rótulo (decisión 9), las mismas cifras que la tarjeta, la mejor en azul, «Ver este depto»
//      vuelve al pin, «Agregar otro depto» hasta tres, la nota de lo que no se ve en el mapa y, en renta corta, la del ingreso (decisión 5).
//  6 · Franco es el círculo (lámina 14): la franja fija salió; el círculo abajo a la derecha se extiende con una frase y abre la
//      conversación; sigue a la vista sobre la comparación sin tapar «Agregar otro depto».
//  7 · DOS COMUNAS (tanda 8, 11-dic-2026, láminas 18 y 18a): la tabla es el mismo bloque de los deptos (comparacion_mapa), con las cifras
//      que ganan destacadas y el pie del perfil; la conclusión nombra en qué gana cada una sin elegir; el mapa encuadra las dos con su
//      borde y su nombre; el cartel «A y B · Comparando dos comunas» con su X vuelve a lo anterior; un pedido que no es de la comparación
//      la cierra; «Abrir la comparación» la reabre y el bloque nuevo de las mismas zonas reemplaza al de antes.
//  8 · LO QUE FRANCO ANUNCIA, LA PANTALLA LO HACE (el identificador, 11-dic-2026): comparar o mostrar un depto que la pantalla no tiene a
//      la vista lo trae del servidor; si no llega, la conversación lo dice (runAccionCumplida).
// ──────────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { cifraAlMes, COMPARAR_MAPA_COPY as K, COMPARAR_MAPA_MAX, conCifrasDelServidor, franjaComparando, leerSeleccion, nombresComparar, quienGana, quienGanaDos, sumarSeleccion, type DeptoCmpMapa } from "../../../src/lib/explorar/comparar-mapa";
import { CIRCULO_COPY, fraseCorta } from "../../../src/lib/asesoria/circulo";
import { MOTIVOS_REGISTRO, textosHoja, REGISTRO_COPY } from "../../../src/lib/explorar/abierto";
import { conclusionZonas, idAbrirZonas, respuestaZonas, tablaZonas, ZONAS_COPY, type ZonaCmp } from "../../../src/lib/franco-conversa/base/comparar-zonas";
import { tipicoConRespaldo } from "../../../src/lib/franco-conversa/base/decidir";
import { PLANTILLAS, POCOS_RINDE } from "../../../src/lib/franco-conversa/base/plantillas";
import { mensajesDe } from "../../../src/lib/franco-conversa/base/conversar";
import { sinBloquesViejos } from "../../../src/lib/franco-conversa/memoria/hilo-comparar";
import type { MensajeHilo } from "../../../src/lib/franco-conversa/memoria/pantalla";
import { accionIncumplida, planCompararDesdeFranco } from "../../../src/lib/explorar/accion-pantalla";
import { formaCabecera, partirNombre } from "../../../src/lib/explorar/codigo";

const leer = (p: string) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");
const sinComentarios = (s: string) => s.replace(/\/\*[^]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");

const D = (o: Partial<DeptoCmpMapa> & { nombre: string }): DeptoCmpMapa => ({ avisoId: `${o.nombre}-0000-4000-8000-000000000000`, dormitorios: 1, precioUF: 3000, arriendo: 600000, rindePct: 6, flujo: 50000, clase: "comprar", score: 80, ...o });

export async function runCompararMapa(F: (m: string) => void, o: { mostrar?: boolean } = {}): Promise<void> {
  // ── 1 · LA FRASE ──
  {
    const leones = D({ nombre: "Los Leones", precioUF: 3691, arriendo: 809000, rindePct: 6.3, flujo: 99047, score: 82 });
    const valdivia = D({ nombre: "Pedro de Valdivia", precioUF: 3201, arriendo: 602000, rindePct: 5.4, flujo: 5392, score: 71 });
    // ⚠ ACTA 15-dic-2026 (paso 6 del recorrido, punto 3, decisión de Fabrizio): los montos en pesos van a miles; la frase dice «$99.000»
    // y «$5.000», no «$99.047» y «$5.392». Quién gana sigue saliendo de las cifras exactas (los umbrales no cambian).
    const casos: Array<[string, string, string]> = [
      ["gana en las dos (lámina 14a)", quienGanaDos(leones, valdivia), "Por los números, el de Los Leones: te sobran $99.000 al mes contra $5.000, y rinde 6,3 % contra 5,4 %."],
      ["el orden no cambia al ganador", quienGanaDos(valdivia, leones), "Por los números, el de Los Leones: te sobran $99.000 al mes contra $5.000, y rinde 6,3 % contra 5,4 %."],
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
    if (tres !== "Por los números, el de Los Leones: te sobran $99.000 al mes y rinde 6,3 %, más que el de Pedro de Valdivia y el de Manquehue.") F(`1 · con tres, la frase del ganador («${tres}»)`);
    const sinGanador = quienGana([D({ nombre: "A", flujo: 90000, rindePct: 5 }), D({ nombre: "B", flujo: 10000, rindePct: 7 }), D({ nombre: "C", flujo: 40000, rindePct: 6 })]);
    if (sinGanador !== "Ninguno gana en todo: el de A deja más al mes y el de B rinde más (7,0 %).") F(`1 · con tres sin ganador («${sinGanador}»)`);
    // La condición del Ajustar o del No conviene, con tres (corrección del 9-dic, punto C).
    const conCond = quienGana([leones, D({ nombre: "Ñuble", clase: "ajustar", convieneDesdeUF: 2810, flujo: 20000, rindePct: 5.2 }), D({ nombre: "Irarrázaval", clase: "no", flujo: -30000, rindePct: 4.1 })]);
    if (conCond !== "Por los números, el de Los Leones: te sobran $99.000 al mes y rinde 6,3 %, más que el de Ñuble y el de Irarrázaval. El de Ñuble conviene desde UF 2.810. El de Irarrázaval no conviene a ese precio.") F(`1 · con tres, la frase no dice la condición del Ajustar o del No conviene («${conCond}»)`);
    if (!/El de A conviene solo con un precio menor\. El de B conviene desde UF 2\.500\./.test(quienGana([D({ nombre: "A", flujo: 90000, rindePct: 5, clase: "ajustar", convieneDesdeUF: null }), D({ nombre: "B", flujo: 10000, rindePct: 7, clase: "ajustar", convieneDesdeUF: 2500 }), D({ nombre: "C", flujo: 40000, rindePct: 6 })]))) F("1 · con tres sin ganador, la frase no dice la condición del Ajustar");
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
    for (const id of [A, B, C, E]) s = sumarSeleccion(s, id);
    if (s.join() !== [A, B, C].join()) F("2 · entra un cuarto depto");
    if (sumarSeleccion([A, B], A).join() !== [A, B].join()) F("2 · un depto se suma dos veces");
    if (leerSeleccion(JSON.stringify({ m: "str", ids: [A, B] }), "ltr").ids.length !== 0) F("2 · la selección de renta corta pasa a renta larga");
    if (leerSeleccion(JSON.stringify({ m: "ltr", ids: [A, A, "x' or 1=1", B, C, E] }), "ltr").ids.join() !== [A, B, C].join()) F("2 · la selección guardada no se limpia (repetidos, ids raros, tope)");
    if (leerSeleccion("no es json", "ltr").ids.length !== 0 || leerSeleccion(null, "ltr").ids.length !== 0) F("2 · una selección rota no se descarta");
    // La comparación abierta se recuerda (volver de un informe la deja abierta), pero nunca con menos de dos.
    if (!leerSeleccion(JSON.stringify({ m: "ltr", ids: [A, B], ver: true }), "ltr").ver || leerSeleccion(JSON.stringify({ m: "ltr", ids: [A], ver: true }), "ltr").ver) F("2 · la comparación abierta no se recuerda, o se abre con uno solo");
    const cli = sinComentarios(leer("src/app/explorar/explorar-cliente.tsx"));
    // ⚠ ACTA (15-dic-2026, tanda de los tres hallazgos): la selección guarda además la dirección de la vuelta (`v`) y se lee con
    // seleccionAlEntrar (solo al volver o al recargar; ENLACES-MAPA §3 lo fija). Estos dos predicados leen la forma nueva; lo que vigilan
    // no cambió: se guarda por pestaña con su modalidad, y se escribe recién después de leerse.
    if (!/window\.sessionStorage\.setItem\(CLAVE_COMPARAR_MAPA, JSON\.stringify\(\{ m: filtros\.modalidad, ids: marcados, ver: verComparar, v: vueltaCmp\.current \}\)\)/.test(cli)) F("2 · la selección no se guarda por pestaña con su modalidad");
    if (!/useEffect\(\(\) => \{\s*if \(!cmpLeida\) return;\s*try \{ window\.sessionStorage\.setItem\(CLAVE_COMPARAR_MAPA/.test(cli) || !/const r = seleccionAlEntrar\(window\.sessionStorage\.getItem\(CLAVE_COMPARAR_MAPA\), filtros\.modalidad, [^\n]*\n\s*vueltaCmp\.current = r\.vuelta; setMarcados\(r\.ids\); setVerComparar\(r\.ver\);\n\s*\} catch [^\n]*\n\s*setCmpLeida\(true\);/.test(cli)) F("2 · la selección se escribe antes de leerse (se pierde al recargar)");
  }

  // ── 3 · LA TARJETA ──
  {
    const pin = sinComentarios(leer("src/app/explorar/tarjeta-pin.tsx"));
    if (!/const conEste = comparar\?\.modo === "eligiendo" && !comparar\.marcados\.includes\(p\.avisoId\);/.test(pin) || !/const botonComparar = comparar\?\.modo === "libre";/.test(pin)) F("3 · la tarjeta no distingue el modo de elegir");
    if (!/\{botonComparar && <button type="button" className="ex-cmp-agregar" onClick=\{\(\) => comparar!\.alComparar\(p\)\} data-explorar="comparar-agregar">\{COMPARAR_MAPA_COPY\.comparar\}<\/button>\}/.test(pin) || !/<div className="ex-cmp-fila" data-explorar="fila-acciones">/.test(pin)) F("3 · la tarjeta no lleva «Comparar» en la fila de borde (lámina 14a)");
    if (K.comparar !== "Comparar" || K.compararConEste !== "Comparar con este") F("3 · los textos de los botones no son los de las láminas");
    // Eligiendo (lámina 14c): «Comparar con este» es el principal (ex-cta) y «Ver este depto» el secundario; sin Invertir.
    const rama = pin.split("{conEste ? (")[1]?.split(") : dosPuertas ?")[0] ?? "";
    if (!/^\s*<>\s*<button type="button" className="ex-cta" onClick=\{\(\) => comparar!\.alCompararConEste\(p\)\} data-explorar="comparar-con-este">\{COMPARAR_MAPA_COPY\.compararConEste\}<\/button>/.test(rama) || !/className="ex-cmp-sec"/.test(rama) || /Invierte|invierte/.test(rama)) F("3 · eligiendo, «Comparar con este» no es el principal o «Ver este depto» no es el secundario (o queda Invertir)");
    if (!/\{!conEste && \(\(invierte && !dosPuertas\) \|\| botonComparar\) && \(/.test(pin)) F("3 · eligiendo, la fila de Invertir y Comparar sigue");
    if (!MOTIVOS_REGISTRO.includes("comparar" as never)) F("3 · «comparar» no es un motivo de registro");
    const hoja = textosHoja({ motivo: "comparar" as never, pin: null });
    if (hoja.cuerpo !== REGISTRO_COPY.cuerpoComparar || !/compara/i.test(String(hoja.cuerpo))) F("3 · la hoja de registro no dice para qué es la cuenta al comparar");
    const cli = sinComentarios(leer("src/app/explorar/explorar-cliente.tsx"));
    const empezar = cli.split("function empezarComparar(p: PinMapa) {")[1]?.split("\n  }")[0] ?? "";
    const conEsteF = cli.split("function compararConEste(p: PinMapa) {")[1]?.split("\n  }")[0] ?? "";
    if (!/^\s*if \(sinCuenta\) \{ pedirRegistro\("comparar", p\); return; \}/.test(empezar) || !/^\s*if \(sinCuenta\) \{ pedirRegistro\("comparar", p\); return; \}/.test(conEsteF)) F("3 · sin cuenta, comparar no pide la cuenta");
    if (!/if \(it && v\.motivo === "comparar"\) \{ setMarcados\(\[it\.avisoId\]\); setVerComparar\(false\); setSel\(null\); \}/.test(cli)) F("3 · de vuelta del alta, el depto tocado no queda marcado");
  }

  // ── 4 · EL MODO ──
  {
    const cli = sinComentarios(leer("src/app/explorar/explorar-cliente.tsx"));
    const empezar = cli.split("function empezarComparar(p: PinMapa) {")[1]?.split("\n  }")[0] ?? "";
    const conEsteF = cli.split("function compararConEste(p: PinMapa) {")[1]?.split("\n  }")[0] ?? "";
    // 1 · «Comparar» cierra la tarjeta y deja solo ese depto marcado; 3 · «Comparar con este» lo suma y abre la comparación.
    if (!/setMarcados\(\[p\.avisoId\]\);\s*setVerComparar\(false\);\s*setSel\(null\);/.test(empezar)) F("4 · «Comparar» no cierra la tarjeta ni marca el depto");
    if (!/setMarcados\(\(m\) => sumarSeleccion\(m, p\.avisoId\)\);\s*setSel\(null\);\s*setVerComparar\(true\);/.test(conEsteF)) F("4 · «Comparar con este» no lleva directo a la comparación");
    // ⚠ ACTA (09-dic-2026, tercera prueba del recorrido, punto C): «Quiero comparar deptos» deja el mapa eligiendo SIN depto marcado
    // (`armandoCmp`); la tarjeta pasa a «eligiendo» recién con el primero marcado, antes ofrece «Comparar» como siempre.
    if (!/const eligiendoCmp = \(marcados\.length > 0 \|\| armandoCmp\) && !verComparar;/.test(cli) || !/comparar=\{\{ modo: eligiendoCmp && marcados\.length > 0 && marcados\.length < COMPARAR_MAPA_MAX \? "eligiendo" : "libre", marcados, alComparar: empezarComparar, alCompararConEste: compararConEste \}\}/.test(cli)) F("4 · la tarjeta no sabe que se está eligiendo");
    // 2 · la franja de arriba (14b) y, con la tarjeta de otro abierta, con quién se compara (14c).
    // ⚠ ACTA (09-dic-2026, punto C): sin ninguno marcado, la franja pide el primero (`franjaPrimero`).
    if (K.franjaPrimero !== "Toca el primer depto que quieres comparar") F("4 · la franja sin marcados no pide el primero");
    if (!/const franjaCmp = !eligiendoCmp \? null : marcados\.length === 0 \? COMPARAR_MAPA_COPY\.franjaPrimero : tarjeta && sel && !marcados\.includes\(sel\)\s*\? franjaComparando\(/.test(cli) || !/: COMPARAR_MAPA_COPY\.franjaElegir;/.test(cli)) F("4 · la franja no dice qué hacer o con quién se compara");
    if (K.franjaElegir !== "Toca el depto con el que quieres compararlo") F("4 · la franja no dice «Toca el depto con el que quieres compararlo»");
    if (franjaComparando([{ nombre: "Los Leones", precioUF: 3691 }]) !== "Comparando con el de Los Leones, UF 3.691" || franjaComparando([{ nombre: "Los Leones, UF 3.691", precioUF: 3691 }]) !== "Comparando con el de Los Leones, UF 3.691" || franjaComparando([{ nombre: "Macul", precioUF: 1 }, { nombre: "Santa Ana", precioUF: 2 }]) !== "Comparando con el de Macul y el de Santa Ana") F("4 · la franja de «Comparando con …» no es la de la lámina 14c");
    if (!/\{vista === "mapa" && franjaCmp && \(\s*<div className="ex-cmp-franja" role="status" data-explorar="comparar-franja">\s*<p>\{sinCortarCodigo\(franjaCmp\)\}<\/p>\s*<button type="button" className="ex-cmp-salir" onClick=\{terminarComparar\}/.test(cli)) F("4 · la franja de arriba no está o su X no termina el modo");
    // Terminan el modo y limpian: la X, cambiar de modalidad y «Volver al mapa» (y ver un depto desde la comparación).
    // ⚠ ACTA (09-dic-2026, punto C): terminar también apaga el «armando» que deja Franco.
    if (!/const terminarComparar = \(\) => \{ setMarcados\(\[\]\); setVerComparar\(false\); setArmandoCmp\(false\); \};/.test(cli)) F("4 · terminar no limpia la selección");
    if (!/if \(modalidadCmp\.current !== filtros\.modalidad\) \{ modalidadCmp\.current = filtros\.modalidad; terminarComparar\(\); \}/.test(cli)) F("4 · cambiar de modalidad no termina el modo");
    if (!/alVolver=\{terminarComparar\}/.test(cli)) F("4 · «Volver al mapa» no termina el modo");
    // Salieron la tira y el «✓ En comparar»: no hay franja roja.
    if (/ex-cmp-tira|COMPARAR_MAPA_COPY\.tira|className="ex-cmp-agregar" aria-pressed/.test(cli + sinComentarios(leer("src/app/explorar/tarjeta-pin.tsx"))) || "tira" in K || "marcado" in K) F("4 · sigue la tira «Comparar N» o el «✓ En comparar»");
    const css = leer("src/app/explorar/explorar.css");
    const franja = css.match(/\n\.ex-cmp-franja \{([^}]*)\}/)?.[1] ?? "";
    const deComparar = [".ex-cmp-franja", ".ex-cmp-agregar", ".ex-cmp-sec", ".ex-cmp-salir"].map((sel) => css.match(new RegExp(`\\n\\${sel} \\{([^}]*)\\}`))?.[1] ?? "").join();
    if (!/background: #14181F;/.test(franja) || /#C8323C|signal-red|chip-v-b/i.test(deComparar)) F("4 · la franja o los botones de comparar van en rojo");
    if (!/\n\.ex-cmp-salir \{[^}]*width: 44px; height: 44px;/.test(css)) F("4 · la X de la franja mide menos de 44 px");
    // La franja ocupa el lugar del contador (no lo tapa: lo oculta mientras se elige).
    if (!/\.ex\[data-eligiendo-cmp="1"\] \.ex-contador \{ visibility: hidden; \}/.test(css) || !/data-eligiendo-cmp=\{franjaCmp \? "1" : undefined\}/.test(cli)) F("4 · la franja de comparar tapa el contador");
    // TANDA 7, PUNTO 2: el aviso de comparar no tapa el cartel del lugar. Con la franja, el cartel (y la pastilla de Franco) bajan debajo de
    // ella —su borde de arriba queda más abajo que el de abajo de la franja, con 12 px de aire— y se pliegan a su título.
    {
      const topArriba = Number(css.match(/\n\.ex\[data-eligiendo-cmp="1"\] \.as-arriba \{ top: (\d+)px; \}/)?.[1] ?? NaN);
      // El alto de la franja es el mayor entre su min-height y la X (44 px) más el relleno de arriba y de abajo (medido: 56 px en 390 × 844).
      const pad = (franja.match(/padding: (\d+)px (\d+)px (\d+)px/) ?? []).slice(1).map(Number);
      const altoFranja = Math.max(Number(franja.match(/min-height: (\d+)px;/)?.[1] ?? NaN), 44 + (pad[0] ?? NaN) + (pad[2] ?? NaN)), topFranja = Number(franja.match(/ top: (\d+)px;/)?.[1] ?? NaN);
      if (!(topArriba >= topFranja + altoFranja + 12)) F(`4 · el aviso de comparar tapa el cartel del lugar (tanda 7, punto 2): el cartel queda a ${topArriba} px y la franja termina en ${topFranja + altoFranja} px`);
      if (!/\n\.ex\[data-eligiendo-cmp="1"\] \.as-cartel-s, \.ex\[data-eligiendo-cmp="1"\] \.as-cartel-b \{ display: none; \}/.test(css)) F("4 · con el aviso de comparar, el cartel no se pliega a su título (tanda 7, punto 2)");
      // En el computador la franja no se mete bajo el panel de Franco (400 px a la derecha, a 16 px del borde): con el panel abierto, su borde
      // derecho (centro + la mitad del ancho) queda a la izquierda del panel. Medido a 1210 × 615: antes la ✕ quedaba bajo el panel.
      {
        const m = css.match(/\.ex:has\(\.as-hoja\) \.ex-cmp-franja \{ left: calc\(\(100% - (\d+)px\) \/ 2\); width: min\((\d+)px, calc\(100% - (\d+)px\)\); \}/);
        const hp = leer("src/app/explorar/asesoria/asesoria.css").match(/\.as-hoja \{ left: auto; right: (\d+)px;[^}]*width: (\d+)px;/);
        const panel = hp ? Number(hp[1]) + Number(hp[2]) : NaN;
        const ok = (W: number) => !m ? false : (W - Number(m[1])) / 2 + Math.min(Number(m[2]), W - Number(m[3])) / 2 <= W - panel - 12;
        if (!m || !Number.isFinite(panel) || ![768, 1024, 1210, 1280, 1366, 1920].every(ok)) F("4 · en el computador, la franja de comparar queda bajo el panel de Franco (tanda 7)");
      }
    }
    // TANDA 7, PUNTO 3: el modo comparar no se queda puesto. Un pedido de la persona (escrito o tocado) cuya respuesta no es comparar —ni el
    // comando «comparar» ni una respuesta sobre la comparación— lo apaga.
    {
      const ases = sinComentarios(leer("src/app/explorar/asesoria/asesoria.tsx"));
      const conv = sinComentarios(leer("src/app/explorar/asesoria/conversacion.tsx"));
      const ap = ases.split("const aplicarAcciones = ")[1]?.split("\n  };")[0] ?? "";
      if (!ap) F("4 · no encuentro aplicarAcciones en la asesoría (el extractor no corrió)");
      else if (!/const pedido = ev\?\.tipo === "dice" \|\| ev\?\.tipo === "toca";/.test(ap) || !/const sobreComparar = acciones\.some\(\(c\) => c\.tipo === "comparar"\) \|\| \(estado\.cmpMapa != null && estado\.cmpMapa\.turno === estado\.turno\);/.test(ap) || !/if \(pedido && !sobreComparar && p\.comparandoActivo\) p\.alTerminarComparar\?\.\(\);/.test(ap)) F("4 · un pedido que no es comparar no apaga el modo comparar (tanda 7, punto 3)");
      if (!/cbRef\.current\.alAcciones\(d\.acciones, d\.estado, d\.mensajes, ev\);/.test(conv) || !/alAcciones: \(acciones, estado, mensajes, ev\) => aplicarAcciones\(acciones, estado, mensajes, ev\)/.test(ases)) F("4 · la asesoría no sabe qué pedido trajo la respuesta (tanda 7, punto 3)");
      if (!/alTerminarComparar=\{terminarComparar\}/.test(cli)) F("4 · la página no le pasa a Franco cómo terminar el modo comparar (tanda 7, punto 3)");
    }
    // El pin marcado se distingue en el mapa (14b): se le pasan los marcados, los pinta en tinta con check y anillo, y son tocables.
    const mapa = sinComentarios(leer("src/app/explorar/mapa-explorar.tsx"));
    if (!/marcados=\{marcados\}/.test(cli)) F("4 · el mapa no recibe los marcados");
    const bloque = mapa.split("const marc = marcadosRef.current;")[1]?.split("} else revisionRef")[0] ?? "";
    if (!/, t = `✓ \$\{it\.texto\}`;/.test(bloque) || (bloque.match(/ctx\.roundRect\(/g) ?? []).length !== 3 || !/dibujosRef\.current = \[\.\.\.dibujos, \.\.\.extra\];/.test(bloque) || !/const claveNum = `\$\{\(marcados \?\? \[\]\)\.join\(\)\}\|/.test(mapa)) F("4 · el pin marcado no se distingue en el mapa (check, anillo, tocable, y se redibuja al cambiar)");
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
    // ⚠ ACTA 13-dic-2026: la vista recibe los pines con las cifras de los No conviene pedidas al servidor (§11); el flujo de los demás
    // sigue siendo el de su tarjeta (flujoComparar), y el plazo, el de la tarjeta.
    if (!/<CompararMapa pines=\{pinesVistaCmp\} uf=\{uf\} flujo=\{flujoVistaCmp\} str=\{filtros\.modalidad === "str"\} plazo=\{plazoComparar\}/.test(cli)
      || !cli.includes("const flujoVistaCmp = (p: PinMapa): number | null => (esNoCmp(p) && cifrasNoVigentes?.[p.avisoId] ? p.flujo : flujoComparar(p));")) F("5 · la vista no recibe el flujo y el plazo de la tarjeta");
    if (!/const plazoCmpPerfil = plazoVivo != null && plazoVivo < PLAZO_POR_DEFECTO && filtros\.plazo === PLAZO_POR_DEFECTO \? plazoVivo : null;/.test(cli) || !/plazo=\{plazoVivo != null && plazoVivo < PLAZO_POR_DEFECTO && filtros\.plazo === PLAZO_POR_DEFECTO \? plazoVivo : null\}/.test(cli)
      || !/const flujoComparar = \(p: PinMapa\): number \| null => \(plazoCmpPerfil != null \? flujosCmp\[p\.avisoId\] \?\? null : p\.flujo\);/.test(cli)) F("5 · el flujo de la comparación no es el de la tarjeta");
    if (!/alVer=\{\(p\) => \{ terminarComparar\(\); setCarrusel\(cercanos\(visibles, p\.avisoId\)\.map\(\(x\) => x\.avisoId\)\); setSel\(p\.avisoId\); \}\}/.test(cli)) F("5 · «Ver este depto» no vuelve al pin");
    // «Agregar otro depto» (14d): vuelve a elegir, hasta tres; con tres no está.
    if (!/alAgregar=\{marcados\.length < COMPARAR_MAPA_MAX \? \(\) => setVerComparar\(false\) : null\}/.test(cli) || !/\{alAgregar && <button type="button" className="ex-cmp-sec" onClick=\{alAgregar\} data-explorar="comparar-agregar-otro">\{K\.agregarOtro\}<\/button>\}/.test(v) || K.agregarOtro !== "Agregar otro depto") F("5 · falta «Agregar otro depto» (o sigue con tres)");
    // «Quitar» sigue en cada columna; con menos de dos, la comparación se cierra y se sigue eligiendo.
    if (!/alQuitar=\{\(id\) => \{ const resto = marcados\.filter\(\(x\) => x !== id\); setMarcados\(resto\); if \(resto\.length < 2\) setVerComparar\(false\); \}\}/.test(cli)) F("5 · «Quitar» no saca la columna");
    // Una sola letra, Inter: cada font-family del bloque es la de la app o hereda (la de `--font-body` es IBM Plex: la revisión visual la cazó).
    const fuentes = leer("src/app/explorar/explorar.css").slice(leer("src/app/explorar/explorar.css").indexOf("/* ── COMPARAR EN EL MAPA")).match(/font-family:[^;]*;/g) ?? [];
    if (!fuentes.length || fuentes.some((f) => f !== 'font-family: var(--font-ui), "Inter", system-ui, sans-serif;' && f !== "font-family: inherit;")) F("5 · la vista usa otra letra que Inter");
    // Las filas alineadas entre columnas (con tres, un nombre de dos líneas descuadraba todo lo de abajo; revisión visual a 390).
    // ⚠ ACTA (12-dic-2026, el identificador): el código es una fila más del subgrid (§9), así que son siete.
    if (!/\n\.ex-cmp-col \{[^}]*grid-row: span 7; grid-template-rows: subgrid;/.test(leer("src/app/explorar/explorar.css")) || !/<div className="ex-cmp-cols" style=\{\{ \["--ex-cmp-n" as string\]: cols\.length \}\}>/.test(v)) F("5 · las filas de las columnas no van alineadas");
    // Los botones miden 44 px como mínimo.
    const css = leer("src/app/explorar/explorar.css");
    for (const sel of [".ex-cmp-volver", ".ex-cmp-ver", ".ex-cmp-quitar"]) if (!new RegExp(`\\n\\${sel} \\{[^}]*min-height: 44px;`).test(css)) F(`5 · ${sel} mide menos de 44 px`);
    for (const sel of [".ex-cmp-agregar", ".ex-cmp-sec"]) if (!new RegExp(`\\n\\${sel} \\{[^}]*min-height: 48px;`).test(css)) F(`5 · ${sel} mide menos de 48 px (láminas 14a y 14c)`);
  }

  // ── 6 · FRANCO ES EL CÍRCULO (lámina 14) ──
  {
    const ap = sinComentarios(leer("src/app/explorar/asesoria/asesoria.tsx"));
    const acss = leer("src/app/explorar/asesoria/asesoria.css");
    // La franja fija salió: plegado, en el teléfono queda el círculo (salvo la 04 y la 07, que son tareas), y en el computador también.
    if (!/\} else \{\n\s*abajoPieza = <>\{fab\}\{burbujaEl\}<\/>;/.test(ap) || /barra-conversa|lineaConversa|data-asesoria="barra"/.test(ap)) F("6 · plegado, sigue la franja de la conversación en el teléfono");
    if (!/if \(esPC && !panelPC\) return <>\{pastillaFranco \|\| pastilla\}\{fab\}\{burbujaEl\}<\/>;/.test(ap) || !/const panelPC = esPC && \(vista === "chat" \|\| vista === "tres" \|\| !!e\?\.eligiendo\);/.test(ap)) F("6 · en el computador el panel no se cierra al círculo");
    if (!/className="as-cerrar-pc" onClick=\{plegar\}/.test(ap) || !/\.as-ver-mapa \{ display: none; \}\n\s*\.as-cerrar-pc \{ display: inline-flex; \}/.test(acss)) F("6 · en el computador el panel no tiene su X");
    if (!/if \(ev\.key === "Escape"\) plegarRef\.current\(\);/.test(ap)) F("6 · Escape no cierra la conversación");
    // Se extiende con una frase (la primera oración), se recoge sola y abre la conversación; sin perfil, invita una vez por pestaña.
    if (CIRCULO_COPY.invita !== "¿Te digo cuáles te alcanzan?" || !/const sinEmpezar = !e \|\| \(e\.cerrada && e\.paso === "gancho"\);/.test(ap) || !/sinEmpezar \? \(visible !== "entrada" && !p\.conPerfil \? CIRCULO_COPY\.invita : null\)/.test(ap)) F("6 · sin perfil el círculo no invita (o invita a quien ya tiene perfil)");
    if (fraseCorta("Te ayudo a encontrar un depto. Dime dónde buscar.") !== "Te ayudo a encontrar un depto." || fraseCorta("Cuesta UF 3.691 y rinde 6,3 %.") !== "Cuesta UF 3.691 y rinde 6,3 %.") F("6 · la frase del círculo no es la primera oración");
// ⚠ ACTA (18-dic-2026, paso 6 parte D): el círculo y su frase salieron a CirculoFranco (src/components/chrome) sin cambiar el marcado
    // (MI-PERFIL §15.1 compara el de ahora con el de antes): el mapa los dibuja con <BotonCirculo clase=…>/<BurbujaCirculo clase=…>.
    if (!/const t1 = window\.setTimeout\(\(\) => setBurbuja\(null\), espera \+ CIRCULO_MS\);/.test(leer("src/components/chrome/CirculoFranco.tsx")) || !/useBurbujaCirculo\(textoBurbuja, plegadoAhora && !p\.tapado, invitaB \? \{ esperaMs: CIRCULO_INVITA_MS, claveUnaVez: CLAVE_INVITA \} : null\)/.test(ap) || !/<BurbujaCirculo clase="as-raiz as-burbuja ph-no-capture" onClick=\{abrirCirculo\}/.test(ap)) F("6 · la frase no se recoge sola o tocarla no abre la conversación");
    // ⚠ ACTA 10-dic-2026 (tanda 6, B4, decisión de Fabrizio: «la burbuja tiene que quedar corta y entera»): el corte a tres líneas dejaba
    // la frase con «…». Ahora la frase la acorta fraseBurbuja (una frase, a lo más BURBUJA_MAX caracteres, unas cuatro líneas; lo fija
    // FRANCO-CELULAR §10) y el corte de CSS queda en cinco líneas, solo como red.
    if (!/\n\.as-burbuja-t \{ display: -webkit-box; -webkit-line-clamp: 5;/.test(acss) || !/fraseBurbuja\(/.test(ap)) F("6 · la frase del círculo no se corta a cinco líneas o no la acorta fraseBurbuja");
    // La franja de comparar no se monta con lo de abajo de Franco, y sobre la comparación el círculo sigue a la vista sin tapar.
    const css = leer("src/app/explorar/explorar.css");
    if (!/\.ex\[data-cmp="1"\] \.as-fab, \.ex\[data-cmp="1"\] \.as-burbuja, \.ex\[data-cmp="1"\] \.as-hoja \{ z-index: 42; \}/.test(css) || !/\.ex\[data-cmp="1"\] \.ex-cmp > \.ex-cmp-sec, \.ex\[data-cmp="1"\] \.ex-cmp-nota \{ margin-right: 72px; \}/.test(css) || !/\.ex\[data-cmp="1"\] \.as-burbuja \{ display: none; \}/.test(css)) F("6 · sobre la comparación el círculo de Franco no se ve, o tapa «Agregar otro depto»");
    const fuentes = (acss.match(/\n\.as-burbuja[^{]*\{[^}]*\}/g) ?? []).join("").match(/font-family:[^;]*;/g) ?? [];
    if (!fuentes.length || fuentes.some((f) => f !== 'font-family: var(--font-ui), "Inter", system-ui, sans-serif;')) F("6 · la frase del círculo usa otra letra que Inter");
  }
}

/** 7 · DOS COMUNAS (tanda 8). Aparte para leerse sola en el reporte de la rama. */
/** 8 · LO QUE FRANCO ANUNCIA, LA PANTALLA LO HACE (el identificador, 11-dic-2026; accion-pantalla.ts). En el preview, «compara el F-70397 con
 *  el F-74054» con el mapa en un solo depto dijo «Te los comparo.» y la pantalla quedó pidiendo tocar el primero: compararDesdeFranco se
 *  quedaba con los ids que tenía a la vista (`porId`). Ahora el plan pide al servidor lo que falta, y si no llega la conversación lo dice. */
/** §9 · LA CABECERA DE LAS COLUMNAS (el identificador, 12-dic-2026): el nombre arriba, el código en su propio renglón y sin el punto,
 *  alineado entre columnas; en notebook y escritorio, una línea solo si cabe en todas. Y en el teléfono ningún botón del mapa queda
 *  encima de la comparación. Fija la función y lo que la cablea en la vista, en el chat y en el CSS. */
export function runCabeceraCodigo(F: (m: string) => void): void {
  const pn = partirNombre;
  if (typeof pn !== "function") { F("9 · falta partirNombre (el nombre y el código por separado)"); return; }
  const a = pn("Pedro de Valdivia · F-19063");
  if (a.nombre !== "Pedro de Valdivia" || a.codigo !== "F-19063") F(`9 · partirNombre no separa el código sin el punto (${JSON.stringify(a)})`);
  const b = pn("Los Leones");
  if (b.nombre !== "Los Leones" || b.codigo !== null) F("9 · partirNombre inventa un código");
  const fc = formaCabecera;
  if (typeof fc !== "function") { F("9 · falta formaCabecera"); return; }
  if (fc([{ lleno: 100, caja: 200 }, { lleno: 100, caja: 200 }], 390) !== "apilado") F("9 · en el teléfono el código no va en su propio renglón aunque quepa");
  if (fc([{ lleno: 100, caja: 200 }, { lleno: 150, caja: 200 }], 1366) !== "linea") F("9 · en notebook, si cabe en todas, no va en una línea");
  if (fc([{ lleno: 100, caja: 200 }, { lleno: 201, caja: 200 }], 1366) !== "apilado") F("9 · en notebook, si en una no cabe, las otras no pasan a la forma del teléfono");
  if (fc([], 1366) !== "apilado") F("9 · sin columnas medidas debería quedar en la forma del teléfono");
  const v = sinComentarios(leer("src/app/explorar/comparar-mapa-vista.tsx"));
  if (!/<section ref=\{raiz\} className="ex-cmp" data-explorar="comparar" data-n=\{cols\.length\} data-forma=\{forma\}/.test(v)) F("9 · la vista no lleva la forma de la cabecera");
  if (!/<p className="ex-cmp-cod f-codigo" data-explorar="comparar-codigo">\{partes\.codigo \?\? ""\}<\/p>/.test(v)) F("9 · el código no tiene su propio renglón en la vista");
  if (!/setForma\(formaCabecera\(medidas, window\.innerWidth\)\)/.test(v) || !/new ResizeObserver\(medir\)/.test(v)) F("9 · la vista no mide si el nombre cabe en una línea (ni vuelve a medir al cambiar el ancho)");
  const css = leer("src/app/explorar/explorar.css");
  if (!/\n\.ex-cmp-col \{[^}]*grid-row: span 7; grid-template-rows: subgrid;/.test(css)) F("9 · el código no es una fila del subgrid (las columnas no quedan alineadas)");
  if (!/\.ex-cmp\[data-forma="apilado"\] \.ex-cmp-cod-linea \{ display: none; \}/.test(css) || !/\.ex-cmp\[data-forma="linea"\] \.ex-cmp-cod \{ display: none; \}/.test(css)) F("9 · las dos formas de la cabecera no se excluyen");
  if (!/\.ex\[data-cmp="1"\] \.ex-ver-lista, \.ex\[data-cmp="1"\] \.as-flotante, \.ex\[data-cmp="1"\] \.ex-capa-movil \{ display: none; \}/.test(css)) F("9 · un botón del mapa queda encima de la comparación");
  const t = sinComentarios(leer("src/components/franco/TarjetaComparacion.tsx"));
  if (!/<tr className="fs-cmp-codigos" aria-hidden="true">/.test(t) || !/<td key=\{i\} className="f-codigo" data-franco-cmp="codigo">\{partirNombre\(c\)\.codigo \?\? ""\}<\/td>/.test(t)) F("9 · en el chat el código no tiene su propio renglón");
  const tcss = leer("src/components/franco/tarjeta-sim.css");
  if (!/\.fs-cmp-tabla thead th \{[^}]*vertical-align: top;/.test(tcss)) F("9 · en el chat el nombre no va arriba");
  // Tres columnas a 360 (12-dic-2026, revisión en el navegador): «Universidad» se partía en «Universid / ad» y el «−» de «−$135.975» quedaba
  // solo en una línea. El nombre no se corta en cualquier letra, la tabla de tres achica letra y márgenes para caber, y el signo va unido.
  const th = tcss.match(/\.fs-cmp-tabla thead th \{[^}]*\}/)?.[0] ?? "";
  if (!th || /overflow-wrap: anywhere/.test(th) || !/hyphens: auto/.test(th) || !/<table className="fs-cmp-tabla" lang="es">/.test(t)) F("9 · en el chat el nombre se corta en cualquier letra (o sin guiones en español)");
  if (!/\.fs-cmp\[data-n="3"\] \.fs-cmp-tabla thead tr:first-child th \{ font-size: 11px; \}/.test(tcss) || !/\.fs-cmp\[data-n="3"\] \.fs-cmp-tabla tbody th \{ padding-right: 4px; \}/.test(tcss) || !/\.fs-cmp\[data-n="3"\] \.fs-cmp-tabla thead th, \.fs-cmp\[data-n="3"\] \.fs-cmp-tabla td \{ padding-left: 6px; \}/.test(tcss)) F("9 · la tabla de tres columnas no achica letra y márgenes para caber a 360");
  if (!/const entera = \(s: string\) => \(\/\\d\/\.test\(s\) \? s\.replace\(\/ \/g, "\\u00a0"\)\.replace\(\/\(\[−\+\]\)\(\?=\\\$\)\/g, "\$1\\u2060"\) : s\);/.test(t)) F("9 · en el chat el signo de una cifra puede quedar solo en una línea");
}

export function runAccionCumplida(F: (m: string) => void): void {
  const tiene = (xs: string[]) => (id: string) => xs.includes(id);
  const p1 = planCompararDesdeFranco(["a", "b"], { agregar: false, tiene: tiene(["a"]), max: 3 });
  if (p1.tipo !== "cargar" || p1.faltan.join() !== "b" || p1.ids.join() !== "a,b") F("8 · con un depto fuera de la vista, la pantalla no lo trae (pide tocar el primero)");
  const p2 = planCompararDesdeFranco(["a", "b"], { agregar: false, tiene: tiene([]), max: 3 });
  if (p2.tipo !== "cargar" || p2.faltan.length !== 2) F("8 · sin ninguno a la vista, la pantalla no los trae");
  if (planCompararDesdeFranco(["a", "b"], { agregar: false, tiene: tiene(["a", "b"]), max: 3 }).tipo !== "abrir") F("8 · con los dos a la vista no abre de una");
  if (planCompararDesdeFranco([], { agregar: false, tiene: tiene([]), max: 3 }).tipo !== "elegir") F("8 · sin ids no espera el primero");
  // El juez del banco: «Te los comparo.» con una orden que la pantalla no puede cumplir es una falla.
  if (!accionIncumplida("Te los comparo.", [{ tipo: "comparar", ids: ["a", "b"] }], { tiene: tiene([]), cargable: () => false, max: 3 }).length) F("8 · el juez no ve «Te los comparo» con deptos que no se pueden cargar");
  if (accionIncumplida("Te los comparo.", [{ tipo: "comparar", ids: ["a", "b"] }], { tiene: tiene(["a"]), cargable: () => true, max: 3 }).length) F("8 · el juez marca una comparación que la pantalla sí puede abrir");
  if (!accionIncumplida("El F-48213, La Moneda. Te lo muestro en el mapa.", [], { tiene: tiene([]), cargable: () => true, max: 3 }).length) F("8 · el juez no ve «Te lo muestro» sin la orden de mostrar");
  const cli = sinComentarios(leer("src/app/explorar/explorar-cliente.tsx"));
  const cmp = cli.slice(cli.indexOf("const compararDesdeFranco"), cli.indexOf("function empezarComparar"));
  if (!cmp.includes("planCompararDesdeFranco(ids, { agregar, tiene: tienePin, max: COMPARAR_MAPA_MAX })") || !/if \(plan\.tipo === "cargar" && !\(await traerPines\(plan\.faltan\)\)\) return false;/.test(cmp)) F("8 · la comparación de Franco no trae del servidor los deptos que la pantalla no tiene");
  if (/\.filter\(\(\w+\) => porId\.has\(\w+\)\)/.test(cmp)) F("8 · la comparación de Franco vuelve a quedarse solo con los deptos a la vista");
  if (!/const tienePin = \(id: string\) => porId\.has\(id\) \|\| conocidos\.has\(id\);/.test(cli)) F("8 · la pantalla no cuenta los pines que conoce fuera de la vista");
  if (!/fetch\("\/api\/explorar\/pines"/.test(cli) || !/setSueltos\(\(m\) => \(\{ \.\.\.m, \.\.\.Object\.fromEntries\(pines\.map/.test(cli)) F("8 · los pines traídos no quedan en la pantalla");
  if (!/const pinesComparar = useMemo\(\(\) => marcados\.map\(\(id\) => porId\.get\(id\) \?\? conocidos\.get\(id\)\)/.test(cli)) F("8 · la comparación no dibuja los deptos traídos");
  if (!/if \(ids && !filtroAsesoria\?\.perfil\) return deIds\(ids\);/.test(cli) || !/\.map\(\(id\) => conocidos\.get\(id\)\)/.test(cli)) F("8 · «Te lo muestro en el mapa» deja el mapa vacío con un depto que no es Comprar");
  // 8c · La frase de la vista de comparación no deja el «%» solo en un renglón ni parte el código (360 px, revisión del paso 3).
  const vistaCmp = sinComentarios(leer("src/app/explorar/comparar-mapa-vista.tsx"));
  if (!/const sinCortarFrase = \(t: string\) => sinCortarCodigo\(t\)\.replace\(\/\(\\d\) %\/g, "\$1\\u00a0%"\);/.test(vistaCmp) || !/data-explorar="comparar-frase">\{fuerte && <b>\{sinCortarFrase\(fuerte\)\}<\/b>\}\{sinCortarFrase\(resto\)\}<\/p>/.test(vistaCmp)) F("8c · la frase de la comparación puede dejar el «%» solo o partir el código");
  // 8b · El código en la tabla oscura del chat se lee (el gris de las páginas claras no se veía sobre el fondo oscuro).
  const css = leer("src/components/franco/tarjeta-sim.css").replace(/\/\*[^]*?\*\//g, "");
  // ⚠ ACTA (12-dic-2026): el código pasó a su propia fila de la tabla (§9); el color tenue sobre el fondo oscuro sigue.
  if (!/\.fs-cmp-tabla \.fs-cmp-codigos td \{[^}]*color: inherit; opacity: \.7;/.test(css)) F("8b · el código queda gris sobre la tabla oscura del chat");
  const ases = sinComentarios(leer("src/app/explorar/asesoria/asesoria.tsx"));
  if (!/Promise\.resolve\(p\.alComparar\?\.\(c\.ids, c\.agregar === true\)\)\.then\(\(ok\) => \{ if \(ok === false\) cv\.decirLocal\(CONVERSA_COPY\.noAbriComparar\); \}\)/.test(ases)) F("8 · si la pantalla no pudo abrir la comparación, la conversación no lo dice");
}

export function runDosComunas(F: (m: string) => void): void {
  const Z = (o: Partial<ZonaCmp> & { nombre: string }): ZonaCmp => ({ tipo: "comuna", convienen: 9, alcanzan: 9, precio: 2390, rinde: 5.7, ...o });
  const flo = Z({ nombre: "La Florida", convienen: 168, alcanzan: 168, rinde: 5.7 }), mac = Z({ nombre: "Macul", convienen: 91, alcanzan: 91, rinde: 5.6 });
  // La conclusión (lámina 18): nombra a la que gana en lo distinto; empate no cuenta; divididas, en qué gana cada una; nunca elige.
  const casos: Array<[string, string, string]> = [
    ["la de la lámina", conclusionZonas([flo, mac], true), "Rinde un poco más La Florida, y en las dos te alcanzan todos los que convienen."],
    ["el orden no cambia a la que gana", conclusionZonas([mac, flo], true), "Rinde un poco más La Florida, y en las dos te alcanzan todos los que convienen."],
    ["la misma gana en dos cosas, nombrada una vez", conclusionZonas([Z({ nombre: "Ñuñoa", rinde: 6.4, precio: 2400 }), Z({ nombre: "Macul", rinde: 5.2, precio: 3100 })], false), "Rinde más Ñuñoa, y ahí el típico cuesta menos."],
    ["parejas", conclusionZonas([Z({ nombre: "San Miguel", rinde: 6 }), Z({ nombre: "San Joaquín", rinde: 6 })], false), "Están parejas: rinden y cuestan casi lo mismo."],
  ];
  for (const [k, v, esp] of casos) if (v !== esp) F(`7 · conclusión, ${k}: «${v}» (esperada «${esp}»)`);
  const div = conclusionZonas([Z({ nombre: "Ñuñoa", rinde: 5.2, precio: 2400 }), Z({ nombre: "Macul", rinde: 6.1, precio: 3100 })], false);
  if (!/Macul/.test(div) || !/Ñuñoa/.test(div) || !/rinde/i.test(div) || !/cuesta/i.test(div)) F(`7 · divididas, la conclusión no dice en qué gana cada una («${div}»)`);
  for (const t of [...casos.map((c) => c[1]), div]) if (/recomiend|te conviene más|elige|quédate/i.test(t)) F(`7 · la conclusión elige comuna («${t}»)`);
  // La tabla: el mismo bloque de los deptos. Destaca el rinde que gana y el típico más bajo; los conteos no. Pie y «Te alcanzan» solo con perfil.
  const t1 = tablaZonas([flo, mac], 4140), t0 = tablaZonas([flo, mac], null);
  // ⚠ ACTA 16-dic-2026 (ajustes de Fabrizio al paso 6, punto 2): «Rinde» y «Rinde al año» del mapa y de Comparar pasan a «Rinde al año (bruto)» (RINDE_BRUTO); la tarjeta lleva la cifra sola («5,8 %»).
  if (t1.filas.map((f) => f.k).join() !== "Convienen,Te alcanzan,Precio típico,Rinde al año (bruto)" || t1.nota !== "Con tu perfil: llegas hasta UF 4.140.") F("7 · con perfil, la tabla no trae sus cuatro filas o su pie");
  if (t0.filas.map((f) => f.k).join() !== "Convienen,Precio típico,Rinde al año (bruto)" || t0.nota !== "") F("7 · sin perfil, la tabla trae «Te alcanzan» o el pie");
  if (t1.filas.find((f) => f.k === "Rinde al año (bruto)")?.mejor !== 0 || t1.filas.filter((f) => f.k !== "Rinde al año (bruto)" && f.k !== "Precio típico").some((f) => f.mejor !== -1)) F("7 · la tabla no destaca el rinde que gana, o destaca un conteo");
  if (tablaZonas([Z({ nombre: "A", precio: 3000 }), Z({ nombre: "B", precio: 2500 })], null).filas.find((f) => f.k === "Precio típico")?.mejor !== 1 || t1.filas.find((f) => f.k === "Precio típico")?.mejor !== -1) F("7 · el típico más bajo no va destacado, o un empate de precio se destaca");
  const ms = mensajesDe([{ p: "zonas_tabla", d: { texto: ZONAS_COPY.frase(true), ...t1, zonas: [{ tipo: "comuna", nombre: "La Florida" }, { tipo: "comuna", nombre: "Macul" }] } }] as never, 1, () => "");
  if (ms.length !== 1 || ms[0].tipo !== "comparacion_mapa" || (ms[0] as { texto: string }).texto !== "Estas son las dos comunas, lado a lado.") F("7 · la tabla de comunas no sale como el bloque comparacion_mapa de los deptos");
  // El hilo: el bloque nuevo de las mismas dos zonas reemplaza al de antes; el de otras zonas y el de deptos se quedan.
  const bloque = (zonas: string[] | null, ids: string[] = []): MensajeHilo => ({ quien: "franco", m: { tipo: "comparacion_mapa", columnas: [], filas: [], texto: "", nota: "", ids, ...(zonas ? { zonas: zonas.map((n) => ({ tipo: "comuna" as const, nombre: n })) } : {}) } } as unknown as MensajeHilo);
  const hilo = [bloque(["La Florida", "Macul"]), bloque(["Ñuñoa", "Providencia"]), bloque(null, ["a", "b"])];
  const queda = sinBloquesViejos(hilo, [bloque(["Macul", "La Florida"])]);
  if (queda.length !== 2 || queda.some((x) => x === hilo[0])) F("7 · el bloque nuevo de las mismas zonas no reemplaza al de antes (o se lleva otros)");
  if (idAbrirZonas([{ tipo: "comuna", nombre: "La Florida" }, { tipo: "estacion", nombre: "Manquehue" }]) !== "cmpz-abrir:c~La Florida|e~Manquehue") F("7 · el toque de «Abrir la comparación» no lleva las dos zonas");
  // La pantalla: el cartel con su X, que vuelve a lo anterior; un pedido que no es de la comparación la cierra; el mapa recibe las zonas.
  if (ZONAS_COPY.cartel(true) !== "Comparando dos comunas" || ZONAS_COPY.salir !== "Salir de la comparación") F("7 · el cartel no dice «Comparando dos comunas» o su X otra cosa");
  const ap = sinComentarios(leer("src/app/explorar/asesoria/asesoria.tsx"));
  const cartelZ = ap.match(/\{vistaFranco\.zonas \? \([^]*?\) : cartel \? \(/)?.[0] ?? "";
  if (!/<p className="as-cartel-t">\{vistaFranco\.zonas\.map\(\(z\) => z\.nombre\)\.join\(" y "\)\}<\/p>/.test(cartelZ) || !/ZONAS_COPY\.cartel\(/.test(cartelZ) || !/className="as-cartel-x" aria-label=\{ZONAS_COPY\.salir\} onClick=\{salirDeZonas\}/.test(cartelZ)) F("7 · el cartel de las dos comunas no tiene sus nombres, su subtítulo o su X");
  if (!/const salirDeZonas = \(\) => \{ setVistaFranco\(antesDeZonas\.current\); antesDeZonas\.current = null; \};/.test(ap) || !/if \(c\.zonas && !vistaFranco\?\.zonas\) antesDeZonas\.current = vistaFranco; setVistaFranco\(c\);/.test(ap)) F("7 · la X no vuelve a lo que el mapa mostraba antes");
  if (!/const sobreZonas = estado\.cmpZonas != null && estado\.cmpZonas\.turno === estado\.turno;\n\s*if \(pedido && !sobreZonas && vistaFranco\?\.zonas && !acciones\.some\(\(c\) => c\.tipo === "mostrar" \|\| c\.tipo === "limpiar" \|\| c\.tipo === "volver"\)\) salirDeZonas\(\);/.test(ap)) F("7 · un pedido que no es de la comparación no la cierra");
  if (!/\{!vistaFranco\.zonas && <button type="button" className="as-flotante as-volver-franco"/.test(ap)) F("7 · el cartel de las comunas trae además «Volver al mapa»");
  if (!/zona: vistaFranco\?\.lugar \?\? null, zonas: vistaFranco\?\.zonas \?\? null,/.test(ap) || !/zonas=\{filtroAsesoria\?\.zonas \?\? null\}/.test(leer("src/app/explorar/explorar-cliente.tsx"))) F("7 · las dos zonas no llegan al mapa");
  if (!/if \(zonas\?\.length === 2\) \{ tocarConversa\(\{ id: idAbrirZonas\(zonas\)/.test(ap) || !/onClick=\{\(\) => alAbrir\(m\.ids, m\.zonas\)\}/.test(leer("src/components/franco/TarjetaComparacion.tsx"))) F("7 · «Abrir la comparación» de las comunas no vuelve a encuadrarlas");
  const mapa = sinComentarios(leer("src/app/explorar/mapa-explorar.tsx"));
  const efecto = mapa.match(/const zonasObjRef = [^]*?\}, \[claveZonas\]\);/)?.[0] ?? "";
  if (!efecto || !/for \(const z of zonas\)/.test(efecto) || !/caja = caja \? \{ s: Math\.min\(caja\.s, k\.s\)/.test(efecto) || !/map\.fitBounds\(new g\.maps\.LatLngBounds\(\{ lat: caja\.s, lng: caja\.w \}, \{ lat: caja\.n, lng: caja\.e \}\)/.test(efecto) || !/new g\.maps\.Marker\(\{\n?\s*map, position: \{ lat: k\.n,/.test(efecto) || (efecto.match(/new g\.maps\.Polygon\(/g) ?? []).length !== 2) F("7 · el mapa no dibuja el borde y el nombre de cada zona, o no las encuadra juntas");
  if (!/\n\.as-cartel-x \{[^}]*width: 44px; height: 44px;/.test(leer("src/app/explorar/asesoria/asesoria.css"))) F("7 · la X del cartel mide menos de 44 px");
}

/** §10 · UNA RAYA SOLA NO EXPLICA NADA (12-dic-2026, punto 3 de Fabrizio: Las Condes contra Vitacura con tope UF 4.140, «Rinde al año» con
 *  raya en las dos y el precio de Vitacura también). La regla: con tope, el precio típico es el de los que le alcanzan si son al menos 3, y
 *  el rinde si al menos 8 tienen rinde; si no llegan, la cifra es la de los que convienen y el pie lo dice. Dos cifras de bases distintas no
 *  se destacan ni se declaran ganadoras. Y «¿Cuánto rinden aquí?» nunca calla: el rinde de los que convienen, o que son muy pocos. */
export function runRespaldoZonas(F: (m: string) => void): void {
  // La regla, sobre la función que arma las cifras de cada zona.
  const vit = tipicoConRespaldo({ leAlcanzan: 0, tipicoAlcanzan: { precioUF: null, rindePct: null }, precioMedianoUF: 5200, rindePct: 4.1 });
  const lc = tipicoConRespaldo({ leAlcanzan: 7, tipicoAlcanzan: { precioUF: 3137, rindePct: null }, precioMedianoUF: 4300, rindePct: 5.4 });
  const sinTope = tipicoConRespaldo({ leAlcanzan: null, tipicoAlcanzan: null, precioMedianoUF: 4300, rindePct: 5.4 });
  // ⚠ ACTA 13-dic-2026 (decisión de Fabrizio: «cada columna usa un solo grupo»): el 12-dic Las Condes mostraba el precio de los 7 que le
  // alcanzan con el rinde de los que convienen. Ahora, si los que le alcanzan no dan las dos cifras, toda la columna es de los que convienen.
  const ok = tipicoConRespaldo({ leAlcanzan: 20, tipicoAlcanzan: { precioUF: 2900, rindePct: 5.8 }, precioMedianoUF: 4300, rindePct: 5.4 });
  if (vit.precio !== 5200 || vit.rinde !== 4.1 || !vit.deConvienen) F(`10 · sin ninguno que le alcance, la columna no es de los que convienen (${JSON.stringify(vit)})`);
  if (lc.precio !== 4300 || lc.rinde !== 5.4 || !lc.deConvienen) F(`10 · con 7 que le alcanzan y sin su rinde, la columna mezcla grupos (${JSON.stringify(lc)})`);
  if (ok.precio !== 2900 || ok.rinde !== 5.8 || ok.deConvienen) F(`10 · con las dos cifras de los que le alcanzan, la columna no es la de ellos (${JSON.stringify(ok)})`);
  if (sinTope.deConvienen) F("10 · sin tope, la columna se marca como de los que convienen (ya lo es, sin pie)");
  // El cableado: la comparación de zonas arma sus columnas con esa función.
  const dec = sinComentarios(leer("src/lib/franco-conversa/base/decidir.ts"));
  const cz = dec.match(/function compararZonas\([^]*?\n\}/)?.[0] ?? "";
  if (!/alcanzan: medidas\[i\]\.leAlcanzan, \.\.\.tipicoConRespaldo\(medidas\[i\]\) \}\)/.test(cz)) F("10 · la comparación de zonas no arma sus cifras con tipicoConRespaldo");
  // La tabla y su pie.
  const Z = (o: Partial<ZonaCmp> & { nombre: string }): ZonaCmp => ({ tipo: "comuna", convienen: 30, alcanzan: 7, precio: 3137, rinde: 5.4, ...o });
  const a = Z({ nombre: "Las Condes", convienen: 36, precio: 4300, deConvienen: true });
  const b = Z({ nombre: "Vitacura", convienen: 12, alcanzan: 0, precio: 5200, rinde: 4.1, deConvienen: true });
  const c = Z({ nombre: "Ñuñoa", convienen: 40, alcanzan: 20, precio: 2900, rinde: 5.8 });
  const t = tablaZonas([a, b], 4140);
  if (t.filas.some((f) => f.v.includes("—"))) F(`10 · la tabla todavía muestra una raya con cifras de los que convienen (${JSON.stringify(t.filas)})`);
  // El pie: la línea del perfil y UNA frase corta para las columnas de los que convienen (una para las dos si son las dos).
  const pies: Array<[string, string, string]> = [
    ["las dos columnas", t.nota, "Con tu perfil: llegas hasta UF 4.140. Las Condes y Vitacura: cifras de los que convienen, porque te alcanzan pocos."],
    ["una columna", tablaZonas([a, c], 4140).nota, "Con tu perfil: llegas hasta UF 4.140. Las Condes: cifras de los que convienen, porque te alcanzan pocos."],
    ["ninguno le alcanza", tablaZonas([c, b], 4140).nota, "Con tu perfil: llegas hasta UF 4.140. Vitacura: cifras de los que convienen, porque no te alcanza ninguno."],
  ];
  for (const [k, v, esp] of pies) if (v !== esp) F(`10 · el pie, ${k}: «${v}» (esperado «${esp}»)`);
  // Dos columnas del mismo grupo se comparan; de grupos distintos, no se destacan ni se declara ganadora.
  if (t.filas.find((f) => f.k === "Precio típico")?.mejor !== 0 || t.filas.find((f) => f.k === "Rinde al año (bruto)")?.mejor !== 0) F("10 · dos columnas de los que convienen no se destacan entre sí");
  const mixta = tablaZonas([a, c], 4140);
  if (mixta.filas.some((f) => f.mejor !== -1)) F("10 · se destaca una cifra de una columna contra otra que sale de otro grupo");
  if (/cuesta (un poco )?menos|rinde (un poco )?más/.test(conclusionZonas([a, c], true))) F("10 · la conclusión declara ganadora a una zona contra otra de otro grupo");
  if (!/no salen de los mismos deptos/.test(respuestaZonas("precio", [a, c], true)) || /cuesta menos en/.test(respuestaZonas("precio", [a, c], true))) F("10 · «¿y el precio?» compara columnas de grupos distintos sin decirlo");
  if (tablaZonas([Z({ nombre: "A" }), Z({ nombre: "B" })], 4140).nota !== "Con tu perfil: llegas hasta UF 4.140.") F("10 · sin respaldo, el pie dice algo más que el tope");
  // La raya que queda (ni los que convienen alcanzan), también sin perfil: La Reina con 7 que convienen y rinde sin cifra (revisión en el navegador).
  const reina = tablaZonas([Z({ nombre: "Las Condes", alcanzan: null, convienen: 203 }), Z({ nombre: "La Reina", alcanzan: null, convienen: 7, rinde: null })], null);
  if (reina.nota !== "En La Reina convienen 7, muy pocos para saber cuánto rinde el típico.") F(`10 · una raya sin perfil no dice por qué («${reina.nota}»)`);
  // «¿Cuánto rinden aquí?» en la zona: el de los que convienen, marcado, o que son muy pocos.
  const conv = PLANTILLAS.mostrar_zona_precio.variantes[0]({ alcanzan: true, donde: "Providencia", lugar: "en Providencia", n: 7, precio: 2700, rinde: null, rindeConv: 5.5 } as never);
  const pocos = PLANTILLAS.mostrar_zona_precio.variantes[0]({ alcanzan: true, donde: "Ñuñoa", lugar: "en Ñuñoa", n: 5, precio: 2510, rinde: null, rindeConv: null, pocosRinde: true } as never);
  if (!/los que convienen aquí rinden 5,5 % al año/i.test(conv)) F(`10 · la zona no da el rinde de los que convienen cuando los que alcanzan no llegan («${conv}»)`);
  if (!pocos.toLowerCase().includes(POCOS_RINDE)) F(`10 · «¿Cuánto rinden aquí?» sin cifra no dice que son muy pocos («${pocos}»)`);
  if (!/pocosRinde: o\.pregunta === "rinde" && tipicoDe\(z\)\.rinde == null && z\.rindePct == null/.test(dec)) F("10 · decidir no avisa a la plantilla cuando pregunta el rinde y no hay");
}

/** §11 · LAS CIFRAS DEL NO CONVIENE EN LA VISTA (13-dic-2026, decisión de Fabrizio): la vista pide al servidor las cifras de los No conviene
 *  de la comparación (las mismas del chat), solo con cuenta, y solo las usa en esas columnas; la tarjeta del mapa sigue sin cifras. Que la
 *  vista y el chat digan lo mismo lo prueba el banco (VC-01); acá, la regla de la función y que la pantalla la use. */
function runCifrasNo(F: (m: string) => void): void {
  const p = (avisoId: string, veredicto: string) => ({ avisoId, veredicto, arriendo: null as number | null, flujo: null as number | null });
  const srv = { a: { arriendo: 700_000, flujo: 20_000 }, b: { arriendo: 265_000, flujo: -135_975 } };
  const [a, b, c] = conCifrasDelServidor([p("a", "COMPRAR"), p("b", "BUSCAR OTRA"), p("c", "BUSCAR OTRA")], (x) => x.veredicto !== "COMPRAR", srv);
  if (b.arriendo !== 265_000 || b.flujo !== -135_975) F("11 · el No conviene de la comparación no toma las cifras del servidor");
  if (a.arriendo !== null || a.flujo !== null) F("11 · un Comprar cambia sus cifras por las del servidor (solo los No conviene las piden)");
  if (c.arriendo !== null) F("11 · un No conviene sin respuesta del servidor inventa cifras");
  if (conCifrasDelServidor([p("b", "BUSCAR OTRA")], () => true, null)[0].arriendo !== null) F("11 · sin respuesta del servidor (o sin cuenta) aparecen cifras");
  const cli = sinComentarios(leer("src/app/explorar/explorar-cliente.tsx"));
  if (!cli.includes("<CompararMapa pines={pinesVistaCmp} uf={uf} flujo={flujoVistaCmp}")) F("11 · la vista de comparar no recibe los pines con las cifras del servidor");
  if (!cli.includes("const pinesVistaCmp = useMemo(() => conCifrasDelServidor(pinesComparar, esNoCmp, cifrasNoVigentes)")) F("11 · los pines de la vista no pasan por conCifrasDelServidor");
  if (!cli.includes('const claveCifrasNo = comparandoChat && !sinCuenta && pinesComparar.some((p) => claseDePin(p) === "no")')) F("11 · las cifras se piden sin cuenta o sin un No conviene en la comparación");
  const ef = cli.slice(cli.indexOf("useEffect(() => {\n    if (!claveCifrasNo) return;"), cli.indexOf("const cifrasNoVigentes"));
  if (!ef.includes('fetch("/api/explorar/pines"') || !ef.includes("comparando: JSON.parse(claveCifrasNo)")) F("11 · la vista no pide las cifras a la ruta de los pines con las condiciones de la comparación");
  if (!cli.includes("const cifrasNoVigentes = cifrasNo && cifrasNo.clave === claveCifrasNo ? cifrasNo.cifras : null;")) F("11 · se usan cifras pedidas con otras condiciones (otro pie, otro plazo u otra selección)");
  const ruta = sinComentarios(leer("src/app/api/explorar/pines/route.ts"));
  if (!ruta.includes("user ? pines : pines.map((x) => ({ ...x, flujo: null, arriendo: null }))")) F("11 · la ruta de los pines entrega cifras sin sesión");
}

/** Para el runner del QUICK: imprime su encabezado y sus fallas, y devuelve cuántas. */
/** «PONES AL MES» SIN SIGNO (12-dic-2026, pedido de Fabrizio: se vio «Pones al mes −$135.975» con el F-79373). Con «Pones» el signo
 *  sobra; «Te sobran al mes» sigue con su +. La vista usa cifraAlMes en la celda y el rótulo; la tarjeta del mapa ya iba sin signo. */
export function runPonesSinSigno(F: (m: string) => void): void {
  const pones = cifraAlMes(-135975), sobran = cifraAlMes(99047), cero = cifraAlMes(0), nada = cifraAlMes(null);
  // ⚠ ACTA 15-dic-2026 (paso 6 del recorrido, punto 3): a miles. «Pones al mes $136.000» sin signo y «Te sobran al mes +$99.000».
  if (pones.et !== "Pones al mes" || pones.v !== "$136.000") F(`9 · «Pones al mes» con −135.975 dice «${pones.et} ${pones.v}» (va sin signo y a miles: «$136.000»)`);
  if (sobran.et !== "Te sobran al mes" || sobran.v !== "+$99.000") F(`9 · «Te sobran al mes» con 99.047 dice «${sobran.et} ${sobran.v}» (sigue con su +)`);
  if (cero.et !== "Te sobran al mes" || cero.v !== "+$0" || nada.v !== "—") F(`9 · el cero o el sin dato cambian de forma («${cero.et} ${cero.v}», «${nada.v}»)`);
  const vista = leer("src/app/explorar/comparar-mapa-vista.tsx");
  if (!vista.includes("<dt>{cifraAlMes(c.flujo).et}</dt>") || !vista.includes("data-explorar=\"comparar-flujo\">{cifraAlMes(c.flujo).v}</dd>")) F("9 · la celda de la comparación no usa cifraAlMes (rótulo y cifra)");
  const tarjeta = leer("src/app/explorar/tarjeta-pin.tsx");
  if (!tarjeta.includes("{neg ? TARJETA_COPY.pones : TARJETA_COPY.teSobran}") || !tarjeta.includes("`$${miles(Math.abs(aMilesMes(flujoVisto)))}`")) F("9 · la tarjeta del mapa dejó de decir «Pones al mes» con la cifra sin signo");
}

export async function runCompararMapaTier(): Promise<{ hard: number }> {
  console.log("\n─── TIER COMPARAR-MAPA (comparar en tres toques: la frase de quién gana con su condición, hasta tres por modalidad, la tarjeta de las láminas 14a y 14c, la franja con su X, el pin marcado, «Agregar otro depto», y Franco como círculo · 0 tokens) ───");
  const fallas: string[] = [];
  await runCompararMapa((m) => fallas.push(m));
  runDosComunas((m) => fallas.push(m));
  runAccionCumplida((m) => fallas.push(m));
  runCabeceraCodigo((m) => fallas.push(m));
  runRespaldoZonas((m) => fallas.push(m));
  runCifrasNo((m) => fallas.push(m));
  runPonesSinSigno((m) => fallas.push(m));
  for (const f of fallas) console.log(`  ✗ ${f}`);
  console.log(fallas.length ? `  ${fallas.length} falla(s) dura(s)` : "  ✓ COMPARAR-MAPA en orden");
  return { hard: fallas.length };
}

if (process.argv[1]?.endsWith("comparar-mapa-catch-test.ts")) {
  const fallas: string[] = [];
  void runCompararMapa((m) => fallas.push(m), { mostrar: process.argv.includes("--mostrar") }).then(() => {
    runDosComunas((m) => fallas.push(m));
    runAccionCumplida((m) => fallas.push(m));
    runCabeceraCodigo((m) => fallas.push(m));
    runRespaldoZonas((m) => fallas.push(m));
    runCifrasNo((m) => fallas.push(m));
    runPonesSinSigno((m) => fallas.push(m));
    for (const f of fallas) console.log(`  ✗ ${f}`);
    console.log(fallas.length ? `  ${fallas.length} falla(s)` : "  ✓ COMPARAR-MAPA en orden");
    process.exit(fallas.length ? 1 : 0);
  });
}
