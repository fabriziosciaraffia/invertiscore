// ──────────────────────────────────────────────────────────────────────────────────
// TIER ENLACES-MAPA · LOS TRES HALLAZGOS DEL RECORRIDO (15-dic-2026, decisión de Fabrizio tras la fase 0 del paso 2). Corre dentro del
// QUICK. Puro y estático: no escribe en la base, no lee el mapa (ni gasta su cupo) ni llama al modelo. Cada bloque se verificó en rojo
// mutando la línea que vigila (el reporte de la rama dice cuál).
//  1 · `?a=` de un aviso que salió del mapa: la misma hoja «ya no está» del enlace compartido, con «Ver tu informe» si la persona lo
//      tiene (renta larga o corta, cada una con su página); sin enlace compartido; y la selección se limpia cuando el id no existe.
//  2 · `?n=10` sin `a`: el mapa normal, sin franja ni texto (los filtros globales, sin enlace compartido, sin aviso del enlace).
//  3 · El modo comparar se restaura solo al volver («atrás» o «Volver al mapa», que caen en la dirección anotada al ir al informe) o al
//      recargar esa página; cualquier otra entrada empieza sin selección.
// ──────────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { aperturaDelEnlace, bienvenidaSeVe, hrefInforme, ENLACE_COPY, type AvisoDelEnlace } from "../../../src/lib/explorar/abrir-aviso";
import { seleccionAlEntrar } from "../../../src/lib/explorar/comparar-mapa";
import { portalDeUrl, urlDePortal, type PinMapa } from "../../../src/lib/explorar/portal";
import { compartidoDeUrl } from "../../../src/lib/explorar/enlace-compartido";
import { deptoDeFilaGuardada } from "../../../src/lib/explorar/fila-guardada";
import { lineaConPrecio, parecidosQueDan } from "../../../src/lib/explorar/compartir";
import type { DeptoCompartido } from "../../../src/lib/explorar/compartir";

const leer = (p: string) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");
const sinComentarios = (s: string) => s.replace(/\/\*[^]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");

const A = "aaaaaaaa-0000-4000-8000-000000000001";
const P = (id: string, o: Partial<PinMapa> = {}): PinMapa => ({ avisoId: id, comuna: "Ñuñoa", dormitorios: 2, banos: 1, m2: 52, precioUF: 3100, lat: -33.45, lng: -70.6, veredicto: "COMPRAR", score: 80, flujo: 20000, ...o } as PinMapa);
const DEPTO: DeptoCompartido = { comuna: "Ñuñoa", tipologia: "2D1B", m2: 52, precioUF: 3100, dormitorios: 2, lat: -33.45, lng: -70.6 };

export function runEnlacesMapa(F: (m: string) => void): void {
  // ── 1 · EL `?a=` DE UN AVISO QUE SALIÓ ──
  {
    const fuera: AvisoDelEnlace = { avisoId: A, fuera: true, depto: DEPTO, informe: { id: "i1", href: "/analisis/i1" } };
    const vivo: AvisoDelEnlace = { avisoId: A, fuera: false, depto: null, informe: null };
    const parecido = P("bbbbbbbb-0000-4000-8000-000000000002");
    if (aperturaDelEnlace({ aviso: fuera, avisoId: A, enMapa: true, completo: false, visibles: [] }).tipo !== "pin") F("1 · un pin que está en el mapa no abre su tarjeta");
    const caido = aperturaDelEnlace({ aviso: fuera, avisoId: A, enMapa: false, completo: false, visibles: [parecido] });
    if (caido.tipo !== "caido") F("1 · un aviso que salió no abre la hoja «ya no está» (aunque falte la segunda parte del pedido)");
    else {
      if (caido.informe?.href !== "/analisis/i1") F("1 · la hoja no lleva al informe que la persona tiene");
      if (!caido.parecidos.some((p) => p.avisoId === parecido.avisoId)) F("1 · la hoja no ofrece los parecidos");
    }
    if (aperturaDelEnlace({ aviso: vivo, avisoId: A, enMapa: false, completo: false, visibles: [] }).tipo !== "esperar") F("1 · se decide antes de que llegue la segunda parte del pedido");
    if (aperturaDelEnlace({ aviso: vivo, avisoId: A, enMapa: false, completo: true, visibles: [] }).tipo !== "limpiar") F("1 · un id que no está con todo cargado no limpia la selección");
    if (aperturaDelEnlace({ aviso: null, avisoId: A, enMapa: false, completo: true, visibles: [] }).tipo !== "limpiar") F("1 · sin lo del servidor, un id que no está no limpia la selección");
    if (aperturaDelEnlace({ aviso: { ...fuera, avisoId: "otro" }, avisoId: A, enMapa: false, completo: true, visibles: [] }).tipo !== "limpiar") F("1 · se usa lo del servidor de otro aviso");
    if (hrefInforme("x", "str") !== "/analisis/renta-corta/x" || hrefInforme("x", "ltr") !== "/analisis/x") F("1 · el informe de renta corta no va a su página");

    const cli = sinComentarios(leer("src/app/explorar/explorar-cliente.tsx"));
    if (!/const ap = aperturaDelEnlace\(\{ aviso: enlace, avisoId: abrir, enMapa: false, completo: universoNo != null, visibles \}\);/.test(cli)) F("1 · el mapa no decide el `?a=` con lo del servidor y el universo completo");
    if (!/enlaceResuelto\.current = true;\s*setSel\(\(s\) => \(s === abrir \? null : s\)\);/.test(cli)) F("1 · la selección no se limpia cuando el id no existe");
    if (!/if \(ap\.tipo === "caido"\) setHojaComp\(\{ tipo: "caido", estado: "despublicado", depto: ap\.depto, parecidos: ap\.parecidos, propio: \{ informe: ap\.informe \} \}\);/.test(cli)) F("1 · un aviso que salió no abre la hoja «ya no está»");
    if (!/propio=\{hojaComp\?\.tipo === "caido" \? hojaComp\.propio \?\? null : null\}/.test(cli)) F("1 · la hoja no recibe el informe propio");
    if (!/\}, \[universo, universoNo, esperaCapa, abrir,/.test(cli)) F("1 · el efecto no corre cuando llega la segunda parte del pedido");

    const hoja = sinComentarios(leer("src/app/explorar/compartido-hoja.tsx"));
    if (!/\{!p && propio\?\.informe && \(\s*<EnlaceCarga href=\{propio\.informe\.href\}[^>]*>\{ENLACE_COPY\.verInforme\}<\/EnlaceCarga>/.test(hoja)) F("1 · la hoja no ofrece «Ver tu informe»");
    if (!/\{propio \? <h2 id="ex-comp-t" className="sr-only">/.test(hoja)) F("1 · la hoja de un enlace propio dice «Te compartieron este depto»");
    if (ENLACE_COPY.verInforme !== "Ver tu informe") F("1 · el texto del botón cambió");

    const srv = sinComentarios(leer("src/lib/explorar/abrir-aviso-servidor.ts"));
    if (!/if \(compartidoDeUrl\(sp\)\) return null;/.test(srv)) F("1 · el `?a=` del enlace compartido se lee dos veces");
    if (!/fichaCompartida\(admin, avisoId, modalidad, \{ veredicto: false \}\)/.test(srv) || /leerFicha|PROXY_URL|fetch\(/.test(srv)) F("1 · el aviso del enlace no se lee de la base (o gasta lecturas de la fuente)");
    if (!/const depto = f\?\.depto \?\? \(inf \? await deptoDelInforme\(admin, avisoId, inf\.input\)/.test(srv) || !/const precio = num\(i\.precio\), comuna = [^\n]*\n\s*if \(!comuna \|\| !\(precio > 0\)\) return null;/.test(srv)) F("1 · un aviso que ya no tiene evaluación sale sin su línea (y sin parecidos) aunque la persona tenga el informe");
    if (!/\.eq\("user_id", userId\)\.eq\("tipo_analisis", modalidad === "str" \? "short-term" : "long-term"\)\.eq\("input_data->origenAviso->>avisoId", avisoId\)/.test(srv)) F("1 · el informe propio no se busca por persona, modalidad y aviso");
    const page = sinComentarios(leer("src/app/explorar/page.tsx"));
    if ((page.match(/avisoDelEnlace\(/g) ?? []).length !== 2 || (page.match(/enlace=\{enlace\}/g) ?? []).length !== 2) F("1 · el mapa con y sin cuenta no recibe el aviso del enlace");
    if (!/avisoDelEnlace\(createServiceClient\(\), sp, null, filtros\.modalidad\)/.test(page)) F("1 · sin cuenta se busca un informe propio");
  }

  // ── 1b · LA BIENVENIDA ESPERA A LA HOJA DEL ENLACE (revisión de Claude, 15-dic-2026) ──
  {
    if (bienvenidaSeVe({ pendiente: true, esperaEnlace: false, hojaAbierta: true })) F("1b · la bienvenida tapa la hoja del enlace");
    if (bienvenidaSeVe({ pendiente: true, esperaEnlace: true, hojaAbierta: false })) F("1b · la bienvenida sale antes de que el enlace abra su hoja o su tarjeta");
    if (!bienvenidaSeVe({ pendiente: true, esperaEnlace: false, hojaAbierta: false })) F("1b · la bienvenida no aparece al cerrar la hoja");
    if (bienvenidaSeVe({ pendiente: false, esperaEnlace: false, hojaAbierta: false })) F("1b · la bienvenida sale sin estar pendiente");
    const cli = sinComentarios(leer("src/app/explorar/explorar-cliente.tsx"));
    if (!/\{total != null && bienvenidaSeVe\(\{ pendiente: bienvenida, esperaEnlace, hojaAbierta: hojaComp != null \}\) && <Bienvenida /.test(cli)) F("1b · el mapa dibuja la bienvenida sin esperar a la hoja del enlace");
    if (!/const \[esperaEnlace, setEsperaEnlace\] = useState\(!!abrirProp && !compartido\);/.test(cli)) F("1b · un enlace `?a=` no hace esperar a la bienvenida");
    if (!/if \(hojaComp != null \|\| carrusel\.length > 0\) \{ enlaceMostro\.current = true; return; \}\s*if \(enlaceMostro\.current \|\| enlaceResuelto\.current\) setEsperaEnlace\(false\);/.test(cli)) F("1b · la bienvenida no espera a que se cierre la hoja o la tarjeta del enlace");
  }

  // ── 1c · PARECIDOS SIN INFORME (15-dic-2026, Fabrizio): la fila guardada del aviso da comuna, tipología, m², coordenadas y precio ──
  {
    const fila = { comuna: "Providencia", dormitorios: 4, banos: 2, superficie_m2: 100, precio: 230_000_000, moneda: "CLP", lat: -33.428, lng: -70.621 };
    const d = deptoDeFilaGuardada(fila, 40_000);
    if (!d || d.comuna !== "Providencia" || d.dormitorios !== 4 || d.m2 !== 100 || d.lat !== -33.428 || d.lng !== -70.621) F("1c · la fila guardada no da comuna, dormitorios, m² y coordenadas");
    else {
      if (d.precioUF !== 5750) F("1c · el precio en pesos no se pasa a UF con la UF del día");
      if (!d.tipologia) F("1c · la fila guardada no da la tipología");
    }
    if (deptoDeFilaGuardada({ ...fila, moneda: "UF", precio: 5200 }, 40_000)?.precioUF !== 5200) F("1c · un precio en UF no se respeta");
    if (deptoDeFilaGuardada({ ...fila, comuna: null }, 40_000) !== null || deptoDeFilaGuardada(null, 40_000) !== null) F("1c · sin comuna (o sin fila) igual arma un depto");
    const sinPrecio = deptoDeFilaGuardada({ ...fila, precio: null }, 40_000)!;
    if (sinPrecio.precioUF !== 0 || /UF 0\b/.test(lineaConPrecio(sinPrecio))) F("1c · sin precio la línea dice «UF 0»");
    const cerca = P("dddddddd-0000-4000-8000-000000000001", { comuna: "Providencia", dormitorios: 4, precioUF: 9000, lat: -33.44, lng: -70.63 });
    // El de otra comuna queda MÁS cerca: solo la tanda por comuna y tipología (sin precio) pone primero al de Providencia.
    const lejos = P("dddddddd-0000-4000-8000-000000000002", { comuna: "Ñuñoa", dormitorios: 2, precioUF: 3000, lat: -33.428, lng: -70.621 });
    if (parecidosQueDan(sinPrecio, [lejos, cerca], A, 1)[0]?.avisoId !== cerca.avisoId) F("1c · sin precio los parecidos no son por comuna y tipología");
    const srv = sinComentarios(leer("src/lib/explorar/abrir-aviso-servidor.ts"));
    if (!/const depto = f\?\.depto \?\? \(inf \? await deptoDelInforme\([^)]*\)\.catch\(\(\) => null\) : null\) \?\? \(await deptoGuardado\(admin, avisoId\)\.catch\(\(\) => null\)\);/.test(srv)) F("1c · sin informe la hoja no toma la fila guardada del aviso");
    const iG = srv.indexOf("async function deptoGuardado("), g = iG < 0 ? "" : srv.slice(iG, srv.indexOf("\n}\n", iG));
    if (!/\.from\("scraped_properties"\)\.select\("comuna, dormitorios, banos, superficie_m2, precio, moneda, lat, lng"\)\.eq\("id", avisoId\)/.test(g) || /\.(insert|update|upsert|delete)\(/.test(srv)) F("1c · la fila guardada no se lee (o se escribe en la base)");
  }
  // ── 2 · `?n=10` SIN `a` ──
  {
    const sp = new URLSearchParams("n=10");
    if (urlDePortal(portalDeUrl(sp).filtros) !== "") F("2 · `?n=10` no abre el mapa normal (cambia los filtros)");
    if (compartidoDeUrl(sp) !== null) F("2 · `?n=10` se lee como un enlace compartido");
    if (sp.get("a") !== null) F("2 · (el caso de prueba trae `a`)");
  }

  // ── 3 · EL MODO COMPARAR VUELVE SOLO AL VOLVER ──
  {
    const vuelta = "/explorar?c=%C3%91u%C3%B1oa&a=" + A;
    const ids = ["aaaaaaaa-0000-4000-8000-00000000000a", "aaaaaaaa-0000-4000-8000-00000000000b"];
    const raw = JSON.stringify({ m: "ltr", ids, ver: true, v: vuelta });
    const volver = seleccionAlEntrar(raw, "ltr", { href: vuelta, recarga: false });
    if (volver.ids.join() !== ids.join() || !volver.ver || volver.vuelta !== vuelta) F("3 · al volver del informe (atrás o «Volver al mapa») no se restaura la comparación");
    if (seleccionAlEntrar(raw, "ltr", { href: "/explorar", recarga: false }).ids.length) F("3 · el modo comparar sigue activo al entrar por otra dirección");
    if (seleccionAlEntrar(raw, "ltr", { href: "/explorar?c=%C3%91u%C3%B1oa", recarga: false }).ids.length) F("3 · el modo comparar sigue activo sin el pin de la vuelta");
    if (seleccionAlEntrar(JSON.stringify({ m: "ltr", ids, ver: false }), "ltr", { href: vuelta, recarga: false }).ids.length) F("3 · una selección sin vuelta anotada se restaura");
    if (seleccionAlEntrar(raw, "ltr", { href: "/explorar", recarga: true }).ids.join() !== ids.join()) F("3 · recargar la página pierde la selección");
    if (seleccionAlEntrar(raw, "str", { href: vuelta, recarga: false }).ids.length) F("3 · la selección de otra modalidad se restaura");
    if (seleccionAlEntrar("no es json", "ltr", { href: vuelta, recarga: true }).ids.length) F("3 · una selección rota se restaura");
    if (seleccionAlEntrar(JSON.stringify({ m: "ltr", ids, v: "https://otro.cl/explorar" }), "ltr", { href: "https://otro.cl/explorar", recarga: false }).ids.length) F("3 · una vuelta que no es del mapa se acepta");

    const cli = sinComentarios(leer("src/app/explorar/explorar-cliente.tsx"));
    if (!/const recarga = nav\?\.type === "reload" && nav\.name === window\.location\.href;/.test(cli)) F("3 · cualquier carga cuenta como recarga");
    if (!/seleccionAlEntrar\(window\.sessionStorage\.getItem\(CLAVE_COMPARAR_MAPA\), filtros\.modalidad, \{ href: window\.location\.pathname \+ window\.location\.search, recarga \}\)/.test(cli)) F("3 · el mapa no decide con la dirección por la que entró");
    const rv = cli.slice(cli.indexOf("const recordarVuelta"), cli.indexOf("const recordarVuelta") + 900);
    if (!/vueltaCmp\.current = href;\s*window\.sessionStorage\.setItem\(CLAVE_COMPARAR_MAPA, JSON\.stringify\(\{ m: filtros\.modalidad, ids: marcados, ver: verComparar, v: href \}\)\);/.test(rv)) F("3 · al ir al informe no se anota la dirección de la vuelta");
  }
}

export async function runEnlacesMapaTier(): Promise<{ hard: number }> {
  console.log("\n─── TIER ENLACES-MAPA (el `?a=` de un aviso que salió abre «ya no está» con su informe, `?n=10` abre el mapa normal, y el modo comparar vuelve solo al volver · 0 tokens) ───");
  const fallas: string[] = [];
  runEnlacesMapa((m) => fallas.push(m));
  for (const f of fallas) console.log(`  ✗ ${f}`);
  console.log(fallas.length ? `  ${fallas.length} falla(s) dura(s)` : "  ✓ ENLACES-MAPA en orden");
  return { hard: fallas.length };
}

if (process.argv[1]?.endsWith("enlaces-mapa-catch-test.ts")) {
  void runEnlacesMapaTier().then((r) => process.exit(r.hard ? 1 : 0));
}
