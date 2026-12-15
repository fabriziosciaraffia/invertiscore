// ============================================================================
// TIER EXPLORAR — el mapa de todos los deptos que convienen (23-oct-2026, docs/puerta-b-mockups/5-explorar.html)
//
//   1 · LOS FILTROS SON EL PERFIL Y NO LO TOCAN: el mapa abre con el perfil de la persona (comunas, tipología, rango, pie
//       y plazo, llevados a lo que la noche evaluó); cambiarlos es un filtro nuevo en la URL y una lectura de /api/explorar
//       —nada en esa ruta ni en su lib escribe—, y el único lugar de la página que escribe el perfil es la casilla del
//       pop-up, marcada a mano.
//   2 · SOLO LOS COMPRAR: el SQL de la RPC los filtra y la lib los vuelve a filtrar (la segunda red); los pines se leen
//       de a mil (PostgREST corta ahí sin avisar) y salen por puntaje.
//   3 · EXPLORAR NO GASTA; ANALIZAR SÍ: ninguna ruta de Explorar cobra; «Ver este depto» va por la ruta de la guía con
//       `explorar: true`, el pie y el plazo del pop-up (de sus listas), el origen sintético con la tasa de mercado, un
//       crédito una vez, `analisis_creado` via = explorar y «explorar_analiza» con el depto.
//   4 · SIN SALDO SE VE EL MAPA Y EL AVISO E: el mapa se monta igual; encima, el aviso con el pack (el ticket si la cuenta
//       es nueva), «Comprar solo 1», el plan y «Ahora no», que lo cierra.
//   5 · EL MAPA CARGA DESPUÉS DEL PRIMER PINTADO: next/dynamic sin SSR, montado con la página quieta; Google Maps no entra
//       en el grafo de la página ni del cliente; el servidor manda solo las primeras tarjetas.
//   6 · LA HOJA Y EL PIN: la píldora «312 convienen · 3 ya analizados», el título, la marca «Visto anoche», el cap rate, los
//       UF por m², «Revisado con pie X y Y años…», «Ver este depto · usa 1 de tus N» y los agrupados por celdas.
//   7 · EL POP-UP CON «CAMBIAR»: el pie y el plazo se cambian, el servidor recalcula con la sonda, el aviso dice qué da
//       («Con pie 10 % este depto da Ajustar.») y, si empeora, el botón dice «Ver igual»; la elección viaja a analizar.
//   8 · LA MEDICIÓN: «explorar_vista» con filtros y pines (la página y cada cambio), «explorar_analiza» con el depto; el
//       archivo dice «Desde el mapa».
//   9 · EL DASHBOARD: «Explorar los 312 en el mapa» lleva a /explorar, en las dos casas; las compras vuelven al mapa.
//  10 · CUALQUIER PIE Y PLAZO (24-oct-2026, decisión de Fabrizio): los chips ofrecen pie de 10 a 50 % y plazo de 15 a 30
//       años; una combinación que la noche no tiene se calcula en el momento solo para el universo de los filtros, se guarda
//       24 horas en `avisos_evaluados.combos` (vale si es posterior a la evaluación de la fila), la página no la calcula en
//       el SSR y el mapa dice «Calculando con tu pie…» mientras tanto. La evaluación nocturna no cambia.
// ⚠ ACTA (28-oct-2026, goal «Explorar como portal», mockup 5b-explorar-portal.html) · /explorar pasó a ser un portal: abre con
// la VISTA GLOBAL y no con el perfil, sin saldo se explora todo, y la hoja del pin es una tarjeta chica. Lo que este tier
// fijaba de la página del 23-oct y ya no existe se RETIRÓ de acá y su reemplazo lo fija el tier EXPLORAR-PORTAL:
//   · §1 «los filtros son el perfil»: ahora la vista global (EXPLORAR-PORTAL §1); los chips, la URL vieja y cambiarFiltro, fuera;
//   · §4 y §4b el aviso E y Explorar cerrado sin saldo: retirados (EXPLORAR-PORTAL §4);
//   · §6 la píldora, el título de la hoja, «Revisado con…» y «Visto anoche»: retirados (EXPLORAR-PORTAL §2 y §6);
//   · §5 el tope de 24 tarjetas en el primer pintado: la página manda solo el número (EXPLORAR-PORTAL §12);
//   · §8 la vista desde la API con `evento=1`: la deja el navegador (EXPLORAR-PORTAL §10);
//   · «Explorar no gasta; analizar sí»: la línea se retiró (el goal la sacó).
// Lo que sigue vivo se queda: solo Comprar de a mil (el mapa del dashboard), analizar por la ruta de la guía, el pop-up con
// «Cambiar», la medición del análisis, el botón del dashboard, las compras que vuelven al mapa y cualquier pie y plazo.
// Verificado EN ROJO contra el código de hoy y por mutación (acta al pie). Corre dentro del QUICK.
// Solo:  node --env-file=.env.local --import tsx scripts/eval/golden/explorar-catch-test.ts
// ============================================================================
import "./als-de-next";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import React from "react";
import * as ex from "../../../src/lib/explorar/explorar";
import { origenDeInforme, textoOrigenArchivo } from "../../../src/lib/guia/seleccion-casa";
import { botonTrasPagar } from "../../../src/lib/compra/compra";
import { comprasDeExplorar, deptoDeVolverExplorar } from "../../../src/lib/guia/compra-desde-depto";

(globalThis as { React?: unknown }).React = React;
(require as unknown as { extensions: Record<string, (m: { exports: unknown }) => void> }).extensions[".css"] = (m) => { m.exports = {}; };
const RAIZ = join(__dirname, "..", "..", "..");
const existe = (p: string) => existsSync(join(RAIZ, p));
const leer = (p: string) => (existe(p) ? readFileSync(join(RAIZ, p), "utf8").replace(/\r\n/g, "\n") : "");
const sinComentarios = (s: string) =>
  s.replace(/\{\/\*[\s\S]*?\*\/\}/g, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "").replace(/([^:"'`])\/\/[^\n]*$/gm, "$1");
const codigo = (p: string) => sinComentarios(leer(p));
function cargar<T>(ruta: string): T | null {
  try { return require(join(RAIZ, ruta)) as T; } catch { return null; }
}
type ServidorMod = typeof import("../../../src/lib/explorar/servidor");

const F0: ex.FiltrosExplorar = { comunas: ["Providencia"], tipologias: ["2"], ufMin: 3000, ufMax: 4000, pie: 20, plazo: 25 };
const fila = (id: string, veredicto: string | null, score: number | null) => ({
  id, comuna: "Providencia", lat: -33.43, lng: -70.61, superficie_m2: 60, dormitorios: 2, banos: 2, precio_uf: 3600, veredicto, score, flujo: 100000, arriendo: 500000, pub_estado: null, pub_at: null,
});
/** Una base de mentira: la RPC devuelve `filas` de a páginas, por `range`. Anota qué pidió. */
function baseConFilas(filas: unknown[]) {
  const pedidos: Array<[string, Record<string, unknown>, number, number]> = [];
  const admin = { rpc: (nombre: string, params: Record<string, unknown>) => ({ range: async (a: number, b: number) => { pedidos.push([nombre, params, a, b]); return { data: filas.slice(a, b + 1), error: null }; } }) };
  return { admin: admin as never, pedidos };
}

export async function runExplorarTier(): Promise<{ hard: number }> {
  const fallas: string[] = [];
  const F = (m: string) => fallas.push(m);
  console.log("\n─── TIER EXPLORAR (el mapa de los que convienen: solo Comprar, analizar por la guía, el pop-up con «Cambiar», cualquier pie y plazo · 0 tokens) ───");

  // ── 1 · el perfil como filtros (el mapa del dashboard) y nada de Explorar escribe ──
  // ⚠ ACTA (28-oct-2026, Explorar como portal) · el perfil ya no abre /explorar (EXPLORAR-PORTAL §1); sigue armando los filtros del
  // mapa de la selección en el dashboard (lib/casa/mapa-casa-servidor.ts › filtrosDeLaCuenta), y eso es lo que queda acá.
  const f1 = ex.filtrosDePerfil({ comunas: ["Providencia"], dormitorios: [2], precioMinUf: 3000, precioMaxUf: 4000, piePct: 20, plazoAnios: 25, editado: ["precioMin"] });
  if (JSON.stringify(f1) !== JSON.stringify(F0)) F(`1 · el perfil no abre tal cual: ${JSON.stringify(f1)}`);
  const f2 = ex.filtrosDePerfil({ comunas: ["Santiago", "Ñuñoa"], dormitorios: [1, 2, 4, 5], precioMinUf: 3000, precioMaxUf: 4000, piePct: 30, plazoAnios: 30, editado: [] });
  // ⚠ ACTA (26-oct-2026, PERFIL-OFERTA §1) · el piso inferido es un chip de /deptos y el mapa abre con él (antes, desde UF 0).
  if (!f2 || f2.pie !== 30 || f2.plazo !== 30 || f2.ufMin !== 3000 || JSON.stringify(f2.tipologias) !== '["1","2","4"]' || f2.comunas.length !== 2) F(`1 · pie 30 / plazo 30 / piso inferido / tipologías: ${JSON.stringify(f2)}`);
  // ⚠ ACTA (24-oct-2026, goal «cualquier pie y plazo») · el perfil abre con SU pie y SU plazo (el de la lista más cercano), ya no con el de la noche.
  if (ex.filtrosDePerfil({ comunas: ["Santiago"], dormitorios: [2], precioMinUf: null, precioMaxUf: 4000, piePct: 25, plazoAnios: 20 })?.plazo !== 20) F("1 · el plazo 20 del perfil no abre con 20");
  if (ex.filtrosDePerfil({ comunas: ["Santiago"], dormitorios: [2], precioMinUf: null, precioMaxUf: 4000, piePct: 25, plazoAnios: 20 })?.pie !== 25) F("1 · el pie 25 del perfil no abre con 25");
  // ⚠ ACTA (30-oct-2026, goal «financiamiento por defecto a 30 años») · el financiamiento por defecto de todo el sitio pasó a pie 20 % y 30 años (deptos/estandar.ts › PLAZO_POR_DEFECTO); sin plazo, la lista cae en 30.
  if (ex.pieDeLista(12) !== 10 || ex.pieDeLista(13) !== 15 || ex.pieDeLista(null) !== 20 || ex.pieDeLista(80) !== 50 || ex.plazoDeLista(18) !== 20 || ex.plazoDeLista(null) !== 30 || ex.plazoDeLista(26) !== 25 || ex.plazoDeLista(40) !== 30) F("1 · el pie o el plazo del perfil no caen al más cercano de la lista");
  if (ex.filtrosDePerfil({ comunas: [], dormitorios: [2], precioMinUf: null, precioMaxUf: 4000, piePct: null, plazoAnios: null }) !== null) F("1 · sin comuna el perfil igual abre");
  if (ex.filtrosDePerfil({ comunas: ["Santiago"], dormitorios: [2], precioMinUf: null, precioMaxUf: null, piePct: null, plazoAnios: null }) !== null) F("1 · sin tope el perfil igual abre");
  if (JSON.stringify(ex.PIES_EXPLORAR) !== "[10,15,20,25,30,40,50]" || JSON.stringify(ex.PLAZOS_EXPLORAR) !== "[15,20,25,30]") F("1 · los chips no ofrecen pie de 10 a 50 % y plazo de 15 a 30 años");
  const cli = codigo("src/app/explorar/explorar-cliente.tsx");
  if ((cli.match(/\/api\/perfil-busqueda/g) ?? []).length !== 1 || !/if \(eleccion\?\.guardarPerfil\) \{\s*await fetch\("\/api\/perfil-busqueda", \{ method: "PUT"/.test(cli)) F("1 · la página escribe el perfil fuera de la casilla del pop-up (o no la honra)");
  // ⚠ ACTA (28-oct-2026) · las lecturas del mapa viven también en portal-cache.ts; las escrituras propias del portal (guardados,
  // «Avísame») van por sus rutas y portal-servidor.ts, y las fija EXPLORAR-PORTAL §5 y §11.
  for (const p of ["src/app/api/explorar/route.ts", "src/app/api/explorar/recalcular/route.ts", "src/lib/explorar/servidor.ts", "src/lib/explorar/portal-cache.ts"]) {
    const s = codigo(p);
    if (!s) F(`1 · falta ${p}`);
    else if (/\.(upsert|update|insert|delete)\(/.test(s) || /perfil_busqueda/.test(s)) F(`1 · ${p} escribe (explorar no toca nada)`);
  }

  // ── 2 · solo los Comprar ──
  const sc = ex.soloComprar([{ veredicto: "COMPRAR", id: 1 }, { veredicto: "AJUSTA SUPUESTOS", id: 2 }, { veredicto: null, id: 3 }, { veredicto: "BUSCAR OTRA", id: 4 }]);
  if (sc.length !== 1 || sc[0].id !== 1) F(`2 · soloComprar deja pasar otros veredictos: ${JSON.stringify(sc)}`);
  const srv = cargar<ServidorMod>("src/lib/explorar/servidor.ts");
  if (!srv) F("2 · no carga src/lib/explorar/servidor.ts");
  else {
    const { admin, pedidos } = baseConFilas([fila("a", "COMPRAR", 80), fila("b", "AJUSTA SUPUESTOS", 90), fila("c", "COMPRAR", 95), fila("d", null, 99)]);
    const pines = await srv.pinesExplorar(admin, F0, new Date("2026-10-23T12:00:00Z"));
    if (pines.map((p) => p.avisoId).join(",") !== "c,a") F(`2 · los pines no son solo los Comprar por puntaje: ${pines.map((p) => `${p.avisoId}:${p.veredicto}:${p.score}`).join(",")}`);
    if (pedidos[0]?.[0] !== "explorar_pines" || pedidos[0]?.[1].pie !== 20 || pedidos[0]?.[1].plazo !== 25 || JSON.stringify(pedidos[0]?.[1].dorms) !== "[2]") F(`2 · la RPC no recibe el pie, el plazo y los dormitorios del filtro: ${JSON.stringify(pedidos[0])}`);
    const muchas = Array.from({ length: 1005 }, (_, i) => fila(`p${String(i).padStart(4, "0")}`, "COMPRAR", 1000 - i));
    const { admin: a2, pedidos: p2 } = baseConFilas(muchas);
    const todos = await srv.pinesExplorar(a2, F0);
    if (todos.length !== 1005 || p2.length !== 2 || p2[0][2] !== 0 || p2[0][3] !== 999 || p2[1][2] !== 1000) F(`2 · no pagina de a mil: ${todos.length} pines en ${p2.length} pedidos (${p2.map((x) => `${x[2]}-${x[3]}`).join(",")})`);
    if (pines[0].arriendo !== 500000 || pines[0].vistoAt !== null || pines[0].tipologia !== "2D2B") F(`2 · el pin no trae el arriendo, la marca o la tipología: ${JSON.stringify(pines[0])}`);
  }
  const sql = leer("supabase/migrations/20261023_explorar.sql");
  if (!/create or replace function public\.explorar_pines\(/.test(sql) || !/end\) = 'COMPRAR'\s*order by/.test(sql)) F("2 · la RPC explorar_pines no filtra los Comprar en el SQL");
  if (!/revoke execute on function public\.explorar_pines\(/.test(sql) || !/revoke execute on function public\.explorar_conteo\(/.test(sql)) F("2 · las RPC de Explorar quedan ejecutables por anon/authenticated");
  if (!/and ae\.arriendo_sospechoso is not true/.test(sql) || !/pa\.estado is distinct from 'despublicado'/.test(sql)) F("2 · la RPC no es el mismo universo que el semanal (sospechosos, despublicados)");
  const srvSrc = codigo("src/lib/explorar/servidor.ts");
  if (!/return porPuntaje\(soloComprar\(pines\)\);/.test(srvSrc)) F("2 · la lib no vuelve a filtrar los Comprar ni ordena por puntaje");
  if (!/\.rpc\("explorar_pines", params\)\.range\(desde, desde \+ PAGINA_PINES - 1\)/.test(srvSrc) || srv?.PAGINA_PINES !== 1000) F("2 · la lectura no pagina con range de a mil");

  // ── 3 · explorar no gasta; analizar sí ──
  for (const p of ["src/app/api/explorar/route.ts", "src/app/api/explorar/recalcular/route.ts", "src/lib/explorar/servidor.ts", "src/app/explorar/page.tsx"]) {
    if (/ensureCreditCharged|chargeAnalysisCredit|consumeCredit|analizarAvisoDeGuia/.test(codigo(p))) F(`3 · ${p} cobra o analiza`);
  }
  const an = codigo("src/app/api/lo-que-sigue/guia/analizar/route.ts");
  if (!/const desdeExplorar = b\.explorar === true && b\.origenId == null && typeof b\.semanal !== "string";/.test(an)) F("3 · la ruta de la guía no conoce «explorar: true»");
  // ⚠ ACTA (28-oct-2026, RESPALDO-MAPA) · el respaldo de la casa se valida igual que Explorar, en la misma rama.
  if (!/if \(desdeExplorar \|\| desdeRespaldo\) \{[\s\S]{0,200}if \(!esPiePopup\(b\.piePct\) \|\| !esPlazoPopup\(b\.plazoAnios\)\) return NextResponse\.json\(\{ error: "combinacion" \}, \{ status: 400 \}\);/.test(an)) F("3 · desde Explorar el pie y el plazo no se validan contra las listas del pop-up");
  if (!/combo = \{ piePct: Number\(b\.piePct\), plazoAnios: Number\(b\.plazoAnios\) \};\s*o = origenSintetico\(user\.id, \{ piePct: combo\.piePct, plazoAnios: combo\.plazoAnios, comunas: pp\.perfil\.comunas, dormitorios: pp\.perfil\.dormitorios \}, await leerConfigGuia\(admin\)\);/.test(an)) F("3 · desde Explorar no se analiza con el origen sintético y la tasa de mercado");
  // ⚠ ACTA (02-nov-2026, goal «Filtros v2 y negociar», tier EXPLORAR-NEGOCIAR) · `analisis_creado` lleva además la marca del precio negociado (EXPLORAR-NEGOCIAR §5).
  // ⚠ ACTA (18-nov-2026, Invierte con Franco etapa 2) · y el `cobro` (el charge_mode): los detalles del flujo ('invierte') son su propia categoría en PostHog (INVIERTE-V2-E2 §6).
  if (!/const desde: "semanal" \| "guia" \| "explorar" = desdeExplorar \? "explorar" : desdeSemanal \? "semanal" : "guia";/.test(an) || !/capturarAnalisisCreado\(\{ userId: user\.id, analysisId: id, modalidad: "ltr", via: desde, cobro: mode, precioNegociado \}\)\);/.test(an) || !/body\.origenAviso\.desde = desde;/.test(an)) F("3 · «explorar» no llega a analisis_creado (via) ni al informe (origenAviso.desde)");
  if (!/if \(desdeExplorar\) \{\s*waitUntil\(capturarServidor\(eventoExplorarAnaliza\(\{ userId: user\.id, analysisId: id, avisoId: aviso\.avisoId/.test(an)) F("3 · «explorar_analiza» no sale al crear el informe desde el mapa");
  if (!/idAnalizarEste\(b\.avisoId, desdeExplorar \? "explorar" :/.test(an)) F("3 · el AnalizarEste de Meta desde Explorar no lleva su propio id");
  // ⚠ ACTA (28-oct-2026, Explorar como portal) · en renta corta el mismo pedido va a la ruta STR (con «Ver igual» si no da).
  if (!/fetch\(corta \? "\/api\/semanal\/analizar-str" : "\/api\/lo-que-sigue\/guia\/analizar", \{/.test(cli) || !/body: JSON\.stringify\(\{ avisoId: it\.avisoId, piePct: combinacion\.piePct, plazoAnios: combinacion\.plazoAnios, tasaPct, explorar: true,/.test(cli)) F("3 · «Ver este depto» del mapa no va por la ruta de la guía con explorar: true");
  // ⚠ ACTA (30-oct-2026, goal «la tasa editable en Filtros») · el pedido lleva también la tasa (TASA-EDITABLE).
  // ⚠ ACTA (28-oct-2026) · «Explorar no gasta; analizar sí» se retiró (lo pidió el goal); lineaSaldo ya no existe.
  if ("lineaSaldo" in ex || /Explorar no gasta/.test(cli + codigo("src/lib/explorar/portal.ts"))) F("3 · volvió la línea «Explorar no gasta»");
  if (ex.botonAnalizar({ tipo: "con", n: 2, noVencen: false }) !== "Ver este depto · usa 1 de tus 2" || ex.botonAnalizar({ tipo: "regalo", vence: null }) !== "Ver este depto · usa tu crédito de regalo" || ex.botonAnalizar({ tipo: "sin" }) !== "Ver este depto") F("3 · «Ver este depto · usa 1 de tus N»");

  // ── 4 · sin saldo (⚠ ACTA 28-oct-2026, Explorar como portal) ──
  // El aviso E y Explorar cerrado sin saldo (§4 y §4b del 24-oct) se RETIRARON: sin saldo se explora todo y el cobro sale al
  // analizar. Lo fija EXPLORAR-PORTAL §4; acá, que el mapa no depende del saldo.
  if (!/\{mapaListo && mapa !== "fallo" && \(\s*<MapaExplorar/.test(cli) || /saldo[^\n]{0,40}<MapaExplorar|<MapaExplorar[^\n]{0,200}saldo/.test(cli)) F("4 · el mapa depende del saldo (sin saldo tiene que verse igual)");

  // ── 5 · el mapa carga después del primer pintado ──
  if (!/const MapaExplorar = dynamic\(\(\) => import\("\.\/mapa-explorar"\), \{ ssr: false/.test(cli)) F("5 · el mapa no entra por next/dynamic sin SSR");
  if (!/cuandoLaPaginaEsteQuieta\(\(\) => \{\s*setMapaListo\(true\);/.test(cli)) F("5 · el mapa no espera a que la página esté quieta");
  // ⚠ ACTA 27-nov-2026 (diagnóstico de carga, aprobado por Fabrizio): antes ningún archivo del primer pintado podía nombrar a Google
  // Maps. Ahora la página abre la CONEXIÓN desde el HTML (precarga-maps.ts: preconnect, sin bajar nada) y el cliente pide el script en el
  // MISMO momento ocioso que el código del mapa (un solo `void loadGoogleMaps();`, dentro de la página quieta). La precarga del script
  // se probó y empeoró el LCP y los primeros pines: queda prohibida. Lo que se sigue prohibiendo: bajar o ejecutar Maps antes de la página quieta.
  { const pg = codigo("src/app/explorar/page.tsx"), pm = codigo("src/lib/explorar/precarga-maps.ts");
    // La precarga sirve solo si el cargador pide EXACTAMENTE la misma dirección (si no, el navegador baja el script dos veces).
    if (!/script\.src = urlGoogleMaps\(apiKey\);/.test(codigo("src/lib/loadGoogleMaps.ts")) || (codigo("src/lib/loadGoogleMaps.ts").match(/maps\.googleapis\.com\/maps\/api\/js/g) ?? []).length !== 1) F("5 · el cargador de Maps no pide la misma dirección que la precarga (bajaría el script dos veces)");
    if (/loadGoogleMaps|maps\.googleapis/.test(pg) || !/^  precargarGoogleMaps\(\);$/m.test(pg) || !/for \(const o of ORIGENES_MAPS\) preconnect\(o\);/.test(pm) || !/"https:\/\/maps\.googleapis\.com", "https:\/\/maps\.gstatic\.com"/.test(pm) || /loadGoogleMaps\(|createElement|preinit\(|preload\(/.test(pm)) F("5 · la página baja o ejecuta Google Maps en el primer pintado (o no abre la conexión con Google)");
    const llamadas = (cli.match(/loadGoogleMaps\(\)/g) ?? []).length;
    if (llamadas !== 1 || !/cuandoLaPaginaEsteQuieta\(\(\) => \{\s*setMapaListo\(true\);\s*if \(universoDeLaNoche\(inicial\.filtros\)\) void asegurar\(inicial\.filtros\);(?:\s*\/\/[^\n]*)*\s*void loadGoogleMaps\(\);/.test(cli) || /loadGoogleMaps|maps\.googleapis/.test(codigo("src/lib/explorar/explorar.ts"))) F("5 · el cliente pide Google Maps fuera de la página quieta (o no lo pide junto con el código del mapa)"); }
  if (!/import \{ loadGoogleMaps \} from "@\/lib\/loadGoogleMaps";/.test(codigo("src/app/explorar/mapa-explorar.tsx"))) F("5 · el mapa no usa el cargador de siempre");
  // ⚠ ACTA (28-oct-2026, Explorar como portal) · la página ya no manda tarjetas: solo el número (EXPLORAR-PORTAL §12); el
  // universo baja con la página quieta. Las constantes que la página lee siguen saliendo de la lib pura, nunca del cliente.
  if (!/import \{ MAPA_QUIETO \} from "@\/lib\/explorar\/explorar";/.test(codigo("src/app/explorar/page.tsx")) || /export const [A-Z_]+ = /.test(cli)) F("5 · la página lee una constante de un módulo \"use client\" (en el servidor es una referencia)");
  if (!/if \(universoDeLaNoche\(inicial\.filtros\)\) void asegurar\(inicial\.filtros\);/.test(cli)) F("5 · el universo no llega con el mapa");
  // ⚠ ACTA (23-oct-2026, medido en producción: 9,7 s) · sin el mapa quieto, la primera tesela de Google (a los 8 s) es el LCP.
  // En el teléfono va INCRUSTADO en el HTML (mapa-quieto.ts): como archivo precargado llegaba 1,3 s tarde y el LCP daba 2,5 s.
  const quieto = cargar<typeof import("../../../src/lib/explorar/mapa-quieto")>("src/lib/explorar/mapa-quieto.ts");
  if (!quieto?.MAPA_QUIETO_M?.startsWith("data:image/webp;base64,")) F("5 · falta el mapa quieto incrustado (MAPA_QUIETO_M, data URI webp)");
  else if (quieto.MAPA_QUIETO_M.length > 24 * 1024) F(`5 · el mapa quieto incrustado pesa ${Math.round(quieto.MAPA_QUIETO_M.length / 1024)} kB en el HTML (tope 24)`);
  if (!existe(`public${ex.MAPA_QUIETO.d}`)) F("5 · falta el mapa quieto de escritorio");
  else if (readFileSync(join(RAIZ, `public${ex.MAPA_QUIETO.d}`)).length > 60 * 1024) F("5 · el mapa quieto de escritorio pesa más de 60 kB");
  const pag = codigo("src/app/explorar/page.tsx");
  if (!/<link rel="preload" as="image" href=\{MAPA_QUIETO\.d\} media="\(min-width: 768px\)" fetchPriority="high" \/>/.test(pag)) F("5 · el mapa quieto de escritorio no se precarga desde el <head>");
  if (/MAPA_QUIETO_M/.test(cli) || /mapa-quieto"/.test(cli)) F("5 · el mapa quieto incrustado entra al JS del cliente (va dibujado por el servidor y pasado como nodo)");
  // ⚠ ACTA (28-oct-2026, candidatos a LCP medidos en Chromium) · el mapa quieto es UNA capa de la página, antes del header en el
  // HTML, fuera del esqueleto y del cliente (EXPLORAR-PORTAL §12). La foto del teléfono es 560 × 426: la de 514 traía pegado abajo
  // el aviso de cookies de cuando se sacó.
  if (!/const mapaQuieto = \(\s*<picture className="ex-mapa-quieto" data-explorar="mapa-quieto">\s*<source media="\(min-width: 768px\)" srcSet=\{MAPA_QUIETO\.d\} \/>[\s\S]{0,120}<img src=\{MAPA_QUIETO_M\} alt="" width=\{560\} height=\{426\} fetchPriority="high"/.test(pag) || (pag.match(/\{mapaQuieto\}/g) ?? []).length !== 1) F("5 · la página no dibuja el mapa quieto (teléfono incrustado, escritorio archivo) con prioridad alta");
  // ⚠ ACTA (28-oct-2026) · el mapa quieto ya no lo dibuja el cliente: es la capa de la página, antes del header (encima del mapa
  // real por z-index hasta sus teselas).
  const iQuieto = pag.indexOf("{mapaQuieto}"), iHeader = pag.indexOf("<HeaderFranco");
  if (iQuieto < 0 || iHeader < 0 || iQuieto > iHeader || /mapaQuieto/.test(cli)) F("5 · el mapa quieto no se dibuja antes del mapa real");
  // ⚠ ACTA (28-oct-2026) · los avisos del mapa van por `cb.current` y el contenedor se esconde con la lista.
  // ⚠ ACTA (30-oct-2026, recorrido real) · la lista es una hoja (teléfono) o un panel a la derecha (PC) SOBRE el mapa, que sigue a la
  // vista y en PC se usa: el contenedor ya no se esconde (EXPLORAR-RECORRIDO §5).
  if (!/g\.maps\.event\.addListenerOnce\(map, "tilesloaded", \(\) => cb\.current\.onEstado\("teselas"\)\);/.test(codigo("src/app/explorar/mapa-explorar.tsx")) || !/\.ex-pagina:has\(\.ex-mapa-wrap\[data-mapa="teselas"\]\) > \.ex-mapa-quieto \{ opacity: 0; \}/.test(leer("src/app/explorar/explorar.css")) || !/<div className="ex-mapa-wrap" data-mapa=\{mapa\}>/.test(cli)) F("5 · el mapa quieto no se va cuando el real dibujó sus teselas (o se va antes)");

  // ── 6 · las cifras del pin y los agrupados ──
  // ⚠ ACTA (28-oct-2026, Explorar como portal) · la píldora, el título de la hoja, «Revisado con…», «Visto anoche» y el detalle
  // del pin se retiraron con la hoja vieja; la tarjeta nueva la fija EXPLORAR-PORTAL §2. Quedan las cifras y los agrupados.
  const cap = ex.capRatePct(500000, 3600, 39000);
  if (cap == null || Math.abs(cap - 4.2735) > 0.01 || ex.capRatePct(null, 3600, 39000) !== null || ex.capRatePct(500000, 3600, null) !== null) F(`6 · el cap rate: ${cap}`);
  if (ex.ufPorM2(3600, 61) == null || Math.abs((ex.ufPorM2(3600, 61) ?? 0) - 59.016) > 0.01 || ex.ufPorM2(3600, 0) !== null) F("6 · los UF por m²");
  if (ex.pctUno(4.2735) !== "4,3 %" || ex.flujoTexto(-45120) !== "−$45.120" || ex.flujoTexto(142000) !== "+$142.000") F("6 · los formatos");
  const cerca = [{ avisoId: "a", lat: -33.43, lng: -70.61 }, { avisoId: "b", lat: -33.43009, lng: -70.61 }, { avisoId: "c", lat: -33.47, lng: -70.56 }];
  const g12 = ex.agruparPines(cerca, 12, new Set(["b"]));
  if (g12.length !== 2 || !g12.some((x) => x.n === 2 && x.analizados === 1 && x.ids.includes("a") && x.ids.includes("b")) || !g12.some((x) => x.n === 1 && x.ids[0] === "c")) F(`6 · a zoom 12 dos pines a 10 m no se agrupan (o el lejano sí): ${JSON.stringify(g12)}`);
  const g19 = ex.agruparPines(cerca, 19);
  if (g19.length !== 3 || g19.some((x) => x.n !== 1)) F(`6 · a zoom 19 los pines siguen agrupados: ${JSON.stringify(g19)}`);
  const mapa = codigo("src/app/explorar/mapa-explorar.tsx");
  // ⚠ ACTA (03-nov-2026, goal «la pasada real de /explorar», decisión de Fabrizio: «Rojo en ningún pin») · los que convienen van
  // en el azul del chip ✓ Comprar y los ya analizados en tinta con un ✓ (colores-pin.ts, dibujados por iconos-pin.ts). Hasta el
  // 03-nov este predicado exigía los que convienen en Signal Red y los analizados en azul. Los colores los fija EXPLORAR-PASADA §5;
  // acá, que el mapa agrupe y que cada clase vaya con la suya.
  // ⚠ ACTA 25-nov-2026 (mapa con todos los deptos, decisión 6): antes fijaba que el mapa agrupaba con agruparPines y pintaba en
  // tinta los ya analizados y de azul los que convienen (marcadores de Google); ahora los pines van en un canvas propio: el mapa
  // compone la capa con componerCapa (capa-canvas.ts, que agrupa lejos) sobre los deptos que se ven y la pinta; cada punto va con el
  // color de su clase (eso lo fija EXPLORAR-TODOS §1), los GRUPOS van en tinta con su número, y ya no hay pin «✓ Analizado».
  // ⚠ ACTA 26-nov-2026 (entrega 2, centro saturado): la capa se pinta en DOS pasadas —los puntos chicos, las estaciones encima, y
  // las etiquetas, los grupos y el elegido arriba—; entre las dos pasadas están TODOS los dibujos (un filtro y su negación).
  const pintarSrc = mapa.slice(mapa.indexOf("function pintar("), mapa.indexOf("export default function MapaExplorar"));
  const ramaGrupo = pintarSrc.slice(pintarSrc.indexOf('d.tipo === "grupo"'), pintarSrc.indexOf("} else {", pintarSrc.indexOf('d.tipo === "grupo"')));
  if (!/const dibujos = componerCapa\(itemsRef\.current, \{/.test(mapa) || !/dibujosRef\.current = dibujos;(?:\s*\/\/[^\n]*)*\s*pintar\(ctx, dibujos\.filter\(esPuntoDeFondo\), temaPin\(\)\);\s*if \(dRefPintar\) pintarReferencias\([^\n]*\);\s*pintar\(ctx, dibujos\.filter\(\(d\) => !esPuntoDeFondo\(d\)\), temaPin\(\)\);/.test(mapa)
    || !/circulo\(d\.x, d\.y, d\.r - ANILLO_PIN_PX, GRUPO\.fondo, ANILLO_PIN_PX\);/.test(ramaGrupo) || !/ctx\.fillText\(d\.texto, d\.x, d\.y \+ 0\.5\);/.test(ramaGrupo)
    || !/const GRUPO = \{ fondo: "#1[0-4]1[0-4]1[0-4]", texto: "#FFFFFF" \} as const;/.test(mapa) || /"analizado"/.test(mapa)) F("6 · el mapa no compone la capa (componerCapa, que agrupa lejos), o los grupos no van en tinta con su número, o vuelve el pin «✓ Analizado»");
  {
    const cp = require(join(RAIZ, "src/lib/explorar/colores-pin")) as typeof import("../../../src/lib/explorar/colores-pin");
    if (cp.COLORES_PIN.claro.comprar.fondo !== "#2B558F" || cp.COLORES_PIN.claro.analizado.fondo !== "#0F0F0F" || /C8323C|ROJO|signal-red/i.test(mapa)) F("6 · los colores de los pines no son el azul de Comprar y la tinta de los analizados, o el mapa usa el rojo");
  }

  // ── 7 · el pop-up con «Cambiar» ──
  const tc = ex.textoCambio({ antes: { pie: 20, veredicto: "COMPRAR", score: 88, flujo: 88363 }, despues: { pie: 10, plazo: 25, veredicto: "AJUSTA SUPUESTOS", score: 61, flujo: -45120 } }, (v) => (v === "COMPRAR" ? "Comprar" : v === "AJUSTA SUPUESTOS" ? "Ajustar" : "Buscar otro"));
  if (tc.titulo !== "Con pie 10 % este depto da Ajustar." || tc.detalle !== "Flujo mensual −$45.120 de tu bolsillo. Con 20 % daba Comprar 88 y +$88.363." || !tc.empeora) F(`7 · el texto del cambio: ${JSON.stringify(tc)}`);
  const tc2 = ex.textoCambio({ antes: { pie: 20, veredicto: "COMPRAR", score: 88, flujo: 88363 }, despues: { pie: 30, plazo: 25, veredicto: "COMPRAR", score: 92, flujo: 150000 } }, (v) => (v === "COMPRAR" ? "Comprar" : v));
  if (tc2.titulo !== "Con pie 30 % este depto da Comprar 92." || tc2.empeora) F(`7 · con más pie: ${JSON.stringify(tc2)}`);
  if (!ex.esPiePopup(10) || ex.esPiePopup(12) || !ex.esPlazoPopup(20) || ex.esPlazoPopup(35)) F("7 · las listas del pop-up");
  const av = codigo("src/components/guia/AvisoAntesDeAnalizar.tsx");
  if (!/data-modal-cambiar onClick=\{\(\) => setEditando\(true\)\}>\{EXPLORAR_COPY\.cambiar\}/.test(av)) F("7 · el pop-up no tiene «Cambiar»");
  if (!/void cambio\.recalcular\(combo\)\.then/.test(av)) F("7 · al cambiar no se recalcula con el servidor");
  // ⚠ ACTA (02-nov-2026, goal «Filtros v2 y negociar», tier EXPLORAR-NEGOCIAR) · un negociado de la capa «Si negocias» dice «Ver este depto a UF 2.950» (sin «Cambiar»: la noche lo
  // calculó con ese pie y plazo) y sus derivados son a ese precio; para todo lo demás, lo de siempre.
  if (!/const analizar = negociado \? NEGOCIADO_COPY\.analizarA\(negociado\.precioUF\) : da\?\.empeora \? EXPLORAR_COPY\.analizarIgual : AVISO_ANALIZAR\.analizar;/.test(av)) F("7 · si empeora el botón no dice «Ver igual»");
  // ⚠ ACTA (03-nov-2026, «el informe en camino», tier INFORME-EN-CAMINO) · la elección lleva además el veredicto que vio (`vista`).
  if (!/alAnalizar\(cambio \? \{ combinacion: combo, guardarPerfil: cambiada && guardar, vista \} : undefined\)/.test(av)) F("7 · la elección (pie, plazo, guardar) no viaja a analizar");
  if (!/data-modal-guardar>\s*<input type="checkbox" checked=\{guardar\}/.test(av) || !/\{EXPLORAR_COPY\.guardarPerfil\(combo\.piePct, combo\.plazoAnios, combo\.tasaPct\)\}/.test(av)) F("7 · falta la casilla de guardar como perfil");
  // ⚠ ACTA (30-oct-2026, goal «la tasa editable en Filtros») · la casilla nombra la tasa elegida y los derivados se calculan con la tasa que se ve.
  if (!/derivados: derivadosAviso\(negociado \? \{ \.\.\.depto, precioUF: negociado\.precioUF \} : depto, combo, \{ \.\.\.finanzas, tasa: tasaVista \}\),/.test(av)) F("7 · los derivados (dividendo, retorno) no siguen al cambio");
  // ⚠ ACTA (28-oct-2026) · en renta corta el pop-up va sin «Cambiar», como en la selección.
  if (!/cambio=\{filtros\.modalidad === "str" \|\| esNegociado\(confirmar\.it\) \? null : \{ recalcular: \(combo\) => recalcular\(confirmar\.it\.avisoId, combo\), base: \{ veredicto: confirmar\.it\.veredicto/.test(cli)) F("7 · el mapa no abre el pop-up con «Cambiar»");
  const rc = codigo("src/app/api/explorar/recalcular/route.ts");
  // ⚠ ACTA (30-oct-2026, goal «la tasa editable en Filtros») · la sonda recibe también la tasa elegida.
  if (!/const s = sondaDeCandidato\(c, \{ piePct: Number\(b\.piePct\), plazoAnios: Number\(b\.plazoAnios\), tasa \}, cfg\);/.test(rc) || !/!esPiePopup\(b\.piePct\) \|\| !esPlazoPopup\(b\.plazoAnios\)/.test(rc)) F("7 · el recálculo no va por la sonda con el pie y el plazo validados");
  const ed = codigo("src/lib/avisos/estandar-deptos.ts");
  // ⚠ ACTA (30-oct-2026, goal «financiamiento por defecto a 30 años») · el financiamiento por defecto de todo el sitio pasó a pie 20 % y 30 años (deptos/estandar.ts › PLAZO_POR_DEFECTO); las columnas *_25
  // siguen siendo el mismo aviso a 25 años, con su propia constante (PLAZO_COLUMNAS_25), para la opción de 25 de Filtros.
  if (!/export function sondaDeCandidato\(/.test(ed) || !/const s = sondaDeCandidato\(c, \{ piePct: pie, plazoAnios: PLAZO_COLUMNAS_25 \}, cfg, asOf\);/.test(ed)) F("7 · el estándar de 25 años y el recálculo no comparten la sonda");

  // ── 8 · la medición ──
  if (srv) {
    const v = srv.eventoExplorarVista({ userId: "u", filtros: F0, n: 312, analizados: 3, fuente: "pagina" });
    if (v.event !== "explorar_vista" || v.distinctId !== "u" || v.properties?.n !== 312 || v.properties?.analizados !== 3 || v.properties?.pie !== 20 || JSON.stringify(v.properties?.comunas) !== '["Providencia"]' || v.properties?.fuente !== "pagina") F(`8 · explorar_vista: ${JSON.stringify(v)}`);
    const a = srv.eventoExplorarAnaliza({ userId: "u", analysisId: "an", avisoId: "av", comuna: "Providencia", precioUF: 3600, m2: 61, piePct: 20, plazoAnios: 25 });
    if (a.event !== "explorar_analiza" || a.properties?.aviso_id !== "av" || a.properties?.analysis_id !== "an" || a.properties?.pie_pct !== 20) F(`8 · explorar_analiza: ${JSON.stringify(a)}`);
  }
  // ⚠ ACTA (26-oct-2026) · la vista lleva además `robot` (vista-entrada.ts › robotDeVisita; tier PAUTA-ARREGLOS §3).
  // ⚠ ACTA (28-oct-2026, Explorar como portal) · la vista de entrada sale por eventoPortalVista (los filtros y el orden); los
  // cambios los deja el navegador (los filtros se aplican ahí, sin pedir nada): EXPLORAR-PORTAL §10.
  if (!/void capturarServidor\(eventoPortalVista\(\{ userId: user\.id, filtros, orden, n, robot: robotDeVisita\(headers\(\)\.get\("user-agent"\), headers\(\)\), llegada: llegadaDeExplorar\(sp\.get\("desde"\)\) \}\)\)/.test(codigo("src/app/explorar/page.tsx"))) F("8 · la página no deja «explorar_vista»");
  if (!/posthog\?\.capture\(EVENTOS_PORTAL\.vista, \{ \.\.\.propsDeFiltros\(f, o\), n, fuente \}\)/.test(cli)) F("8 · cambiar un filtro no deja «explorar_vista»");
  if (textoOrigenArchivo("explorar") !== "Desde el mapa" || origenDeInforme({ avisoId: "x", desde: "explorar" }, new Set()) !== "explorar") F("8 · el archivo no dice «Desde el mapa»");

  // ── 10 · cualquier pie y plazo: una combinación que la noche no tiene ──
  const liviano = (leer("supabase/migrations/20261024_explorar_combos.sql").split("create or replace function").find((x) => x.startsWith(" public.explorar_universo_liviano")) ?? "");
  if (!ex.esCombinacionDeLaNoche({ pie: 20, plazo: 25 }) || !ex.esCombinacionDeLaNoche({ pie: 30, plazo: 30 }) || ex.esCombinacionDeLaNoche({ pie: 15, plazo: 20 }) || ex.esCombinacionDeLaNoche({ pie: 20, plazo: 20 })) F("10 · esCombinacionDeLaNoche");
  if (ex.claveCombo({ pie: 15, plazo: 20 }) !== "15-20") F("10 · la clave del combo");
  const ahora = new Date("2026-10-24T12:00:00Z");
  const vivo = { v: "COMPRAR", s: 80, f: 100, at: "2026-10-24T10:00:00Z" };
  if (!ex.comboVigente(vivo, "2026-10-24T03:00:00Z", ahora)) F("10 · un combo de hace dos horas, posterior a la noche, no vale");
  if (ex.comboVigente({ ...vivo, at: "2026-10-23T10:00:00Z" }, "2026-10-23T03:00:00Z", ahora)) F("10 · un combo de hace 26 horas sigue valiendo");
  if (ex.comboVigente(vivo, "2026-10-24T11:00:00Z", ahora)) F("10 · un combo anterior a una reevaluación de la fila sigue valiendo");
  if (ex.comboVigente(null, "2026-10-24T03:00:00Z", ahora) || ex.comboVigente({ v: "COMPRAR" }, "2026-10-24T03:00:00Z", ahora)) F("10 · sin combo, o sin fecha, vale");
  if (srv) {
    // Una base de mentira: el universo trae tres filas —A con el combo guardado y vigente, B con uno viejo (anterior a la
    // reevaluación), C sin combo—; la sonda de mentira da Comprar a C y Ajustar a B. Tienen que salir A y C, calcularse
    // solo B y C, guardarse B y C, y no tocar la RPC de la noche.
    const llamadas: string[] = [];
    const guardadas: Array<{ aviso_id: string; combo: Record<string, unknown> }> = [];
    const filaU = (id: string, combo: unknown, evaluado: string) => ({ id, comuna: "Providencia", lat: -33.43, lng: -70.61, superficie_m2: 60, dormitorios: 2, banos: 2, precio_uf: 3600, arriendo_monto: 500000, evaluado_at: evaluado, combo, pub_estado: null, pub_at: null });
    const pesada = (id: string) => ({ ...fila(id, null, null), score_cron: 70, arriendo: { monto: 500000, fuente: "radio", n: 5, radio: 1000, radioMonto: 500000, radioFuente: "radio", segmento: null }, venta: null, gastos_comunes: null, mediana_comuna: { x: 1 }, antiguedad_anios: null, antiguedad_origen: "supuesta", condicion: "usado", direccion: null, fecha_entrega: null, url: null });
    const pedidasPesadas: string[] = [];
    const filas = [
      filaU("A", { v: "COMPRAR", s: 91, f: 120000, at: "2026-10-24T10:00:00Z" }, "2026-10-24T03:00:00Z"),
      filaU("B", { v: "COMPRAR", s: 85, f: 90000, at: "2026-10-23T10:00:00Z" }, "2026-10-24T03:00:00Z"),
      filaU("C", null, "2026-10-24T03:00:00Z"),
    ];
    const admin = {
      rpc: (nombre: string, params: Record<string, unknown>) => {
        llamadas.push(nombre);
        if (nombre === "explorar_guardar_combos") { for (const x of params.filas as typeof guardadas) guardadas.push(x); return Promise.resolve({ data: guardadas.length, error: null }); }
        if (nombre === "explorar_filas_para_sonda") { const ids = params.ids as string[]; pedidasPesadas.push(...ids); return Promise.resolve({ data: ids.map(pesada), error: null }); }
        if (nombre === "explorar_universo_liviano") return Promise.resolve({ data: params.clave === "15-20" ? filas : [], error: null });
        return { range: async () => ({ data: [], error: null }) };
      },
    } as never;
    const sonda = (c: { avisoId: string }, combo: { piePct: number; plazoAnios: number }) => (combo.piePct !== 15 || combo.plazoAnios !== 20 ? null : c.avisoId === "C" ? { veredicto: "COMPRAR", score: 77, flujo: 50000, cuota: 1 } : { veredicto: "AJUSTA SUPUESTOS", score: 60, flujo: -10000, cuota: 1 });
    const cuenta = { calculados: 0, ms: 0 };
    const pines = await srv.pinesExplorar(admin, { ...F0, pie: 15, plazo: 20 }, ahora, cuenta, { sonda: sonda as never, cfg: { uf: 39000, tasa: 4.2 } });
    if (pines.map((p) => `${p.avisoId}:${p.score}`).join(",") !== "A:91,C:77") F(`10 · con una combinación nueva no salen los Comprar guardados más los calculados, por puntaje: ${pines.map((p) => `${p.avisoId}:${p.veredicto}:${p.score}`).join(",")}`);
    if (cuenta.calculados !== 2) F(`10 · se calcularon ${cuenta.calculados} y no los 2 que faltaban (B vencido por la reevaluación, C sin combo)`);
    if (llamadas.includes("explorar_pines") || !llamadas.includes("explorar_universo_liviano") || !llamadas.includes("explorar_guardar_combos")) F(`10 · las RPC: ${llamadas.join(",")} (una combinación nueva lee el universo y guarda; no toca la de la noche)`);
    if (pedidasPesadas.sort().join() !== "B,C") F(`10 · los datos pesados de la evaluación se piden para ${pedidasPesadas.join(",") || "nadie"} y no solo para lo que falta calcular (B, C)`);
    const ids = guardadas.map((g) => g.aviso_id).sort().join(",");
    if (ids !== "B,C" || !guardadas.every((g) => Object.keys(g.combo).join() === "15-20" && typeof (g.combo["15-20"] as { at?: unknown }).at === "string")) F(`10 · lo guardado no es solo lo calculado, bajo la clave del combo: ${JSON.stringify(guardadas).slice(0, 200)}`);
    if (!guardadas.some((g) => g.aviso_id === "B" && (g.combo["15-20"] as { v?: unknown }).v === "AJUSTA SUPUESTOS")) F("10 · lo que no da Comprar también se guarda (si no, se recalcularía en cada visita)");
    // La misma combinación, pedida de nuevo con todo guardado: nada se calcula y la sonda no corre.
    const llamadas2: string[] = [];
    const admin2 = { rpc: (nombre: string) => { llamadas2.push(nombre); return Object.assign(Promise.resolve({ data: [filaU("A", vivo, "2026-10-24T03:00:00Z")], error: null }), { range: async () => ({ data: [], error: null }) }); } } as never;
    const cuenta2 = { calculados: 0, ms: 0 };
    const otra = await srv.pinesExplorar(admin2, { ...F0, pie: 15, plazo: 20 }, ahora, cuenta2, { sonda: (() => { throw new Error("no debía calcular"); }) as never, cfg: { uf: 39000, tasa: 4.2 } });
    if (otra.length !== 1 || cuenta2.calculados !== 0 || llamadas2.includes("explorar_guardar_combos")) F("10 · con todo guardado igual calcula o guarda");
    // Y una combinación de la noche sigue saliendo de sus columnas, sin leer el universo.
    const llamadas3: string[] = [];
    const admin3 = { rpc: (nombre: string) => { llamadas3.push(nombre); return { range: async () => ({ data: [], error: null }) }; } } as never;
    await srv.pinesExplorar(admin3, F0, ahora);
    if (llamadas3.join() !== "explorar_pines") F(`10 · una combinación de la noche no sale de explorar_pines: ${llamadas3.join()}`);
  }
  // ⚠ ACTA (28-oct-2026, Explorar como portal) · la página solo cuenta la combinación de la noche (de la caché); una nueva la pide
  // el navegador enseguida, de a una comuna, y el número dice «Calculando… N de M comunas» mientras tanto. Pie y plazo viven en la
  // hoja de filtros, con las listas enteras.
  // ⚠ ACTA (03-nov-2026, «una sola caché, con una sola edad») · la noche se lee con nocheExplorar (el universo y la capa juntos, por
  // sello); la regla es la misma: solo si la combinación es de la noche, y nada calculado en el SSR.
  const pagX = codigo("src/app/explorar/page.tsx");
  // ⚠ ACTA 13-dic-2026 (regla de Comprar, tanda 3): la llamada suma la regla —`...conRegla(regla)`, el `regla` de nocheExplorar o las clases de la regla en una combinación calculada—; con la regla apagada el pedido es el de antes (lo fija REGLA-COMPRAR §11 y la foto 09). La regla de esta línea no cambia: solo la forma exacta de la llamada.
  if (!/universoDeLaNoche\(filtros\) \? nocheExplorar\(filtros\.pie, filtros\.plazo, null, undefined, "todo", regla\)\.catch\(\(\) => null\) : Promise\.resolve\(null\)/.test(pagX) || /universoCalculado|pinesCalculados/.test(pagX)) F("10 · la página calcula una combinación nueva en el SSR (tardaría segundos antes del primer byte)");
  if (!/if \(!universoDeLaNoche\(inicial\.filtros\)\) void asegurar\(inicial\.filtros\);/.test(cli)) F("10 · con una combinación nueva el navegador no pide los pines enseguida");
  // ⚠ ACTA (30-oct-2026, goal «la tasa editable en Filtros») · con una tasa elegida dice «Calculando con tu tasa…»; sin ella, como siempre.
  // ⚠ ACTA (04-nov-2026, la pasada de Fabrizio por /explorar, tier EXPLORAR-PASADA-0411) · el avance por comunas va en el pop-up del recálculo («Franco está recalculando con tu tasa de 5 %» y
  // «9 de 25 comunas»); abajo, «Calculando…» (o «Calculando con tu tasa…») solo mientras llega el universo.
  // ⚠ ACTA (04-nov-2026, después de la caída de la base; tier EXPLORAR-TURNOS) · el pop-up recibe además el estado de la cola
  // («ocupado», «pausado») y el respaldo del fusible.
  if (!/const enCalculo = conTasa \? PORTAL_COPY\.calculandoTasa : PORTAL_COPY\.calculando;/.test(cli) || !/\{progreso && \(\s*<PopupRecalculo texto=\{textoRecalculo\(filtros\)\} hechas=\{progreso\.hechas\} total=\{progreso\.total\} estado=\{progreso\.estado\}/.test(cli)) F("10 · el mapa no dice «Calculando…» mientras calcula");
  const hojaF = codigo("src/app/explorar/hoja-filtros.tsx");
  if (!/\{PIES_EXPLORAR\.map\(\(p\) => <option key=\{p\} value=\{p\}>/.test(hojaF) || !/\{PLAZOS_EXPLORAR\.map\(\(z\) => <option key=\{z\} value=\{z\}>/.test(hojaF)) F("10 · los filtros de pie y plazo no ofrecen las listas enteras");
  const sqlC = leer("supabase/migrations/20261024_explorar_combos.sql");
  if (!/add column if not exists combos jsonb null/.test(sqlC) || !/ae\.combos -> clave/.test(sqlC) || !/set combos = coalesce\(ae\.combos, '\{\}'::jsonb\) \|\| f\.combo/.test(sqlC)) F("10 · la caché no vive en avisos_evaluados.combos (la misma tabla que la noche) o pisa las otras combinaciones");
  if (/combos/.test(codigo("src/app/api/cron/evaluar-avisos/route.ts"))) F("10 · la evaluación nocturna toca `combos` (no tenía que cambiar)");
  if (!/const \{ data, error \} = await admin\.rpc\("explorar_universo_liviano", params\);\s*if \(error\) throw/.test(srvSrc) || !/const porCalcular = filas\.filter\(\(r\) => !comboVigente\(r\.combo, r\.evaluado_at, ahora\)\);/.test(srvSrc)) F("10 · el universo no se lee en un solo pedido o no se reparte entre lo vigente y lo que falta calcular");
  if (!/returns jsonb[\s\S]{0,200}select coalesce\(jsonb_agg\(jsonb_build_object\(/.test(liviano)) F("10 · el universo liviano no devuelve un solo jsonb (el tope de mil de PostgREST lo cortaría)");
  // ⚠ ACTA (02-nov-2026, goal de los cortes por statement_timeout, decisión de Fabrizio) · menos pedidos a la vez por persona
  // (eran unos 36: 3 comunas × 12 lotes, y la base cortaba por timeout): lo pesado de a 3 pedidos, el guardado de a 200 avisos
  // y de a un pedido, en segundo plano (después de responder), y el navegador pide 2 comunas a la vez. Una zona que falla
  // hace fallar esa comuna sin guardar nada; el mapa muestra las que sí cargaron y «Reintentar» pide solo las que faltan.
  // ⚠ ACTA (04-nov-2026, después de la caída de la base del 04-nov; goal de Fabrizio, tier EXPLORAR-TURNOS) · el guardado va en
  // tandas de 100 (eran 200) con 10 s como mucho por tanda y un reintento; su comportamiento lo prueba EXPLORAR-TURNOS sobre la función.
  if (!/const PEDIDOS_A_LA_VEZ = 3;/.test(srvSrc) || (srvSrc.match(/todos\.slice\(i, i \+ PEDIDOS_A_LA_VEZ\)\.map/g) ?? []).length !== 1
    || !/export const LOTE_GUARDADO = 100;/.test(srvSrc) || !/export const TANDA_GUARDADO_MS = 10_000;/.test(srvSrc) || (srvSrc.match(/for \(const lote of lotes\(nuevos, LOTE_GUARDADO\)\) \{/g) ?? []).length !== 1)
    F("10 · lo pesado no va de a 3 pedidos, o el guardado no va en tandas de 100 con su tope");
  const portalSrv = codigo("src/lib/explorar/portal-servidor.ts");
  if (!/const leidas = await Promise\.all\(comunas\.map\(\(c\) => leer\(c\)\)\);/.test(portalSrv) || /leer\(c\)\.catch\(/.test(portalSrv)) F("10 · una zona que falla se disimula como zona vacía (y se guardan avisos sin veredicto)");
  // ⚠ ACTA (04-nov-2026, la pasada de Fabrizio por /explorar, tier EXPLORAR-PASADA-0411) · la ruta pide también los − Ajustar (`conCapa`).
  // ⚠ ACTA (04-nov-2026, después de la caída de la base del 04-nov, 13:44-14:04 UTC; goal de Fabrizio, tier EXPLORAR-TURNOS) · el
  // guardado YA NO VA EN SEGUNDO PLANO: se espera dentro del turno del recálculo, así la comuna siguiente del navegador empieza
  // cuando terminó el guardado de la anterior, y el turno no se suelta con escrituras todavía en vuelo. Y el navegador pide DE A
  // UNA comuna (eran 2), por la cola de cola-recalculo.ts.
  if (!/if \(nuevos\.length\) await guardarCombos\(admin, clave, nuevos, \{ notar, seguir: turnos \? \(\) => !turnos\.abierto\(\) : undefined \}\);/.test(portalSrv) || /deps\.diferir/.test(portalSrv)
    || !/universoYCapaCalculados\(admin, \{ \.\.\.q, comunas \}, new Date\(\), cuenta, \{ conCapa, turnos, quien: user\.id, \.\.\.\(clasesRegla \? \{ clasesRegla \} : \{\}\) \}\)/.test(codigo("src/app/api/explorar/route.ts")))
    F("10 · lo calculado no se guarda dentro del turno (o la ruta no pasa los turnos)");
  const cliX = codigo("src/app/explorar/explorar-cliente.tsx");
  if ((cliX.match(/await recalcularEnCola</g) ?? []).length !== 2 || /COMUNAS_A_LA_VEZ|trabajador/.test(cliX)) F("10 · el navegador pide más de una comuna a la vez (o no por la cola)");
  if (!/return parcial && pedidas\.some\(\(c\) => hay\.has\(c\)\) \? u\.pines : null;/.test(cliX)
    || !/const universo = universoPara\(filtros, universos\) \?\? \(progreso == null && fallidasAqui\.length > 0 \? universoPara\(filtros, universos, true\) : null\);/.test(cliX)
    || !/setFallidas\(\{ clave, comunas: perdidas \}\);/.test(cliX)
    || !/\{universo && fallidasAqui\.length > 0 \? PORTAL_COPY\.errorComunas\(fallidasAqui\) : PORTAL_COPY\.error\}/.test(cliX))
    F("10 · si fallan algunas comunas, el mapa no muestra las que sí cargaron (o el aviso no dice cuáles faltan)");
  const errC = (await import("../../../src/lib/explorar/portal")).PORTAL_COPY.errorComunas;
  if (errC(["Santiago"]) !== "No pudimos traer los deptos de Santiago. Los demás ya están en el mapa." || errC(["Santiago", "Ñuñoa"]) !== "No pudimos traer los deptos de Santiago y Ñuñoa. Los demás ya están en el mapa."
    || errC(["A", "B", "C", "D"]) !== "No pudimos traer los deptos de 4 comunas. Los demás ya están en el mapa.") F("10 · el aviso de las comunas que no cargaron no es el aprobado");
  if (!liviano || /ae\.arriendo,|ae\.venta|mediana_comuna/.test(liviano)) F("10 · el universo liviano trae los jsonb de la evaluación (es lo que costaba 5,5 s), o no existe");
  if (ex.VIDA_COMBO_MS !== 24 * 3600_000) F("10 · la caché no dura 24 horas");

  // ── 9 · el dashboard y las compras ──
  // ⚠ ACTA (24-oct-2026, goal «Puerta B, parte 2», mockup 3b-dashboard.html) · el botón del dashboard vive en el mapa de la selección
  // (app/dashboard/mapa-casa.tsx, lib/casa/mapa-casa.ts › botonExplorar) y el número son los pines de Explorar menos nada:
  // la misma RPC, por pinesExplorar (lib/casa/mapa-casa-servidor.ts). Una sola casa.
  const { botonExplorar } = require(join(RAIZ, "src/lib/casa/mapa-casa")) as typeof import("../../../src/lib/casa/mapa-casa");
  // ⚠ ACTA (24-oct-2026, goal «Estás dentro con mapa, el perfil que se pliega y Explorar cerrado», recorrido de Fabrizio) · el botón dice el total de anoche en Santiago (el de /deptos); al tocarlo, /explorar abre con
  // los filtros del perfil.
  if (botonExplorar(4807) !== "Ver los 4.807 de Santiago en el mapa" || botonExplorar(0) !== "Ver el mapa" || botonExplorar(null) !== "Ver el mapa") F("9 · el botón del dashboard");
  const dash = codigo("src/app/dashboard/page.tsx");
  if ((dash.match(/<MapaCasa datos=\{mapa\} totalNoche=\{totalNoche\} \/>/g) ?? []).length !== 1 || !/datosMapaCasa\(admin, user\.id,/.test(dash) || !/const totalNoche = portada\.noche\?\.convienen \?\? null;/.test(dash)) F("9 · el dashboard no lleva el mapa de la selección con el botón a Explorar");
  const enCasa = codigo("src/app/dashboard/mapa-casa.tsx");
  // ⚠ ACTA 16-dic-2026 (regla de Comprar, tanda 5): la llamada suma la regla de la carga como último argumento (apagada por defecto).
  if (!/<EnlaceCarga href="\/explorar"[^\n]*data-casa="explorar-boton"[^\n]*>\s*\{botonExplorar\(totalNoche\)\}/.test(enCasa) || !/pinesExplorar\(admin, filtros, new Date\(\), undefined, \{\}, opts\.regla === true\)/.test(codigo("src/lib/casa/mapa-casa-servidor.ts"))) F("9 · el botón no va a /explorar o no cuenta con la misma RPC");
  const c = comprasDeExplorar({ filtros: "c=Providencia&t=2", avisoId: "abc", ticket: false });
  if (!/origen=explorar/.test(c.pack.href) || !/volver=%2Fexplorar%3Fc%3DProvidencia%26t%3D2%26a%3Dabc%26analizar%3D1/.test(c.pack.href) || !/product=single/.test(c.suelto.href) || !/origen=explorar/.test(c.suelto.href)) F(`9 · las compras no vuelven al mapa con el depto: ${c.pack.href} · ${c.suelto.href}`);
  if (!/product=pack3/.test(comprasDeExplorar({ filtros: "c=x", ticket: true }).pack.href) || comprasDeExplorar({ filtros: "c=x", ticket: true }).pack.label !== "3 créditos · $14.990") F("9 · con el ticket el pack no es el de $14.990");
  if (botonTrasPagar("/explorar?c=x&a=abc&analizar=1").texto !== "Volver al mapa" || botonTrasPagar("/explorar?c=x").href !== "/explorar?c=x") F("9 · la vuelta de Flow no vuelve al mapa");
  if (deptoDeVolverExplorar("/explorar?c=x&a=abc&analizar=1") !== "abc" || deptoDeVolverExplorar("/dashboard?t=1&a=abc") !== null) F("9 · deptoDeVolverExplorar");
  // ⚠ ACTA (28-oct-2026, Explorar como portal) · ya no hay mapa cerrado: la vuelta pagada se abre y se analiza siempre.
  if (!/autoAnalizar=\{sp\.get\("analizar"\) === "1" \? a : null\}/.test(codigo("src/app/explorar/page.tsx")) || !/if \(cuenta\.saldo\.tipo === "sin"\) setConfirmar\(\{ it, sin: true \}\);\s*else void analizar\(it\);/.test(cli)) F("9 · la vuelta pagada no analiza el depto sola");
  if (!/"\/dashboard\/:path\*", "\/explorar",/.test(leer("src/middleware.ts"))) F("9 · /explorar no pasa por el middleware (la sesión no se refresca)");

  if (fallas.length) {
    console.log(`  ✗ EXPLORAR · ${fallas.length} falla(s):`);
    for (const f of fallas) console.log(`     · ${f}`);
  } else {
    console.log("  ✓ VERDE — el perfil arma el mapa del dashboard y nada de Explorar lo toca; solo Comprar, de a mil; analizar por la ruta de la guía; el mapa después del primer pintado; las cifras del pin y el pop-up con «Cambiar»; la medición y el botón del dashboard; cualquier pie y plazo");
  }
  return { hard: fallas.length };
}

// ACTA DE MUTACIÓN (23-oct-2026). CONTRA EL CÓDIGO DE HOY: en rojo mientras se construía (la píldora que contaba las tarjetas
// antes del mapa y el TOPE_HOJA desde el cliente fueron hallazgos del QA que el tier fijó después). Y 26 mutaciones, cada una
// restaurada byte a byte, todas ROJAS (scratchpad mutar-explorar.cjs): M1 un chip escribe el perfil · M2 el filtro muta el
// anterior · M3 la lib deja pasar Ajustar · M4 la API escribe · M5 sin paginar (limit) · M6 el SQL sin el filtro de Comprar ·
// M7 la ruta de la guía sin validar el pie · M8 analisis_creado sin via explorar · M9 el mapa depende del saldo · M10 el aviso
// E no se cierra · M11 sin «Ahora no» · M12 el mapa con SSR · M13 sin esperar la página quieta · M14 el servidor manda todos
// los pines · M15 la píldora cuenta las tarjetas · M16 «Revisado con…» sin el enlace · M17 los agrupados por latitud a secas ·
// M18 «Ver igual» nunca · M19 la elección no viaja · M20 el recálculo sin validar el pie · M21 explorar_vista sin los
// pines · M22 el botón del dashboard sin el número · M23 la compra no vuelve al mapa · M24 /explorar fuera del middleware ·
// M25 la URL acepta un pie que la noche no evaluó · M26 TOPE_HOJA desde el cliente. Y el mapa quieto (medido en producción
// 9,7 s de LCP sin él, mutar-quieto.cjs): Q1 sin precarga · Q2 sin prioridad alta · Q3 se va al crear el mapa y no con las
// teselas · Q4 la foto pesada. 4/4 ROJO. Y el incrustado (como archivo precargado el LCP daba 2,5 s; mutar-quieto2.cjs): Q1'
// sin la precarga de escritorio · Q2'' el mapa quieto después del real · Q3' el incrustado entra al JS del cliente · Q4' el
// incrustado pesado · Q5' sin prioridad alta. 5/5 ROJO.
// CUALQUIER PIE Y PLAZO (24-oct-2026, mutar-combos.cjs): K1 el combo vale aunque la fila se reevaluó después · K2 vale para
// siempre · K3 lo calculado no se guarda · K4 se calcula todo, lo vigente también · K5 una combinación nueva pasa por la RPC de
// la noche · K6 la página calcula en el SSR · K7 el navegador no dice «Calculando…» · K8 los chips vuelven a las cuatro de la
// noche · K9 el perfil abre con el pie de la noche · K10 el cron toca combos · K11 lo pesado se pide para todos. 11/11 ROJO.

if (require.main === module) {
  runExplorarTier().then((r) => process.exit(r.hard ? 1 : 0));
}

// ACTA DE MUTACIÓN (30-oct-2026, goal del recorrido real). Los predicados reescritos, 3 de 3 en ROJO (runner `mutar-recorrido.cjs` en el scratchpad de la sesión cb466df3; cada archivo restaurado byte a byte): X1 la lista
// sin plazo cae en 25 · X2 con la lista el mapa se esconde · X3 las columnas de 25 se evalúan a 30.

// ACTA DE MUTACIÓN (30-oct-2026, goal «la tasa editable en Filtros»): X1 y X2 —la ruta del mapa y el recálculo sin la tasa—, en ROJO (runner `mutar-tasa.cjs` en el scratchpad de la sesión cb466df3; cada archivo restaurado byte a byte).

// ACTA DE MUTACIÓN (02-nov-2026, goal «la puerta a Explorar en los correos»): X1 —la página sin «explorar_vista», con la llegada en la vista—, en ROJO (runner `mutar-puerta.cjs` en el scratchpad de la sesión cb466df3; cada archivo restaurado byte a byte).

// ── ACTA DE MUTACIONES (02-nov-2026, goal de los cortes por statement_timeout) ──
// §10 reescrito (menos pedidos a la vez, guardado de fondo, la zona fallida y los pines parciales): 9 de 9 en ROJO (runner `mutar-fase2.cjs` en el scratchpad de la sesión b526f69b; cada archivo restaurado byte a byte, con hash):
// E1 lo pesado de a 12 · E2 el guardado de a 500 · E3 la zona fallida como vacía (también EXPLORAR-PORTAL §7) · E4 el
// guardado no se difiere (también EXPLORAR-PORTAL §7) · E5 la ruta sin waitUntil · E6 tres comunas a la vez · E7 sin pines
// parciales · E8 el aviso genérico siempre · E9 otro texto del aviso.
