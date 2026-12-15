// ─────────────────────────────────────────────────────────────────────────────
// TIER MIS-DEPTOS · LA PUERTA PROPIA DE MIS DEPTOS (15-dic-2026; láminas 21 y 21a, aprobada por Fabrizio). Corre dentro del QUICK. Puro y
// estático: no escribe en la base, no lee el mapa (ni gasta su cupo) ni llama al modelo. Cada bloque se verificó en rojo mutando la línea
// que vigila (el reporte de la rama dice cuál).
//  1 · El interruptor propio (`config.mis_deptos_modo`: apagado | lista | todos): sin fila o con un valor que no se entiende, apagado; la
//      lista (`config.mis_deptos_lista`) acepta correos exactos y un comodín al final de la parte local.
//  2 · Quién entra: con informe de un aviso (sin pago pendiente) o con una orden firmada; lo decide el servidor en UN lugar
//      (accesoMisDeptos), que no mira el interruptor de Invierte con Franco; la página, el menú y su ruta lo llaman.
//  3 · La lista: el mismo depto con dos informes es una fila (la más reciente); con orden e informe, la fila de la orden; las de orden
//      van primero. Pestañas solo con las dos modalidades.
//  4 · Adónde lleva cada fila: la de informe a su informe (renta larga o corta); solo la de orden a la página del depto en Invierte.
//  5 · El botón: «Comparar estos 2/3» con 2 o 3 marcados; si no, el paso del depto que le toca a la persona; si no, ninguno. Sin
//      «Analizar un depto que encontré».
//  6 · El menú de la cuenta lleva «Mis deptos» a la ruta propia, y solo si la puerta lo deja.
//  7 · Lo que se lee: sin puntaje, sin «pide» ni «asesoría de inversión».
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import {
  MIS_DEPTOS_COPY, URL_MIS_DEPTOS, botonMisDeptos, correoEnLista, filasMisDeptos, hrefFila, leerListaMisDeptos, leerModoMisDeptos,
  pestanasMisDeptos, puedeVerMisDeptos, tituloFila, type FilaInforme, type FilaOrden,
} from "../../../src/lib/mis-deptos/mis-deptos";

const leer = (p: string) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");
const sinComentarios = (s: string) => s.replace(/\/\*[^]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");

const id = (n: number) => `cccccccc-0000-4000-8000-${String(n).padStart(12, "0")}`;
const inf = (n: number, p: Partial<FilaInforme> = {}): FilaInforme => ({ tipo: "informe", avisoId: id(n), modalidad: "larga", informeId: `i${n}`, creado: "2026-12-01T00:00:00Z", comuna: "Ñuñoa", lugar: "Metro Chile España", codigo: 100 + n, dormitorios: 2, banos: 1, m2: 50, veredicto: "comprar", publicado: true, cifras: { precioUF: 3000, arriendo: null, rindePct: null, alMes: null }, ...p });
const orden = (n: number, tuyo: boolean): FilaOrden => ({ tipo: "orden", avisoId: id(n), modalidad: "larga", informeId: null, comuna: "Providencia", lugar: null, codigo: null, dormitorios: 1, banos: 1, m2: 38, veredicto: "comprar", publicado: true, cifras: { precioUF: 2773, arriendo: null, rindePct: null, alMes: null },
  estado: tuyo ? { chip: "Te toca a ti", tono: "ciruela", titulo: "Haz tu oferta" } : { chip: "Franco está en eso", tono: "gris", titulo: "Oferta presentada" },
  camino: { actual: 2, total: 6, pasos: ["hecho", tuyo ? "tuyo" : "franco", "pendiente", "pendiente", "pendiente", "pendiente"], nombre: null } });

export function runMisDeptos(F: (m: string) => void): void {
  // ── 1 · EL INTERRUPTOR PROPIO ──
  for (const v of [null, undefined, "", "Todos ", "si", "true", 1, "lista,todos"]) if (leerModoMisDeptos(v) !== (v === "Todos " ? "todos" : "apagado")) F(`1 · el modo ${JSON.stringify(v)} no se lee como corresponde (lo desconocido es apagado)`);
  if (leerModoMisDeptos("lista") !== "lista" || leerModoMisDeptos("todos") !== "todos") F("1 · «lista» o «todos» no se leen");
  const lista = leerListaMisDeptos('["qa-puertac-1016-*@refranco.ai","Fabriziosciaraffia+qa-invierte@gmail.com"]');
  if (!correoEnLista("qa-puertac-1016-invita-chromium-a@refranco.ai", lista) || !correoEnLista("fabriziosciaraffia+qa-invierte@gmail.com", lista)) F("1 · un correo de la lista no entra (comodín o mayúsculas)");
  if (correoEnLista("fabriziosciaraffia@gmail.com", lista) || correoEnLista("qa-puertac-1016-x@otro.ai", lista) || correoEnLista("xqa-puertac-1016-a@refranco.ai", lista)) F("1 · entra un correo que no está en la lista");
  if (leerListaMisDeptos("a@b.cl, c@d.cl\ne@f.cl").length !== 3 || leerListaMisDeptos("{malo").length !== 0) F("1 · la lista en texto no se lee");
  // ── 2 · QUIÉN ENTRA ──
  const base = { email: "qa-puertac-1016-a@refranco.ai", lista, tieneInforme: true, tieneOrden: false };
  if (puedeVerMisDeptos({ ...base, modo: "apagado" })) F("2 · apagado, alguien entra");
  if (!puedeVerMisDeptos({ ...base, modo: "lista" }) || puedeVerMisDeptos({ ...base, modo: "lista", email: "persona@gmail.com" })) F("2 · en «lista» no decide la lista");
  if (!puedeVerMisDeptos({ ...base, modo: "todos", email: "persona@gmail.com" })) F("2 · en «todos» no entra quien tiene un informe");
  if (!puedeVerMisDeptos({ ...base, modo: "todos", tieneInforme: false, tieneOrden: true })) F("2 · no entra quien solo tiene la orden firmada");
  if (puedeVerMisDeptos({ ...base, modo: "todos", tieneInforme: false })) F("2 · entra quien no tiene nada que mostrar");
  if (puedeVerMisDeptos({ ...base, modo: "lista", email: null })) F("2 · en «lista» entra alguien sin correo");
  const srv = sinComentarios(leer("src/lib/mis-deptos/mis-deptos-servidor.ts"));
  const iAcc = srv.indexOf("export async function accesoMisDeptos("), acc = iAcc < 0 ? "" : srv.slice(iAcc, srv.indexOf("\n}\n", iAcc));
  if (!acc || /accesoInvierte|accesoInvierteV2|invierte_v2_modo/.test(acc)) F("2 · la puerta de Mis deptos mira el interruptor de Invierte con Franco");
  if (!/if \(modo === "apagado"\) return false;/.test(acc) || !/return puedeVerMisDeptos\(\{ modo, email: user\.email, lista, tieneInforme: \(inf\.data \?\? \[\]\)\.length > 0, tieneOrden: !!orden \}\);/.test(acc)) F("2 · accesoMisDeptos no decide con el interruptor, el informe y la orden");
  if (!/\.or\("pending_payment\.is\.null,pending_payment\.eq\.false"\)/.test(srv) || !/\.not\("input_data->origenAviso->>avisoId", "is", null\)/.test(srv)) F("2 · cuenta un informe con pago pendiente o sin aviso");
  if (!/\.from\("config"\)\.select\("key, value"\)\.in\("key", \[CLAVE_MODO_MIS_DEPTOS, CLAVE_LISTA_MIS_DEPTOS\]\)/.test(srv)) F("2 · el interruptor no se lee de `config` con sus dos claves");
  const pag = sinComentarios(leer("src/app/mis-deptos/page.tsx"));
  if (!/if \(!\(await accesoMisDeptos\(admin, user\)\)\) notFound\(\);/.test(pag) || !/if \(!user\) redirect\(`\/entrar\?next=\$\{encodeURIComponent\(URL_MIS_DEPTOS\)\}`\);/.test(pag)) F("2 · la página no pasa por la puerta (o sin sesión no pide entrar)");
  if (!/const ve = user \? await accesoMisDeptos\(createServiceClient\(\), user\) : false;/.test(sinComentarios(leer("src/app/api/mis-deptos/menu/route.ts")))) F("2 · la ruta del menú no usa la misma puerta");
  // ── 3 · LA LISTA ──
  const dos = filasMisDeptos([inf(1, { informeId: "viejo" }), inf(1, { informeId: "nuevo", creado: "2026-12-09T00:00:00Z" })], []);
  if (dos.length !== 1 || dos[0].informeId !== "nuevo") F("3 · el mismo depto con dos informes no es una fila con el más reciente");
  const mez = filasMisDeptos([inf(2, { creado: "2026-12-10T00:00:00Z" }), inf(3), inf(4, { creado: "2026-12-05T00:00:00Z" })], [orden(3, false)]);
  if (mez.length !== 3 || mez[0].tipo !== "orden" || mez[0].avisoId !== id(3) || mez[0].informeId !== "i3") F("3 · la fila con orden no absorbe su informe o no va primero");
  if (mez[1]?.avisoId !== id(2) || mez[2]?.avisoId !== id(4)) F("3 · las filas con informe no van de la más reciente a la más vieja");
  const corta = filasMisDeptos([inf(5), inf(6, { modalidad: "corta" })], []);
  if (pestanasMisDeptos(corta).join() !== "larga,corta" || pestanasMisDeptos(dos).length) F("3 · las pestañas no salen solo con las dos modalidades");
  if (tituloFila(inf(1)) !== "Ñuñoa · Chile España") F("3 · el título no es «Comuna · calle» sin «Metro»");
  // ── 4 · ADÓNDE LLEVA CADA FILA ──
  if (hrefFila(inf(1)) !== "/analisis/i1" || hrefFila(inf(6, { modalidad: "corta" })) !== "/analisis/renta-corta/i6") F("4 · una fila con informe no lleva a su informe");
  if (hrefFila(mez[0]) !== `/invierte/depto/${id(3)}`) F("4 · la fila con orden no lleva a la página del depto");
  const vista = sinComentarios(leer("src/app/mis-deptos/vista.tsx"));
  if (!/<a className="md-enlace" href=\{hrefFila\(f\)\}/.test(vista) || /\/invierte/.test(vista)) F("4 · la vista no arma el enlace de la fila con hrefFila");
  // ── 5 · EL BOTÓN ──
  const tres = filasMisDeptos([inf(1), inf(2), inf(3), inf(4)], [orden(9, true)]);
  const b2 = botonMisDeptos(tres, [id(1), id(2)]);
  // ⚠ ACTA 15-dic-2026 (paso 3, decisión de Fabrizio): «Comparar estos N» deja de ir a /comparar y abre la comparación dentro de Mis
  // deptos (la vigila el tier MIS-DEPTOS-COMPARAR).
  if (b2?.texto !== "Comparar estos 2" || b2.href !== "/mis-deptos?comparar=i1,i2") F("5 · con dos marcados no es «Comparar estos 2» dentro de Mis deptos");
  if (botonMisDeptos(tres, [id(1), id(2), id(3)])?.texto !== "Comparar estos 3") F("5 · con tres marcados no es «Comparar estos 3»");
  const b4 = botonMisDeptos(tres, [id(1), id(2), id(3), id(4)]);
  if (b4?.tipo === "comparar") F("5 · con cuatro marcados se ofrece comparar");
  if (botonMisDeptos(tres, [])?.texto !== "Haz tu oferta" || botonMisDeptos(tres, [id(1)])?.href !== `/invierte/depto/${id(9)}`) F("5 · sin dos marcados el botón no es el paso que le toca a la persona");
  if (botonMisDeptos(filasMisDeptos([inf(1)], [orden(9, false)]), []) !== null) F("5 · con el depto en manos de Franco hay botón");
  if (/Analizar un depto que encontr/.test(vista) || /Analizar un depto que encontr/.test(leer("src/lib/mis-deptos/mis-deptos.ts"))) F("5 · sigue «Analizar un depto que encontré»");
  // ⚠ ACTA 15-dic-2026 (paso 3): mientras se compara, el botón negro se va (la comparación no tiene «Comparar estos N»); el resto igual.
  if ((vista.match(/className="md-principal"/g) ?? []).length !== 1 || !/\{boton && !comparar\?\.length \? <a className="md-principal" href=\{boton\.href\}/.test(vista)) F("5 · no hay un solo botón principal, el de botonMisDeptos (y fuera mientras se compara)");
  // ── 6 · EL MENÚ ──
  if (URL_MIS_DEPTOS !== "/mis-deptos") F("6 · la ruta propia no es /mis-deptos");
  const hdr = sinComentarios(leer("src/components/chrome/HeaderFranco.tsx"));
  if (!/fetch\("\/api\/mis-deptos\/menu"/.test(hdr) || !/const misDeptos = useMisDeptos\(email\);/.test(hdr) || !/\{misDeptos && <EnlaceCarga href=\{URL_MIS_DEPTOS\}/.test(hdr)) F("6 · el menú de la cuenta no lleva «Mis deptos» a su ruta, o no pregunta a la puerta");
  // ── 7 · LO QUE SE LEE ──
  const textos = JSON.stringify(MIS_DEPTOS_COPY) + vista;
  if (/\bpide\b|asesor[ií]a de inversi[oó]n|puntaje|score/i.test(textos)) F("7 · Mis deptos dice «pide», «asesoría de inversión» o muestra el puntaje");
  const css = leer("src/app/mis-deptos/mis-deptos.css");
  // La letra de la app (Inter, `--font-ui`) en la raíz y ninguna otra; la Serif solo vive en el wordmark (MarcaF).
  if (!/^\.md \{[^}]*font-family: var\(--font-ui\)/m.test(css) || /monospace|Source Serif|JetBrains|var\(--font-(?!ui\))/i.test(css)) F("7 · Mis deptos pone otra letra que Inter");
}

export async function runMisDeptosTier(): Promise<{ hard: number }> {
  console.log("\n─── TIER MIS-DEPTOS (la puerta propia: el interruptor y la lista, quién entra, una fila por depto, adónde lleva, el botón y el menú · 0 tokens) ───");
  const fallas: string[] = [];
  runMisDeptos((m) => fallas.push(m));
  for (const f of fallas) console.log(`  ✗ ${f}`);
  console.log(fallas.length ? `  ${fallas.length} falla(s) dura(s)` : "  ✓ MIS-DEPTOS en orden");
  return { hard: fallas.length };
}

if (process.argv[1]?.endsWith("mis-deptos-catch-test.ts")) {
  void runMisDeptosTier().then((r) => process.exit(r.hard ? 1 : 0));
}
