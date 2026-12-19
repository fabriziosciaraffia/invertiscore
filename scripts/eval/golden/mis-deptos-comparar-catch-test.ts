// ─────────────────────────────────────────────────────────────────────────────
// TIER MIS-DEPTOS-COMPARAR · LA COMPARACIÓN DENTRO DE MIS DEPTOS (15-dic-2026; lámina 15a, paso 3 que pidió Fabrizio). Corre dentro del
// QUICK. Puro y estático: no escribe en la base, no lee el mapa (ni gasta su cupo) ni llama al modelo. Cada bloque se verificó en rojo
// mutando la línea que vigila (el reporte de la rama dice cuál).
//  1 · El mismo bloque del mapa: la frase de quién gana (quienGana) arriba, sobre las columnas de columnasMisDeptos, con cifraAlMes y
//      las etiquetas de COMPARAR_MAPA_COPY; hasta tres deptos y nunca menos de dos.
//  2 · «Comparar estos N» abre la comparación en /mis-deptos?comparar=…, la página la arma con filasAComparar(idsCompararMis(…)) y hay
//      una forma clara de volver a la lista («Volver a Mis deptos», a /mis-deptos).
//  3 · Todas las cifras salen del informe: la columna de un depto con orden dice lo de su informe, no lo de la orden; la línea del
//      supuesto es la del mapa («Todas con pie 20 % a 30 años.»).
//  4 · Sin «Puntaje»: score null en todas las columnas (la frase no desempata por puntaje); el veredicto es una fila.
//  5 · «Precio para ofertar»: solo si al menos uno tiene orden; el de orden dice el precio de la orden, el de informe «En el informe»;
//      nunca precioSugeridoUF.
//  6 · Un depto que ya salió del mapa se compara desde su informe, con «Ya no está publicado» y sin foto.
//  7 · Renta corta solo con renta corta; su fila dice «Ingreso estimado».
//  8 · /comparar queda como está, con UN SOLO enlace fuera de su propia página: COMPARAR_TODOS_HREF en comparar-mis.ts, que usa solo
//      enlaceCompararInicio (⚠ ACTA 17-dic-2026, Fabrizio: nadie pierde el «Comparar» del inicio; el 15-dic no se aceptaba ninguno).
//      Cualquier otro literal a /comparar, en ese archivo o en otro, o la constante usada en otro lado, sale rojo.
//  9 · Lo que se lee: sin «pide» ni «puntaje».
// Revisión de Fabrizio en Chrome (15-dic-2026):
// 10 · A miles, como en el mapa: el arriendo y el flujo de las columnas y la frase («+$5.000», «$20.000 de diferencia»).
// 11 · La columna de un depto que ya salió del mapa dice «Precio del informe»; las demás, «Publicado».
// 13 · En computador (láminas 25 y 25a, 19-dic-2026): Mis deptos cerca de 1080 con dos columnas, título y pestañas en una fila, «Comparar
//      estos 2» abajo al centro, el círculo a 24 px de la esquina; la comparación con tres columnas, «Agregar otro depto» y la conclusión al
//      costado. Bajo 1024 px, todo como antes.
// 12 · El «Comparar» del inicio (⚠ ACTA 17-dic-2026, Fabrizio: nadie pierde lo que tiene): con dos análisis cualesquiera, como en
//      master. A la comparación de Mis deptos solo con la puerta, dos comparables y ningún análisis fuera de Mis deptos (los hechos a
//      mano); si no, a /comparar (enlaceCompararDelInicio → enlaceCompararInicio). Sin poder contar los de fuera, /comparar.
// ─────────────────────────────────────────────────────────────────────────────
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { COMPARAR_MAPA_COPY as K, quienGana } from "../../../src/lib/explorar/comparar-mapa";
import {
  COMPARAR_TODOS_HREF, enlaceCompararInicio, COMPARAR_MIS_COPY, celdaOfertar, columnasMisDeptos, conFilaOfertar, enlaceCompararCasa, etiquetaPrecio, filasAComparar, hrefCompararMis, idsCompararMis,
  veredictoVisible,
} from "../../../src/lib/mis-deptos/comparar-mis";
import { botonMisDeptos, filasMisDeptos, type FilaInforme, type FilaOrden } from "../../../src/lib/mis-deptos/mis-deptos";

const leer = (p: string) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");
const sinComentarios = (s: string) => s.replace(/\/\*[^]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");

const id = (n: number) => `dddddddd-0000-4000-8000-${String(n).padStart(12, "0")}`;
const infId = (n: number) => `eeeeeeee-0000-4000-8000-${String(n).padStart(12, "0")}`;
const inf = (n: number, c: Partial<FilaInforme["cifras"]> = {}, p: Partial<FilaInforme> = {}): FilaInforme => ({
  tipo: "informe", avisoId: id(n), modalidad: "larga", informeId: infId(n), creado: "2026-12-01T00:00:00Z", comuna: "Ñuñoa", lugar: `Lugar ${n}`,
  codigo: 100 + n, dormitorios: 2, banos: 1, m2: 50, veredicto: "comprar", publicado: true,
  cifras: { precioUF: 3000, arriendo: 650_000, rindePct: 6.5, alMes: 20_000, ...c }, ...p,
});
const orden = (n: number, oferta: FilaOrden["oferta"]): FilaOrden => ({
  tipo: "orden", avisoId: id(n), modalidad: "larga", informeId: null, comuna: "Providencia", lugar: `Lugar ${n}`, codigo: 100 + n, dormitorios: 2,
  banos: 1, m2: 50, veredicto: "comprar", publicado: true, cifras: { precioUF: 2773, arriendo: null, rindePct: null, alMes: 999_000 },
  estado: { chip: "Te toca a ti", tono: "ciruela", titulo: "Haz tu oferta" }, oferta,
  camino: { actual: 2, total: 6, pasos: ["hecho", "tuyo", "pendiente", "pendiente", "pendiente", "pendiente"], nombre: null },
});

/** Los archivos de `src` que nombran COMPARAR_TODOS_HREF, salvo el que la declara. */
function usosDeLaConstante(dir: string, salvo: string): string[] {
  const out: string[] = [];
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) { out.push(...usosDeLaConstante(p, salvo)); continue; }
    if (/\.(tsx?|mjs)$/.test(n) && p.replace(/\\/g, "/") !== salvo && /\bCOMPARAR_TODOS_HREF\b/.test(sinComentarios(leer(p)))) out.push(p.replace(/\\/g, "/"));
  }
  return out;
}

/** Los archivos de `src` que enlazan a /comparar (sin contar su propia página). */
function enlacesAComparar(dir = "src"): string[] {
  const out: string[] = [];
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) { if (p.replace(/\\/g, "/") !== "src/app/comparar") out.push(...enlacesAComparar(p)); continue; }
    if (!/\.(tsx?|mjs)$/.test(n)) continue;
    if (/["'`]\/comparar(?:[?"'`/]|$)/m.test(sinComentarios(leer(p)))) out.push(p.replace(/\\/g, "/"));
  }
  return out;
}

export function runMisDeptosComparar(F: (m: string) => void): void {
  const vista = sinComentarios(leer("src/app/mis-deptos/comparar.tsx"));
  const lista = sinComentarios(leer("src/app/mis-deptos/vista.tsx"));
  const pagina = sinComentarios(leer("src/app/mis-deptos/page.tsx"));
  const lib = sinComentarios(leer("src/lib/mis-deptos/comparar-mis.ts"));

  // ── 1 · EL MISMO BLOQUE DEL MAPA ──
  const dos = filasMisDeptos([inf(1, { rindePct: 6.6, alMes: 25_000 }), inf(2, { precioUF: 2650, rindePct: 7.1, alMes: 5_113 })], []);
  const cmp2 = filasAComparar(dos, [infId(1), infId(2)]);
  if (cmp2.length !== 2) F(`1 · con dos informes la comparación trae ${cmp2.length}`);
  if (!/^Cada uno gana en algo: /.test(quienGana(columnasMisDeptos(cmp2)))) F("1 · la frase de dos no es la del mapa");
  const cuatro = filasMisDeptos([inf(1), inf(2), inf(3), inf(4)], []);
  if (filasAComparar(cuatro, [infId(1), infId(2), infId(3), infId(4)]).length !== 3) F("1 · con cuatro pedidos no se queda en tres");
  if (filasAComparar(cuatro, [infId(1)]).length !== 0) F("1 · con uno solo se arma una comparación");
  if (idsCompararMis([infId(1), infId(1), "x", infId(2), infId(3), infId(4)].join(",")).join(",") !== [infId(1), infId(2), infId(3)].join(",")) F("1 · los ids de la dirección no se limpian (válidos, sin repetir, hasta tres)");
  if (!/const cols = columnasMisDeptos\(filas\);/.test(vista) || !/const frase = quienGana\(cols\);/.test(vista)) F("1 · la vista no arma la frase con quienGana sobre columnasMisDeptos");
  const iFrase = vista.indexOf('data-mis-deptos="comparar-frase"'), iCol = vista.indexOf('data-mis-deptos="comparar-col"');
  if (iFrase < 0 || iCol < 0 || iFrase > iCol) F("1 · la conclusión de Franco no va arriba de las columnas");
  if (!/<dt>\{cifraAlMes\(c\.flujo\)\.et\}<\/dt>/.test(vista) || !/className="ex-cmp md-cmp"/.test(vista)) F("1 · la vista no usa cifraAlMes o el bloque del mapa (ex-cmp)");

  // ── 2 · EL BOTÓN, LA PÁGINA Y VOLVER ──
  const b = botonMisDeptos(dos, [id(1), id(2)]);
  if (b?.href !== hrefCompararMis([infId(1), infId(2)]) || !b.href.startsWith("/mis-deptos?comparar=")) F("2 · «Comparar estos 2» no abre la comparación dentro de Mis deptos");
  if (!/const comparar = filasAComparar\(filas, idsCompararMis\(pedido\)\);/.test(pagina) || !/if \(!comparar\.length\) redirect\(URL_MIS_DEPTOS\);/.test(pagina) || !/<VistaMisDeptos filas=\{filas\} comparar=\{comparar\} \/>/.test(pagina)) F("2 · la página no arma la comparación con filasAComparar o no vuelve a la lista");
  if (!/\{comparar && comparar\.length > 0 \? <CompararMisDeptos filas=\{comparar\} \/>/.test(lista)) F("2 · la vista de la lista no abre la comparación");
  if (!/<a className="ex-cmp-volver md-cmp-volver" href=\{URL_MIS_DEPTOS\}[^>]*>\{M\.volver\}<\/a>/.test(vista) || COMPARAR_MIS_COPY.volver !== "Volver a Mis deptos") F("2 · falta «Volver a Mis deptos» a la lista");
  if (!/e\.key === "Escape"\) router\.push\(URL_MIS_DEPTOS\)/.test(vista)) F("2 · Escape no vuelve a la lista");

  // ── 3 · LAS CIFRAS DEL INFORME, CON UN SOLO SUPUESTO ──
  const conOrden = filasMisDeptos([inf(1, { precioUF: 2990, alMes: 25_000, rindePct: 6.6 }), inf(2, { precioUF: 2650 })], [orden(1, { tipo: "monto", uf: 2650 })]);
  const cmpO = filasAComparar(conOrden, [infId(1), infId(2)]);
  const colO = columnasMisDeptos(cmpO);
  if (cmpO[0]?.tipo !== "orden") F("3 · la fila con orden no entra a la comparación");
  if (colO[0]?.precioUF !== 2990 || colO[0]?.flujo !== 25_000 || colO[0]?.rindePct !== 6.6) F("3 · la columna con orden no dice lo de su informe");
  if (COMPARAR_MIS_COPY.condiciones !== K.condiciones(20, 30) || !/\{M\.condiciones\}/.test(vista)) F("3 · la línea del supuesto no es la del mapa");
  if (/\bf\.cifras\b/.test(vista)) F("3 · la vista lee las cifras de la fila y no las del informe");

  // ── 4 · SIN PUNTAJE; EL VEREDICTO ES UNA FILA ──
  if (colO.some((c) => c.score != null) || !/score: null/.test(lib)) F("4 · una columna trae puntaje");
  if (!/<dt>\{K\.veredicto\}<\/dt>/.test(vista) || veredictoVisible(cmpO[0]) !== "comprar") F("4 · el veredicto no es una fila (o no es el del informe)");

  // ── 5 · PRECIO PARA OFERTAR ──
  if (conFilaOfertar(cmp2) || !conFilaOfertar(cmpO)) F("5 · «Precio para ofertar» no aparece solo con orden");
  if (celdaOfertar(cmpO[0]).v !== "UF 2.650" || celdaOfertar(cmpO[1]).v !== COMPARAR_MIS_COPY.enElInforme || COMPARAR_MIS_COPY.enElInforme !== "En el informe") F("5 · la celda no dice el precio de la orden y «En el informe»");
  const rango = filasAComparar(filasMisDeptos([inf(1), inf(2)], [orden(1, { tipo: "rango", piso: 2600, alto: 2700 })]), [infId(1), infId(2)]);
  if (celdaOfertar(rango[0]).v !== "UF 2.600 a 2.700") F("5 · con el rango de Franco la celda no lo dice");
  if (!/\{ofertar && <div><dt>\{M\.ofertar\}<\/dt><dd[^>]*>\{oft\.v\}<\/dd><\/div>\}/.test(vista)) F("5 · la vista no condiciona la fila a conFilaOfertar");
  for (const p of ["src/lib/mis-deptos/comparar-mis.ts", "src/lib/mis-deptos/mis-deptos.ts", "src/lib/mis-deptos/mis-deptos-servidor.ts", "src/app/mis-deptos/comparar.tsx"])
    if (/precioSugerido/.test(sinComentarios(leer(p)))) F(`5 · ${p} usa precioSugeridoUF`);

  // ── 6 · EL QUE YA SALIÓ DEL MAPA ──
  const fuera = filasAComparar(filasMisDeptos([inf(1, {}, { publicado: false }), inf(2)], []), [infId(1), infId(2)]);
  if (fuera.length !== 2 || fuera[0].publicado !== false) F("6 · el que salió del mapa no se compara desde su informe");
  if (!/\{f\.publicado\s*\? <ImagenDepto[^]*?: <span className="ex-cmp-img md-cmp-fuera"[^>]*>\{C\.yaNoEsta\}<\/span>\}/.test(vista)) F("6 · el que salió del mapa no dice «Ya no está publicado» en lugar de la foto");

  // ── 7 · RENTA CORTA SOLO CON RENTA CORTA ──
  const mezcla = filasMisDeptos([inf(1, {}, { modalidad: "corta" }), inf(2), inf(3, {}, { modalidad: "corta" })], []);
  const cmpC = filasAComparar(mezcla, [infId(1), infId(2), infId(3)]);
  if (cmpC.length !== 2 || cmpC.some((f) => f.modalidad !== "corta")) F("7 · entra uno de renta larga a una comparación de renta corta");
  if (!/const str = filas\[0\]\?\.modalidad === "corta";/.test(vista) || !/<dt>\{str \? K\.ingreso : K\.arriendo\}<\/dt>/.test(vista) || K.ingreso !== "Ingreso estimado") F("7 · en renta corta la fila no dice «Ingreso estimado»");

  // ── 8 · /comparar QUEDA COMO ESTÁ, CON UN SOLO ENLACE (⚠ ACTA 17-dic-2026) ──
  const UNICO = "src/lib/mis-deptos/comparar-mis.ts";
  const enlaces = enlacesAComparar();
  if (enlaces.some((f) => f !== UNICO)) F(`8 · enlaces a /comparar fuera de ${UNICO}: ${enlaces.filter((f) => f !== UNICO).join(", ")}`);
  const libUnico = sinComentarios(leer(UNICO));
  const literales = libUnico.match(/["'`]\/comparar(?:[?"'`/]|$)/gm) ?? [];
  if (literales.length !== 1 || !/export const COMPARAR_TODOS_HREF = "\/comparar";/.test(libUnico) || COMPARAR_TODOS_HREF !== "/comparar") F(`8 · en ${UNICO} hay ${literales.length} literales a /comparar: el único es COMPARAR_TODOS_HREF`);
  const fnInicio = libUnico.slice(libUnico.indexOf("export function enlaceCompararInicio("), libUnico.indexOf("export const conFilaOfertar"));
  if ((libUnico.match(/\bCOMPARAR_TODOS_HREF\b/g) ?? []).length !== 2 || !/\? p\.enlaceMis : COMPARAR_TODOS_HREF;/.test(fnInicio)) F("8 · COMPARAR_TODOS_HREF se usa fuera de enlaceCompararInicio");
  const otrosUsos = usosDeLaConstante("src", UNICO);
  if (otrosUsos.length) F(`8 · COMPARAR_TODOS_HREF se importa en ${otrosUsos.join(", ")}`);

  // ── 10 · A MILES, COMO EN EL MAPA ──
  const colM = columnasMisDeptos(filasAComparar(filasMisDeptos([inf(1, { alMes: 25_000, arriendo: 697_400, rindePct: 6.6 }), inf(2, { alMes: 5_113, arriendo: 560_600, rindePct: 7.1 })], []), [infId(1), infId(2)]));
  if (colM[1]?.flujo !== 5_000 || colM[0]?.arriendo !== 697_000 || colM[1]?.arriendo !== 561_000) F("10 · el flujo o el arriendo de las columnas no van a miles");
  if (!quienGana(colM).includes("($20.000 de diferencia)")) F("10 · la frase no dice la diferencia a miles");
  if (columnasMisDeptos(filasAComparar(filasMisDeptos([inf(1, { alMes: -400 }), inf(2)], []), [infId(1), infId(2)]))[0]?.flujo !== 0) F("10 · un flujo de menos de $500 no queda en $0");

  // ── 11 · PRECIO DEL INFORME ──
  if (etiquetaPrecio({ publicado: false }) !== "Precio del informe" || etiquetaPrecio({ publicado: true }) !== K.publicado) F("11 · la etiqueta del precio no distingue al que salió del mapa");
  if (!/<dt>\{etiquetaPrecio\(f\)\}<\/dt>/.test(vista) || /<dt>\{K\.publicado\}<\/dt>/.test(vista)) F("11 · la vista no usa etiquetaPrecio en la fila del precio");

  // ── 12 · EL ENLACE DEL INICIO (⚠ ACTA 17-dic-2026: nadie lo pierde) ──
  const casa = sinComentarios(leer("src/app/dashboard/page.tsx"));
  const serv = sinComentarios(leer("src/lib/mis-deptos/mis-deptos-servidor.ts"));
  if (!/enlaceCompararDelInicio\(admin, user, stats\.total\)/.test(casa) || !/\{enlaceComparar && \(/.test(casa) || !/<EnlaceCarga href=\{enlaceComparar\}/.test(casa)) F("12 · el inicio no pide el enlace a enlaceCompararDelInicio con el total (o lo dibuja sin enlace)");
  if (!/if \(!user\.id \|\| !\(await accesoMisDeptos\(admin, user\)\)\) return null;/.test(serv) || !/return enlaceCompararCasa\(await leerMisDeptos\(admin, user\.id\)\);/.test(serv)) F("12 · la comparación de Mis deptos no pasa por su puerta");
  const delInicio = serv.slice(serv.indexOf("export async function enlaceCompararDelInicio("), serv.indexOf("export async function enlaceCompararDeCasa("));
  if (!/const enlaceMis = await enlaceCompararDeCasa\(admin, user\);/.test(delInicio) || !/analisisFueraDeMis\(admin, user\.id\)\.catch\(\(\) => 1\)/.test(delInicio) || !/return enlaceCompararInicio\(\{ total, enlaceMis, fueraDeMis \}\);/.test(delInicio)) F("12 · enlaceCompararDelInicio no decide con la puerta, los de fuera y enlaceCompararInicio");
  const fueraFn = serv.slice(serv.indexOf("async function analisisFueraDeMis("), serv.indexOf("export async function enlaceCompararDelInicio("));
  if (!/return 1;/.test(fueraFn) || !/todos\.count - enMis\.count/.test(fueraFn) || !/\.not\("input_data->origenAviso->>avisoId", "is", null\)/.test(fueraFn) || (fueraFn.match(/\.not\("results", "is", null\)/g) ?? []).length !== 2) F("12 · los análisis fuera de Mis deptos no se cuentan como /comparar menos Mis deptos (o sin poder contar no da 1)");
  const MIS = "/mis-deptos?comparar=a,b";
  if (enlaceCompararInicio({ total: 1, enlaceMis: MIS, fueraDeMis: 0 }) !== null) F("12 · con un análisis hay enlace");
  if (enlaceCompararInicio({ total: 2, enlaceMis: null, fueraDeMis: 2 }) !== "/comparar") F("12 · sin la puerta (o sin dos comparables), con dos análisis, no va a /comparar como en master");
  if (enlaceCompararInicio({ total: 3, enlaceMis: MIS, fueraDeMis: 0 }) !== MIS) F("12 · con la puerta, dos comparables y nada fuera, no va a Mis deptos");
  if (enlaceCompararInicio({ total: 4, enlaceMis: MIS, fueraDeMis: 1 }) !== "/comparar") F("12 · con análisis hechos a mano además, no va a /comparar (pierde la comparación de esos)");
  const mixta = filasMisDeptos([inf(1), inf(2, {}, { modalidad: "corta" }), inf(3), inf(4)], []);
  const e = enlaceCompararCasa(mixta);
  if (!e || !e.startsWith("/mis-deptos?comparar=") || filasAComparar(mixta, idsCompararMis(e.split("=")[1])).length !== 2 || e.includes(infId(2))) F("12 · el enlace del inicio no abre dos deptos comparables de una modalidad");
  if (enlaceCompararCasa(filasMisDeptos([inf(1), inf(2, {}, { modalidad: "corta" })], [])) !== null) F("12 · sin dos comparables hay enlace");
  // El área de toque (15-dic-2026, revisión de Claude en Chrome: el enlace medía 17 px de alto): un ::before transparente que sale 14 px
  // arriba y abajo da 17 + 28 = 45 px sin mover el texto. El enlace es `relative` (si no, el ::before se ancla en otra caja).
  const entrada = casa.match(/<EnlaceCarga href=\{enlaceComparar\} className="([^"]*)"[^>]*data-lqs="comparar-entrada">/)?.[1] ?? "";
  const clases = new Set(entrada.split(/\s+/));
  if (!entrada || !clases.has("relative") || !clases.has("text-[14px]") || !clases.has("before:absolute") || !clases.has("before:inset-x-0") || !clases.has("before:-inset-y-[14px]") || !clases.has("before:content-['']")) F("12 · el enlace «Comparar» del inicio no tiene su área de toque de 44 px");

  // ── 13 · EN COMPUTADOR (láminas 25 y 25a, 19-dic-2026): desde 1024 px; bajo eso, todo como antes ──
  // Estático (la vista importa CSS y no se dibuja en Node): las reglas que sostienen la disposición, medidas en el navegador a 1366 × 650,
  // 1280 × 610, 1210 × 615, 1920 × 1080 y 1024 × 700 (el reporte de la rama), y el cableado de cada pieza.
  const vistaMd = sinComentarios(leer("src/app/mis-deptos/vista.tsx"));
  const cssMd = leer("src/app/mis-deptos/mis-deptos.css").replace(/\/\*[^]*?\*\//g, "");
  const iPc = cssMd.indexOf("@media (min-width: 1024px) {");
  const pc = iPc >= 0 ? cssMd.slice(iPc) : "";
  const fueraPc = iPc >= 0 ? cssMd.slice(0, iPc) : cssMd;
  // La regla cuyo selector es exactamente `sel` (al comienzo de su línea; no la de un selector compuesto que lo termine).
  const regla = (css: string, sel: string) => { const i = css.search(new RegExp(`(^|\n)[ \t]*${sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \{`)); return i < 0 ? "" : css.slice(i, css.indexOf("}", i)); };
  if (!/export const MEDIA_MIS_DEPTOS_PC = "\(min-width: 1024px\)"/.test(vistaMd) || !pc) F("13 · el corte del computador no es 1024 px en la vista y en el CSS");
  const FRANJA = "padding: 24px max(24px, calc(108px - (100vw - 1080px) / 2))";
  if (!/max-width: 1080px/.test(regla(pc, ".md-cuerpo")) || !regla(pc, ".md-cuerpo").includes(FRANJA)) F("13 · Mis deptos no mide cerca de 1080 con la franja libre del círculo");
  if (!/display: grid; grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/.test(regla(pc, ".md-lista"))) F("13 · las tarjetas no van en dos columnas");
  if (!/grid-template-columns: minmax\(0, 1fr\) auto/.test(regla(pc, ".md-cuerpo")) || !/justify-self: end/.test(regla(pc, ".md-pestanas")) || !/grid-column: 1 \/ -1/.test(regla(pc, ".md-cuerpo > .md-sub, .md-cuerpo > .md-lista"))) F("13 · el título no va a la izquierda con las pestañas a la derecha");
  if (!/\{pestanas\.length > 0 \? \(\s*<div className="md-pestanas"/.test(vistaMd)) F("13 · las pestañas ya no salen solo con informes de las dos modalidades");
  const pie = regla(pc, ".md-pie");
  if (!/justify-content: center/.test(pie) || !/transform: none/.test(pie) || !/flex: 0 0 360px/.test(regla(pc, ".md-principal")) || !/display: none/.test(regla(pc, ".md-sin-boton"))) F("13 · «Comparar estos 2» no va fijo abajo, al centro");
  if (!/position: fixed; right: 24px; bottom: calc\(24px \+ var\(--alto-aviso-cookies, 0px\)\)/.test(regla(pc, ".md-franco"))) F("13 · el círculo no va en la esquina de la ventana, a 24 px");
  if (!/<BotonCirculo clase="md-franco" href=\{URL_ABRIR_CHAT\}/.test(vistaMd)) F("13 · el círculo de Mis deptos no es el mismo componente (BotonCirculo)");
  // La comparación: tres columnas (la tercera libre para sumar otro) y la conclusión al costado.
  const cmp = regla(pc, ".md .md-cmp.ex-cmp");
  if (!/grid-template-columns: minmax\(0, 1fr\) 300px/.test(cmp) || !cmp.includes(FRANJA)) F("13 · la comparación no lleva la columna del costado (o la franja libre)");
  if (!/grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/.test(regla(pc, ".md .md-cmp > .ex-cmp-cols")) || !/grid-column: 3; grid-row: 1/.test(regla(pc, ".md-cmp-agregar"))) F("13 · la comparación no tiene tres columnas con el espacio libre en la tercera");
  if (!/grid-column: 2; grid-row: 2/.test(regla(pc, ".md .md-cmp > .md-cmp-lado"))) F("13 · la conclusión no va en la columna del costado");
  if (!/height: 150px/.test(regla(pc, ".md .md-cmp .ex-cmp-img"))) F("13 · la foto de la comparación no es grande");
  // En el celular, todo como antes: el envoltorio no cuenta y lo nuevo no se ve.
  if (!/\.md-cmp-lado, \.md-cmp-conclusion \{ display: contents; \}/.test(fueraPc) || !/\.md-cmp-k, \.md-cmp-azul, \.md-cmp-agregar \{ display: none; \}/.test(fueraPc) || !/\.md-burbuja-caja \{ display: none; \}/.test(fueraPc)) F("13 · bajo 1024 px la comparación cambia (la columna del costado o «Agregar otro depto» se ven)");
  if (!/<div className="md-cmp-conclusion">\s*<span className="md-cmp-k"[^>]*>.*?\{M\.conclusion\}<\/span>\s*<p className="ex-cmp-frase"/.test(vista) || !/<p className="md-cmp-azul"[^>]*>\{M\.azul\}<\/p>/.test(vista)) F("13 · la frase no va bajo «La conclusión de Franco» con «En azul, el que gana en cada fila.» debajo");
  if (COMPARAR_MIS_COPY.conclusion !== "La conclusión de Franco" || COMPARAR_MIS_COPY.azul !== "En azul, el que gana en cada fila." || COMPARAR_MIS_COPY.agregar !== "Agregar otro depto" || COMPARAR_MIS_COPY.fraseCirculo !== "¿Y si bajo el precio de uno? Te lo calculo.") F("13 · los textos no son los de la lámina 25a");
  // «Agregar otro depto»: solo con menos de tres; vuelve a la lista con estos marcados (la página los marca y abre su pestaña).
  if (!/\{cols\.length < MARCADOS_MAX && \(\s*<a className="md-cmp-agregar" href=\{`\$\{URL_MIS_DEPTOS\}\?\$\{PARAM_MARCAR\}=\$\{filas\.map\(\(f\) => f\.informeId\)/.test(vista)) F("13 · «Agregar otro depto» no vuelve a la lista con los de la comparación");
  const paginaMd = sinComentarios(leer("src/app/mis-deptos/page.tsx"));
  if (!/<VistaMisDeptos filas=\{filas\} marcar=\{filasAComparar\(filas, idsCompararMis\(searchParams\[PARAM_MARCAR\]\)\)\.map\(\(f\) => f\.avisoId\)\} \/>/.test(paginaMd)) F("13 · la lista no recibe los marcados de «Agregar otro depto» (con los filtros de la comparación)");
  if (!/useState<string\[\]>\(marcar \?\? \[\]\)/.test(vistaMd) || !/const deMarcar = marcar\?\.length \? filas\.find\(\(f\) => f\.avisoId === marcar\[0\]\)\?\.modalidad/.test(vistaMd)) F("13 · la lista no parte con los marcados en su pestaña");
  const dosMarcados = filasMisDeptos([inf(1), inf(2), inf(3)], []);
  if (botonMisDeptos(dosMarcados, [id(1), id(2)])?.texto !== "Comparar estos 2") F("13 · con los dos de vuelta marcados, el botón no es «Comparar estos 2»");
  // La frase del círculo: solo en la comparación, con el reloj de siempre y sin tapar nada.
  if (!/\{comparar && comparar\.length > 0 && <FraseComparar raiz=\{raiz\} \/>\}/.test(vistaMd) || !/useBurbujaCirculo\(COMPARAR_MIS_COPY\.fraseCirculo, pc,/.test(vistaMd) || !/if \(fraseTapaAlgo\(caja\.current, raiz\.current\)\) \{ setBurbuja\(null\); return; \}/.test(vistaMd)) F("13 · la frase del círculo no sale solo en la comparación, con su reloj y sin tapar nada");

  // ── 9 · LO QUE SE LEE ──
  const textos = JSON.stringify(COMPARAR_MIS_COPY) + vista;
  if (/\bpide\b|puntaje|Puntaje/.test(textos)) F("9 · la comparación dice «pide» o «puntaje»");
}

export async function runMisDeptosCompararTier(): Promise<{ hard: number }> {
  console.log("\n─── TIER MIS-DEPTOS-COMPARAR (la comparación dentro de Mis deptos: el bloque del mapa, cifras del informe, precio para ofertar · 0 tokens) ───");
  const fallas: string[] = [];
  runMisDeptosComparar((m) => fallas.push(m));
  for (const f of fallas) console.log(`  ✗ ${f}`);
  console.log(fallas.length ? `  ${fallas.length} falla(s) dura(s)` : "  ✓ MIS-DEPTOS-COMPARAR en orden");
  return { hard: fallas.length };
}

if (process.argv[1]?.endsWith("mis-deptos-comparar-catch-test.ts")) {
  void runMisDeptosCompararTier().then((r) => process.exit(r.hard ? 1 : 0));
}
