// ─────────────────────────────────────────────────────────────────────────────
// TIER MI-PERFIL · MI PERFIL DE INVERSIÓN (paso 4 del recorrido, láminas 16, 16a y 16b, 15-dic-2026). Corre dentro del QUICK. Puro: no
// escribe en la base, no lee el mapa (ni gasta su cupo) ni llama al modelo. Dibuja la vista en el servidor (renderToStaticMarkup) con
// perfiles de muestra. Cada bloque se verificó en rojo mutando la línea que vigila (el reporte de la rama dice cuál).
//  1 · La misma cifra en la página, el mapa y Franco (decisión 4): `calcularTope(perfilTopeSembrado(f))` es lo que la conversación
//      calcula al abrirse con esa fila (`sembrarDesdeFila` + `perfilTope`), también con lo que la fila guarda y la siembra no lleva
//      (financiamiento, monto preaprobado, plazo elegido). Con una preaprobación aprobada y vigente, `topeConAprobada` con el MISMO
//      perfil que el guardado de la conversación (`perfilParaAprobada`). «Ver los deptos que me alcanzan» lleva ese tope al mapa.
//  2 · Entra una cuenta con su fila a medias (decisión 1): sin exigir tipo de perfil ni tope guardado; sin fila, al mapa.
//  3 · El aporte, de $0 a $300.000 con el campo de monto del chat (decisión 2); el tipo de renta por el guardado de la conversación
//      (decisión 3). Una cosa por pedido.
//  4 · Lo que se dibuja: un solo botón negro por pantalla en cada estado; el chip del aporte vacío con «Agregar» y guardado con
//      «Pondrías $X»; el círculo de Franco; sin la lupa, sin «Avísame», sin la nota de plazo corto ni «Afinar» (decisiones 7 y 8); sin
//      «pide» ni «cap rate». Correcciones de Fabrizio del 15-dic-2026: todo monto en pesos que calcula Franco va a miles («$483.000»);
//      la tipología con baños («2D2B»); el chip del tipo de perfil con su frase, solo si ya respondió su objetivo o es Primer paso.
//  7 · Franco da el tope de inmediato (corrección 4): con la fila sembrada no hubo un dato en la conversación que calculara el tope;
//      al pedirlo, se calcula con la misma regla en vez de preguntar antes «¿compras solo o complementas?». El banco (MP-01) lo prueba
//      con la conversación de verdad, y la siembra no cambia (no inventa «compra»).
//  5 · Toda clase que usa la vista tiene su regla en el CSS (decisión 5): la página no depende de clases de otra pantalla salvo las del
//      campo de monto del chat, que viven en asesoria.css.
//  8 · AFINAR MI PERFIL (paso 5, lámina 16b, 15-dic-2026): tres tarjetas (deudas, complementar renta, edad); la línea chica no promete
//      antes de responder y dice el efecto real después; las preguntas, opciones, ejemplos y rangos son los de la conversación; un solo
//      botón negro por hoja; el enlace de la CMF en la de deudas; lo afinado en la página lo sabe Franco (resembrarAfinado, con su sello)
//      y lo que se le dice a Franco aparece en la página; «Compro solo» borra la segunda renta; nunca «codeudor» ni «pide».
// ⚠ ACTA 18-dic-2026 (paso 6, láminas 22 a 22e, FASE 0 aprobada por Fabrizio con los cambios 1 a 15): la página se arma en puro
//    (mi-perfil-armar.ts › armarMiPerfil, la MISMA que usan el servidor, /dev/mi-perfil y el banco) y el tier la dibuja por estado con
//    filas de muestra. Salen el chip del tipo de perfil, las cifras de la tarjeta (el aporte pasa a la fila «Si el arriendo no cubre,
//    pones»), «Lo que mejora tu resultado» (H), «Lo que hoy no te conviene» (I), «Cambiar mis datos» (el tipo de renta va en la hoja de
//    «Recibes al mes») y los estados sin_tope/sin_pie/sin_credito (los cubren «a medias» y «Hoy todavía no te alcanza»). §3, §4, §5, §6,
//    §8 y §9 se reescribieron para eso; lo que fijaban de la página vieja se retiró con ella.
//  6 · Las cuentas: el pie y los gastos, el dividendo contra lo que recibe (con un tope que limita la renta, el dividendo ES el tope de
//      la regla), «Si la tasa sube un punto», los 3 calculados con su tope y su aporte, «Lo que mejora» con montos libres y lo que no
//      conviene solo cuando es verdad con los deptos.
// ─────────────────────────────────────────────────────────────────────────────
import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { VistaMiPerfil } from "../../../src/app/explorar/perfil/vista-mi-perfil";
import type { MiPerfil } from "../../../src/lib/asesoria/mi-perfil-servidor";
import {
  APORTE_MAX_CLP, cuentasDelTope, dentroDelTope, pedidoMiPerfil, pendientesSinAporte, tipoPerfilVisible, topeDeConversacion, tresQueCalzan, urlLosQueAlcanzan,
} from "../../../src/lib/asesoria/mi-perfil-cuentas";
import { armarMiPerfil } from "../../../src/lib/asesoria/mi-perfil-armar";
import { CHIP_CLASE_COPY } from "../../../src/lib/explorar/mapa-todos";
import { pasaFiltros, portalDeUrl, type PinMapa } from "../../../src/lib/explorar/portal";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import type { HojaId } from "../../../src/app/explorar/perfil/vista-mi-perfil";
import { topeConAprobada, type AprobadaVigente } from "../../../src/lib/invierte-v2/puente-perfil";
import { OPCIONES_RENTA, PERFIL_PAGINA as P, RANGOS_AFINAR, tipologiaDepto } from "../../../src/lib/asesoria/mi-perfil-pagina";
import { afinarDe, efectoDe } from "../../../src/lib/asesoria/mi-perfil-cuentas";
import { RANGOS_MONTO, ERRORES_MONTO } from "../../../src/lib/asesoria/recorrido";
import { GUION_TEXTO } from "../../../src/lib/franco-conversa/base/plantillas";
import { filaDeConversacion, perfilDeConversacion, resembrarAfinado } from "../../../src/lib/franco-conversa/base/perfil-guardado";
import { URL_ABRIR_CHAT } from "../../../src/lib/asesoria/mi-perfil";
import { fraseRetomarMapa } from "../../../src/lib/franco-conversa/memoria/recuerdo";
import { cartelVista, lineaNoAlcanza, CARTEL_COPY } from "../../../src/lib/franco-conversa/base/comandos";
import { elegirTres } from "../../../src/lib/asesoria/tres";
import type { Candidato } from "../../../src/lib/asesoria/aporte";
import { perfilParaAprobada, perfilTopeDeFila, perfilTopeSembrado, sembrarDesdeFila } from "../../../src/lib/franco-conversa/base/perfil-guardado";
import { perfilTope } from "../../../src/lib/franco-conversa/base/decidir";
import { BotonCirculo, BurbujaCirculo } from "../../../src/components/chrome/CirculoFranco";
import { MarcaF } from "../../../src/components/chrome/MarcaF";
import { BAJAR_RECOGE_PX, MEDIA_FRASE_SOBRE_COLUMNA, NO_TAPAR_CELULAR, NO_TAPAR_COMPUTADOR, recogeAlBajar, CLAVE_TEMA, FRASE_BLOQUE, MAS_PIE_UF, PARAM_TEMA, TEMA_VIGENTE_MS, URL_TEMA, mensajeDeTema, tituloDeptoPerfil, tomarTema, type TemaMiPerfil } from "../../../src/lib/asesoria/mi-perfil-temas";
import { CIRCULO_MS } from "../../../src/lib/asesoria/circulo";
import { EDAD_SIN_AUTOLLENADO, MONTO_SIN_AUTOLLENADO, PALABRAS_AUTOLLENADO, SIN_AUTOLLENADO } from "../../../src/lib/asesoria/autollenado";
import { estadoInicial } from "../../../src/lib/franco-conversa/base/estado";
import { calcularTope } from "../../../src/lib/franco-conversa/base/tope";
import { cuota, CAMINOS, CAMINO_DE_HOY } from "../../../src/lib/tope/regla";
import { runMiPerfilEstado } from "./mi-perfil-estado-catch-test";
import { runLoQueHaria } from "./lo-que-haria-catch-test";
import { AVISO_COPY, COMUNAS_AVISO, DORMS_TODOS, actualizacionAvisoAlcance, botonAviso, comunasParaAvisar, estadoAvisoAlcance, filaAvisoAlcance, fueraDelSemanal, semanalConEstePerfil } from "../../../src/lib/asesoria/avisar-alcance";
import { DIAS_VENCE_YA, INMEDIATO, desdeDelAviso, estadoYa, motivoDelAviso } from "../../../src/lib/guia/inmediato";
import { correoInmediato, correoPreguntaYa } from "../../../src/lib/email/correo-inmediato";


// La vista se compila con JSX clásico fuera de Next (como en CHIP-VEREDICTO): React tiene que estar a mano.
(globalThis as { React?: unknown }).React = React;

const leer = (p: string) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");
const sinComentarios = (s: string) => s.replace(/\/\*[^]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
const sinComentariosCss = (s: string) => s.replace(/\/\*[^]*?\*\//g, "");

const M = { tasaPct: 4.5, uf: 39_600 };

// Filas de inv_perfiles: la de la conversación nueva a medias, una completa, y las que guardan lo que la siembra no lleva.
const FILAS: Array<Record<string, unknown>> = [
  { renta_liquida_clp: 3_000_000, tipo_renta: "contrato", pie_uf: 963, rango_edad: "50_54", aporte_mensual_clp: null, tope_supuestos: { pendientes: ["objetivo", "aporte"] } },
  { renta_liquida_clp: 3_000_000, tipo_renta: "contrato", pie_uf: 720, otras_cuotas_clp: 0, tope_supuestos: { chips: { montos: { edad: 37 } } } },
  { renta_liquida_clp: 2_200_000, tipo_renta: "boletas", pie_uf: 900, tope_supuestos: { financiamiento: 90, plazoElegido: 20 } },
  // El pie limita (mucha renta, poco pie): ahí el financiamiento guardado cambia el tope, y la siembra no lo lleva.
  { renta_liquida_clp: 6_000_000, tipo_renta: "contrato", pie_uf: 300, tope_supuestos: { financiamiento: 90 } },
  { renta_liquida_clp: 1_400_000, tipo_renta: "contrato", pie_uf: 600, otras_cuotas_clp: 120_000, tope_supuestos: { renta2CLP: 900_000, tipoRenta2: "boletas" } },
  { renta_liquida_clp: 2_500_000, pie_uf: 800, monto_preaprobado_uf: 5000 },
  { renta_liquida_clp: 2_500_000, pie_uf: 0 },
  { pie_uf: 700 },
];

const cand = (n: number, o: Partial<Candidato>): Candidato => ({
  id: `c${n}`, comuna: "Ñuñoa", lat: -33.45, lng: -70.6, dormitorios: 2, precioUF: 3000, m2: 50, n: 20, score: 70, arriendo: 520_000,
  flujo: { 30: -90_000, 25: -120_000, 20: -170_000, 15: -260_000 }, comprar: { 30: true, 25: true, 20: true, 15: false }, ...o,
});

// Las muestras del paso 6 (como /dev/mi-perfil): un universo chico con coordenadas distintas (los 3 no se descartan por mismo edificio) y
// una fila completa, con los seis datos dichos. Cada página pasa por armarMiPerfil, la misma función del servidor.
const U_PAG: Candidato[] = [
  cand(1, { id: "t1", comuna: "Ñuñoa", precioUF: 2900, lat: -33.41, lng: -70.61, arriendo: 479_000, flujo: { 30: -95_000, 25: -135_000, 20: -185_000, 15: -255_000 } }),
  cand(2, { id: "t2", comuna: "San Miguel", precioUF: 2650, lat: -33.42, lng: -70.62, arriendo: 437_000, flujo: { 30: -72_000, 25: -112_000, 20: -162_000, 15: -232_000 } }),
  cand(3, { id: "t3", comuna: "Estación Central", dormitorios: 1, m2: 36, precioUF: 2100, lat: -33.43, lng: -70.63, arriendo: 347_000, flujo: { 30: 38_000, 25: 0, 20: -50_000, 15: -120_000 } }),
  ...Array.from({ length: 9 }, (_, i) => cand(10 + i, { comuna: ["Ñuñoa", "San Miguel", "Santiago"][i % 3], precioUF: 3200 + i * 180, lat: -33.5 - i * 0.01, lng: -70.7 - i * 0.01, arriendo: Math.round(((3200 + i * 180) * M.uf * 0.05) / 12 / 1000) * 1000, flujo: { 30: -140_000 - i * 20_000, 25: null, 20: null, 15: null } })),
];
const DICHO = { dicho: { experiencia: true, donde: true, renta: true, pie: true, preaprobado: true }, chips: { montos: { edad: 37 } } };
const FILA_P: Record<string, unknown> = {
  experiencia: "primera", donde: "comuna", comunas: ["Ñuñoa", "San Miguel", "Estación Central"], renta_liquida_clp: 3_000_000, tipo_renta: "contrato",
  pie_uf: 720, aporte_mensual_clp: 110_000, preaprobado: "no", objetivo: "arriendo", tope_supuestos: DICHO,
};
const APROB: AprobadaVigente = { montoUF: 3400, banco: "Banco de muestra", vigenteHasta: "2027-03-01" };
const pag = (o: Record<string, unknown> = {}, aprob: AprobadaVigente | null = null): MiPerfil => armarMiPerfil({ ...FILA_P, ...o }, { m: M, aprob, enRevision: false, universo: U_PAG });
// Las hojas usan useRouter (para volver a pedir la página al guardar): fuera de Next se les da un router de mentira.
const ROUTER = { back() {}, forward() {}, refresh() {}, push() {}, replace() {}, prefetch() {} } as unknown as React.ContextType<typeof AppRouterContext>;
// Y el aviso de React por el useLayoutEffect del campo (no corre en el servidor) se calla: es ruido del dibujo, no de la página.
const callado = <T,>(fn: () => T): T => { const ce = console.error; console.error = (...a: unknown[]) => { if (!String(a[0]).includes("useLayoutEffect does nothing")) ce(...a); }; try { return fn(); } finally { console.error = ce; } };
const dibujar = (m: MiPerfil, inicial?: { abierta?: string; hoja?: HojaId; calculando?: boolean; frase?: TemaMiPerfil }) => callado(() => renderToStaticMarkup(createElement(AppRouterContext.Provider, { value: ROUTER }, createElement(VistaMiPerfil, { m, inicial }))));
const textoDe = (h: string) => h.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/[ \t\r\n]+/g, " "); // sin \s: el espacio duro (U+00A0) es parte de lo que se mide (§12.4)

/** BLOQUE 8 · AFINAR (paso 5). Las filas de muestra son las de /dev/mi-perfil: renta $3.000.000 con contrato; con UF 720 de pie lo limita
 *  el pie (las deudas no lo mueven), con UF 2.000 lo limita la renta (las deudas lo bajan, la segunda renta lo sube, 54 años lo acortan). */
function runAprobacion(F: (m: string) => void): void {
  // Punto 3: el rótulo de los documentos.
  // ⚠ ACTA 18-dic-2026 (paso 6, decisión 9): el rótulo es el enlace del paso 4 del camino, que abre su hoja por tipo de renta.
  if (P.banco.t !== "Lo que vas a necesitar para el banco") F("9 · el rótulo de los documentos no es «Lo que vas a necesitar para el banco»");
  if (!/data-mi-perfil="ver-banco">Lo que vas a necesitar para el banco</.test(dibujar(pag()))) F("9 · el paso 4 no enlaza a «Lo que vas a necesitar para el banco»");
  const hb = dibujar(pag({ tipo_renta: "boletas" }), { hoja: "banco" });
  if (!hb.includes(`data-mi-perfil="banco-docs">${P.banco.texto("boletas")}<`) || P.banco.texto("boletas") === P.banco.texto("contrato")) F("9 · la hoja del banco no dice los documentos de su tipo de renta");
  // Punto 4: el saludo usa el tope de HOY, el de Mi perfil: la ruta lo recalcula con topeDeHoy, y topeDeHoy usa la MISMA cuenta.
  const rutaConv = sinComentarios(leer("src/app/api/asesoria/conversacion/route.ts"));
  if (!/const rmHoy = toca && user && rm\?\.tope \? \{ \.\.\.rm, tope: await topeDeHoy\(admin, user\.id\) \} : rm;/.test(rutaConv) || !/const retomar = toca \? fraseRetomarMapa\(rmHoy\) : null;/.test(rutaConv)) F("9 · el saludo del chat no usa el tope de hoy");
  const srv = sinComentarios(leer("src/lib/asesoria/mi-perfil-servidor.ts"));
  const iHoy = srv.indexOf("export async function topeDeHoy("), cuerpoHoy = iHoy < 0 ? "" : srv.slice(iHoy, srv.indexOf("\n}\n", iHoy));
  // ⚠ ACTA 18-dic-2026 (paso 6): la cuenta vive en mi-perfil-armar.ts › cuentaDelTope, y la usan el saludo (topeDeHoy) y armarMiPerfil.
  const armar = sinComentarios(leer("src/lib/asesoria/mi-perfil-armar.ts"));
  if (!/cuentaDelTope\(f as Record<string, unknown>, \{ tasaPct: cfg\.tasa, uf: cfg\.uf \}, aprobadaVigente\(pre\.doc, hoyChile\(\)\)\)\.topeUF/.test(cuerpoHoy) || !/const \{ pt, topeDe, topeUF \} = cuentaDelTope\(fila, m, aprob\);/.test(armar) || (armar.match(/topeConAprobada\(/g) ?? []).length !== 1 || /topeConAprobada\(/.test(srv)) F("9 · el saludo y Mi perfil no calculan el tope con la misma cuenta");
  // Y la frase sale con esa cifra (la función pura del saludo): con 3.750 dice 3.750, aunque el recuerdo guardara 3.760.
  if (!fraseRetomarMapa({ tope: 3750 })?.texto.includes("UF 3.750")) F("9 · la frase del saludo no lleva el tope que se le pasa");
  // Punto 5: con el tope en cero, el cartel del mapa y la tarjeta gris no dicen «UF 0».
  const c0 = cartelVista({ n: 0, etiqueta: "en todo el mapa", grises: ["a", "b"], convienen: 2, topeUF: 0 });
  if (!c0 || c0.texto !== CARTEL_COPY.sinCredito || /UF 0\b/.test(c0.texto) || CARTEL_COPY.sinCredito !== "Con tu perfil de hoy no te alcanza para un crédito. Se ven en gris.") F(`9 · con el tope en cero el cartel dice «${c0?.texto}»`);
  if (cartelVista({ n: 0, etiqueta: "en todo el mapa", grises: ["a"], convienen: 1, topeUF: 3000 })?.texto !== "Con tu perfil llegas hasta UF 3.000 y ninguno te alcanza. Se ven en gris.") F("9 · con tope el cartel perdió su cifra");
  const l0 = lineaNoAlcanza({ precioUF: 3000, pideUF: 600, pieUF: 900, topeUF: 0 });
  if (/UF 0\b/.test(l0) || !l0.includes(CARTEL_COPY.sinCreditoUno)) F(`9 · con el tope en cero la tarjeta gris dice «${l0}»`);
}

function runAfinar(F: (m: string) => void, vista: string, ruta: string, clases: Set<string>): void {
  const A = P.afinar;
  const topeDe = (p: Parameters<typeof topeDeConversacion>[0]) => topeDeConversacion(p, M);
  const FILA = { renta_liquida_clp: 3_000_000, tipo_renta: "contrato", pie_uf: 720, tope_supuestos: {} as Record<string, unknown> };
  const conEdad = (edad: number) => ({ chips: { montos: { edad } } });
  const af = (f: Record<string, unknown>) => afinarDe(f, perfilTopeSembrado(f), topeDe);
  // Lo que pide el pedido: una cosa a la vez, en los rangos de la conversación.
  const ok = (x: unknown) => pedidoMiPerfil(x) != null;
  if (!ok({ deudas: 0 }) || !ok({ deudas: 20_000_000 }) || ok({ deudas: 20_000_001 }) || ok({ deudas: -1 }) || ok({ deudas: 1.5 })) F("8 · las deudas no van de $0 a $20.000.000, enteras");
  if (!ok({ edad: 18 }) || !ok({ edad: 85 }) || ok({ edad: 17 }) || ok({ edad: 86 }) || ok({ edad: "40" })) F("8 · la edad no va de 18 a 85 años");
  if (!ok({ renta2: 1_000_000, tipoRenta2: "boletas" }) || ok({ renta2: 1_000_000 }) || ok({ renta2: 199_999, tipoRenta2: "contrato" }) || ok({ renta2: 1_000_000, tipoRenta2: "sueldo" })) F("8 · la segunda renta no pide su monto y cómo la recibe");
  if (!ok({ compraSolo: true }) || ok({ compraSolo: false }) || ok({ compraSolo: true, deudas: 0 }) || ok({ deudas: 0, edad: 40 })) F("8 · «Compro solo» no se valida (o pasan dos cosas en un pedido)");
  // Los rangos, los textos, las opciones y los ejemplos son los de la conversación (decisión 4).
  if (RANGOS_AFINAR.deudas.min !== RANGOS_MONTO.deudas.min || RANGOS_AFINAR.deudas.max !== RANGOS_MONTO.deudas.max || RANGOS_AFINAR.edad.min !== RANGOS_MONTO.edad.min || RANGOS_AFINAR.edad.max !== RANGOS_MONTO.edad.max || RANGOS_AFINAR.renta2.min !== RANGOS_MONTO.renta.min || RANGOS_AFINAR.renta2.max !== RANGOS_MONTO.renta.max) F("8 · los rangos de Afinar no son los de la conversación");
  if (A.deudas.pregunta !== GUION_TEXTO.deudas || A.edad.pregunta !== GUION_TEXTO.edad || A.renta2.monto !== GUION_TEXTO.renta2 || A.renta2.tipo !== GUION_TEXTO.tipoRenta2 || !GUION_TEXTO.compra.startsWith(A.renta2.pregunta)) F("8 · las preguntas de las hojas no son las de la conversación");
  if (A.deudas.rango !== ERRORES_MONTO.deudas || A.edad.rango !== ERRORES_MONTO.edad || A.renta2.rango !== ERRORES_MONTO.renta) F("8 · los avisos de rango no son los de la conversación");
  const dec = sinComentarios(leer("src/lib/franco-conversa/base/decidir.ts"));
  if (!dec.includes(`{ id: "g:compra:solo", texto: "${A.renta2.solo}" }, { id: "g:compra:dos", texto: "${A.renta2.dos}" }`)) F("8 · «Compro solo» y «Complemento renta» no son las opciones de la conversación");
  if (!dec.includes(`tipoRenta2: [${OPCIONES_RENTA.map((o) => `{ id: "g:tipoRenta2:${o.id}", texto: "${o.texto}" }`).join(", ")}]`)) F("8 · cómo recibe la otra persona sus ingresos no son las opciones de la conversación");
  const chat = sinComentarios(leer("src/app/explorar/asesoria/conversacion.tsx"));
  if (!chat.includes(`renta2: { prefijo: "$", ejemplo: "${A.renta2.ejemplo}", miles: true }`) || !chat.includes(`deudas: { prefijo: "$", ejemplo: "${A.deudas.ejemplo}", miles: true }`) || !chat.includes(`edad: { prefijo: null, ejemplo: "${A.edad.ejemplo}", miles: false }`)) F("8 · los ejemplos y la forma de los montos no son los del campo de monto del chat");
  // El efecto (decisión 3): «baja», «sube» o «no cambia», con la cifra.
  if (JSON.stringify(efectoDe(3000, 3100)) !== JSON.stringify({ k: "baja", topeUF: 3000, desdeUF: 3100 }) || efectoDe(3200, 3100)?.k !== "sube" || efectoDe(3100, 3100)?.k !== "igual" || efectoDe(null, 3100) !== null) F("8 · efectoDe no compara el tope con el dato y sin él");
  // ⚠ ACTA 15-dic-2026 (Fabrizio, al aprobar el paso 5, punto 1): el efecto dice de dónde viene («baja de UF X a UF Y»).
  if (A.efecto({ k: "baja", topeUF: 5280, desdeUF: 5520 }, null) !== "Tu tope baja de UF\u00A05.520 a UF\u00A05.280" || A.efecto({ k: "sube", topeUF: 6940, desdeUF: 5520 }, null) !== "Tu tope sube de UF\u00A05.520 a UF\u00A06.940" || A.efecto({ k: "igual", topeUF: 3000, desdeUF: 3000 }, P.razonIgual.pie) !== "Tu tope no cambia: lo que limita es tu pie, no tu renta" || A.efecto({ k: "igual", topeUF: 3000, desdeUF: 3000 }, null) !== null) F("8 · el efecto no dice «Tu tope baja/sube de UF X a UF Y» o «Tu tope no cambia»");
  // ⚠ ACTA 15-dic-2026 (punto 2): «no te alcanza para un crédito», no «el banco no te presta».
  if (A.efecto({ k: "cero", topeUF: 0, desdeUF: 3100 }, null) !== "Con esto, hoy no te alcanza para un crédito" || efectoDe(0, 3100)?.k !== "cero" || efectoDe(0, 0) !== null) F("8 · las deudas que dejan el tope en cero no lo dicen");
  // ⚠ ACTA 18-dic-2026 (paso 6, lámina 22e): el tope en cero por las deudas ya no tiene estado ni botón propios: es «Hoy todavía no te
  // alcanza» sin cifra (nunca «UF 0»), con la razón y «Terminar de pagar tus deudas» entre los caminos; no dice que faltan datos.
  const cero = pag({ pie_uf: 2000, otras_cuotas_clp: 1_200_000 });
  const hc = dibujar(cero), tc = textoDe(hc);
  if (cero.estado.k !== "no_alcanza" || cero.estado.topeUF !== null || !tc.includes("Con tus deudas de hoy, el banco no te presta.") || /UF 0\b/.test(tc) || tc.includes(P.medias.t(1).slice(0, 12))) F("8 · con el tope en cero por las deudas la página no lo dice (o dice «UF 0» o que faltan datos)");
  if (!/data-mi-perfil="camino-deudas"/.test(hc)) F("8 · con el tope en cero por las deudas no ofrece terminar de pagarlas");
  // Sin pie, la frase de siempre (sin cifra).
  if (!textoDe(dibujar(pag({ pie_uf: 0 }))).includes("Con tu pie de hoy todavía no alcanza para un usado.")) F("8 · sin pie la página no dice la frase sin cifra");
  // Antes de responder no promete: dice qué dato es y para qué sirve.
  for (const t of [A.deudas.antes, A.renta2.antes, A.edad.antes, A.edad.supuesta(49)]) if (/baja|sube|cambia|mejora|más deptos/i.test(t) || !/Sirve para/.test(t)) F(`8 · la línea de antes de responder promete o no dice para qué sirve («${t}»)`);
  // Los casos de /dev/mi-perfil, con las cuentas de la página.
  const casos: Array<[string, Record<string, unknown>, (a: ReturnType<typeof af>) => boolean]> = [
    ["sin afinar", FILA, (a) => !a.deudas.valor && !a.deudas.efecto && !a.renta2.valor && !a.renta2.efecto && a.edad.valor == null && a.edad.supuesta == null && !a.edad.efecto],
    ["deudas que no cambian el tope", { ...FILA, otras_cuotas_clp: 250_000, tope_supuestos: conEdad(37) }, (a) => a.deudas.valor === 250_000 && a.deudas.efecto?.k === "igual"],
    ["deudas que lo bajan", { ...FILA, pie_uf: 2000, otras_cuotas_clp: 500_000, tope_supuestos: conEdad(37) }, (a) => a.deudas.efecto?.k === "baja" && a.deudas.efecto.topeUF === topeDe(perfilTopeSembrado({ ...FILA, pie_uf: 2000, otras_cuotas_clp: 500_000, tope_supuestos: conEdad(37) })) && a.deudas.efecto.desdeUF === topeDe({ ...perfilTopeSembrado({ ...FILA, pie_uf: 2000, otras_cuotas_clp: 500_000, tope_supuestos: conEdad(37) }), deudasCLP: undefined })],
    ["segunda renta", { ...FILA, pie_uf: 2000, otras_cuotas_clp: 0, tope_supuestos: { ...conEdad(37), compra: "dos", renta2CLP: 1_000_000, tipoRenta2: "contrato" } }, (a) => a.renta2.efecto?.k === "sube" && typeof a.renta2.valor === "object" && a.renta2.valor?.rentaCLP === 1_000_000],
    ["edad que acorta el plazo", { ...FILA, pie_uf: 2000, otras_cuotas_clp: 0, tope_supuestos: conEdad(54) }, (a) => a.edad.valor === 54 && a.edad.efecto?.k === "baja"],
    ["solo el rango", { ...FILA, rango_edad: "40_49" }, (a) => a.edad.valor == null && a.edad.supuesta === 49 && !a.edad.efecto],
    ["deudas que dejan el tope en cero", { ...FILA, pie_uf: 2000, otras_cuotas_clp: 1_200_000, tope_supuestos: conEdad(37) }, (a) => a.deudas.efecto?.k === "cero"],
    ["compra solo", { ...FILA, tope_supuestos: { compra: "solo", renta2CLP: 900_000, tipoRenta2: "boletas" } }, (a) => a.renta2.valor === "solo" && a.renta2.efecto?.k === "igual"],
  ];
  for (const [nombre, f, esperado] of casos) if (!esperado(af(f))) F(`8 · ${nombre}: las tarjetas dicen ${JSON.stringify(af(f))}`);
  const edad54 = { ...FILA, pie_uf: 2000, otras_cuotas_clp: 0, tope_supuestos: conEdad(54) };
  const pt54 = perfilTopeSembrado(edad54);
  if (cuentasDelTope(pt54, topeDe(pt54) ?? 0, M).plazoAnios !== 20) F("8 · con 54 años el crédito no queda a 20 años");
  // ⚠ ACTA 18-dic-2026 (paso 6, punto E de la lámina 22 y decisión 7): «Para afinar (opcional)» son tres filas como las de «Tu perfil»; sin
  // dato dicen «Agregar»; abiertas, el efecto con la cifra o, si no cambia, con su razón (sin razón no se dice «no cambia»).
  const h0 = dibujar(pag()), t0 = textoDe(h0);
  if ((h0.match(/data-mi-perfil="dato-(deudas|renta2|edad)"/g) ?? []).length !== 3 || !t0.includes(P.paraAfinar.k) || !t0.includes(P.paraAfinar.sub)) F("8 · no se dibujan las tres filas, el rótulo y su frase");
  if (!h0.includes(`data-mi-perfil="dato-deudas-valor">${P.agregar}<`) || !h0.includes(`data-mi-perfil="dato-renta2-valor">${P.agregar}<`)) F("8 · sin dato la fila no dice «Agregar»");
  for (const c of h0.matchAll(/class="([^"]+)"/g)) for (const x of c[1].split(/\s+/)) if (x) clases.add(x);
  const baja = pag({ pie_uf: 2000, otras_cuotas_clp: 500_000 });
  const hs = dibujar(baja, { abierta: "deudas" });
  const bajaA = baja.afinar.deudas.efecto!.topeUF.toLocaleString("es-CL"), desdeA = baja.afinar.deudas.efecto!.desdeUF.toLocaleString("es-CL");
  if (!hs.includes(`data-mi-perfil="dato-deudas-valor">${A.deudas.v(500_000)}<`) || !hs.includes(`data-mi-perfil="dato-deudas-texto">Tu tope baja de UF\u00A0${desdeA} a UF\u00A0${bajaA}<`)) F("8 · con deudas afinadas la fila no dice el monto y el efecto");
  for (const c of hs.matchAll(/class="([^"]+)"/g)) for (const x of c[1].split(/\s+/)) if (x) clases.add(x);
  // Las tres razones de «no cambia» (decisión 7), cada una con su caso: el pie limita; 30 años de edad alcanzan el plazo más largo; las
  // cuotas caben en el margen.
  const igual: Array<[string, Record<string, unknown>, "deudas" | "edad", string]> = [
    ["el pie limita", { otras_cuotas_clp: 250_000 }, "deudas", P.razonIgual.pie],
    ["30 años", { tope_supuestos: { ...DICHO, chips: { montos: { edad: 30 } } } }, "edad", P.razonIgual.plazo],
    ["cuotas en el margen", { pie_uf: 2000, otras_cuotas_clp: 100_000 }, "deudas", P.razonIgual.margen],
  ];
  for (const [nombre, o, dato, razon] of igual) {
    const mi = pag(o);
    const h = dibujar(mi, { abierta: dato });
    if (mi.afinar[dato].efecto?.k !== "igual" || !h.includes(`data-mi-perfil="dato-${dato}-texto">Tu tope no cambia: ${razon}<`)) F(`8 · ${nombre}: «Tu tope no cambia» no dice su razón (${JSON.stringify(mi.afinar[dato].efecto)}, ${JSON.stringify(mi.razones)})`);
  }
  // Nunca «no cambia» sin razón: si la cuenta no la encuentra, la fila dice qué dato es, no «no cambia».
  if (/Tu tope no cambia</.test(dibujar(pag({ otras_cuotas_clp: 250_000 }), { abierta: "deudas" }))) F("8 · la fila dice «Tu tope no cambia» sin razón");
  if (!dibujar(pag({ rango_edad: "40_49", tope_supuestos: { dicho: DICHO.dicho } }), { abierta: "edad" }).includes(`data-mi-perfil="dato-edad-texto">${A.edad.supuesta(49)}<`)) F("8 · con solo el rango la fila no dice la edad supuesta");
  // Con una preaprobación aprobada, «Para afinar» se esconde (el banco ya miró las deudas y la edad).
  if (/data-mi-perfil="afinar"/.test(dibujar(pag({ pie_uf: 2000, preaprobado: "tengo" }, APROB)))) F("8 · con preaprobación sigue «Para afinar»");
  // Las hojas: la de un monto con «↑» negro y el campo del chat; la de deudas con la CMF; la de renta con un solo «Guardar» negro.
  const cuerpo = (fn: string) => { const i = vista.indexOf(`function ${fn}(`); return i < 0 ? "" : vista.slice(i, vista.indexOf("\nfunction ", i + 10)); };
  const hm = cuerpo("HojaMontoAfinar"), hr = cuerpo("HojaRenta2"), cm = cuerpo("CampoMonto"), ug = cuerpo("useGuardar");
  if (!/className="as-enviar" data-negro="1"/.test(cm) || !/className="as-campo-monto"/.test(cm) || !/inputMode="numeric"/.test(cm) || !/formatearMiles\(/.test(cm)) F("8 · el campo de las hojas no es el campo de monto del chat");
  if (!/enviar=\{\{ listo, texto: P\.afinar\.guardar \}\}/.test(hm) || /mp-principal/.test(hm)) F("8 · la hoja de un monto no guarda con «↑» (o suma otro botón negro)");
  if (!/\{que === "deudas" && <a className="mp-enlace-azul" href=\{URL_CMF_DEUDAS\} target="_blank" rel="noopener noreferrer"/.test(hm)) F("8 · la CMF no queda en la hoja de deudas");
  if ((hr.match(/className="mp-principal"/g) ?? []).length !== 1 || /enviar=\{/.test(hr)) F("8 · la hoja de complementar renta no tiene un solo botón negro");
  // Su «Guardar» va en el pie de la hoja, fuera de lo que hace scroll (revisión visual del 15-dic-2026, a 1280 × 610).
  if (!/pie=\{<button type="button" className="mp-principal"/.test(hr) || !/\{pie && <div className="mp-hoja-pie">\{pie\}<\/div>\}/.test(vista) || !/\.mp-hoja-pie\s*\{[^}]*flex:\s*none/.test(sinComentariosCss(leer("src/app/explorar/perfil/perfil.css")))) F("8 · «Guardar» de complementar renta no queda fuera del scroll de la hoja");
  if (!/compra === "solo" \? \{ compraSolo: true \} : \{ renta2: n!, tipoRenta2: tipo! \}/.test(hr)) F("8 · la hoja de complementar renta no manda «Compro solo» o la renta con su tipo");
  if (!/const enCurso = useRef\(false\);/.test(ug) || !/if \(enCurso\.current\) return;\s*enCurso\.current = true;/.test(ug) || !/empezar\(\(\) => router\.refresh\(\)\);/.test(ug)) F("8 · guardar desde una hoja no tiene candado o no vuelve a pedir la página");
  if (!/if \(!ok\) \{ enCurso\.current = false;/.test(ug)) F("8 · un guardado fallido deja la hoja trabada");
  // La ruta: cada dato por el guardado de la conversación, con la hora de lo afinado.
  for (const [dato, re] of [
    ["deudas", /\{ comunas: \[\], donde: null, deudasCLP: pedido\.deudas \}, \{ esPrueba: acceso\.prueba, afinado: \["deudas"\] \}/],
    ["renta2", /\{ comunas: \[\], donde: null, renta2CLP: pedido\.renta2, tipoRenta2: pedido\.tipoRenta2 \}, \{ esPrueba: acceso\.prueba, afinado: \["renta2"\] \}/],
    ["compraSolo", /\{ comunas: \[\], donde: null, compraSolo: true \}, \{ esPrueba: acceso\.prueba, afinado: \["renta2"\] \}/],
    ["edad", /\{ comunas: \[\], donde: null, edad: pedido\.edad \}, \{ esPrueba: acceso\.prueba, afinado: \["edad"\] \}/],
  ] as const) if (!re.test(ruta)) F(`8 · la ruta no guarda «${dato}» por el guardado de la conversación con su marca de afinado`);
  const conv = sinComentarios(leer("src/app/api/asesoria/conversar/route.ts"));
  if (!/if \(!estado\.perfilLeido\) sembrarDesdeFila\(estado, fila\);\s*else if \(resembrarAfinado\(estado, fila\)\) estado\.tope = calcularTope\(perfilTope\(estado\), ctx\);/.test(conv)) F("8 · Franco no vuelve a sembrar lo afinado en la página (o no recalcula su tope)");
  // Los dos sentidos, con las funciones de verdad. Página → Franco: la conversación sembró la fila; la página afina las deudas; en su
  // turno siguiente Franco las sabe y su tope es el de la página; su guardado no las pisa; y no se vuelve a sembrar lo mismo.
  const f1 = { ...FILA, pie_uf: 2000, otras_cuotas_clp: 0, tope_supuestos: conEdad(37) };
  const e = estadoInicial({ cuenta: true });
  sembrarDesdeFila(e, f1);
  const despues = new Date(Date.now() + 60_000);
  const f2 = filaDeConversacion("u", { comunas: [], donde: null, deudasCLP: 500_000 }, f1, M, { esPrueba: true, afinado: ["deudas"], ahora: despues }).fila;
  if (!resembrarAfinado(e, f2)) F("8 · página → Franco: lo afinado no se vuelve a sembrar");
  else {
    e.tope = calcularTope(perfilTope(e), M);
    if (e.perfil.deudas?.valor !== 500_000 || e.tope?.uf !== topeDe(perfilTopeSembrado(f2))) F(`8 · página → Franco: Franco no sabe las deudas o da otro tope (${e.perfil.deudas?.valor}, UF ${e.tope?.uf})`);
    const p = perfilDeConversacion(e);
    const f3 = p ? filaDeConversacion("u", p, f2, M, { esPrueba: true }).fila : f2;
    if (perfilTopeSembrado(f3).deudasCLP !== 500_000) F("8 · página → Franco: el guardado de la conversación pisa lo afinado");
    if (resembrarAfinado(e, f3)) F("8 · página → Franco: se vuelve a sembrar lo mismo en cada turno (el sello no avanza)");
  }
  // Una conversación que no sembró la fila (sin cuenta, o antes de leerla) no se resiembra.
  if (resembrarAfinado(estadoInicial({ cuenta: true }), f2)) F("8 · se resiembra una conversación que nunca leyó la fila");
  // «Compro solo» en la página borra la segunda renta en la fila y en Franco.
  const conR2 = { ...FILA, pie_uf: 2000, tope_supuestos: { ...conEdad(37), compra: "dos", renta2CLP: 1_000_000, tipoRenta2: "contrato" } };
  const e2 = estadoInicial({ cuenta: true });
  sembrarDesdeFila(e2, conR2);
  const solo = filaDeConversacion("u", { comunas: [], donde: null, compraSolo: true }, conR2, M, { esPrueba: true, afinado: ["renta2"], ahora: despues }).fila;
  if (perfilTopeSembrado(solo).renta2CLP != null || af(solo).renta2.valor !== "solo") F("8 · «Compro solo» no borra la segunda renta de la fila");
  if (!resembrarAfinado(e2, solo) || e2.perfil.compra?.valor !== "solo" || e2.perfil.renta2) F("8 · «Compro solo» en la página: Franco sigue con la segunda renta");
  // Franco → página: la edad y la segunda renta dichas en la conversación salen en las tarjetas.
  const e3 = estadoInicial({ cuenta: true });
  sembrarDesdeFila(e3, FILA);
  e3.perfil.edad = { valor: 54, fuente: "accion", turno: 1 };
  e3.perfil.compra = { valor: "dos", fuente: "accion", turno: 1 };
  e3.perfil.renta2 = { valor: 1_000_000, fuente: "accion", turno: 1 };
  e3.perfil.tipoRenta2 = { valor: "boletas", fuente: "accion", turno: 1 };
  const p3 = perfilDeConversacion(e3);
  const f4 = p3 ? filaDeConversacion("u", p3, FILA, M, { esPrueba: true }).fila : FILA;
  const a4 = af(f4);
  if (a4.edad.valor !== 54 || typeof a4.renta2.valor !== "object" || a4.renta2.valor?.rentaCLP !== 1_000_000 || a4.renta2.valor.tipo !== "boletas") F(`8 · Franco → página: la página no dice lo que se le dijo a Franco (${JSON.stringify(a4)})`);
  // Las palabras (decisión 6): «Complementar renta», nunca «codeudor», y sin «pide».
  const copy = JSON.stringify(A) + [A.efecto, A.deudas.v, A.renta2.v, A.edad.v, A.edad.supuesta].map(String).join(" ");
  if (/codeudor|\bpiden?\b/i.test(copy) || /codeudor/i.test(vista)) F("8 · Afinar dice «codeudor» o «pide»");
  if (A.renta2.t !== "Complementar renta") F("8 · la tarjeta no se llama «Complementar renta»");
}

export function runMiPerfil(F: (m: string) => void): void {
  const serv = sinComentarios(leer("src/lib/asesoria/mi-perfil-servidor.ts"));
  const vista = sinComentarios(leer("src/app/explorar/perfil/vista-mi-perfil.tsx"));
  const ruta = sinComentarios(leer("src/app/api/asesoria/mi-perfil/route.ts"));

  // ── 1 · LA MISMA CIFRA ──
  let distinta = false;
  for (const [i, f] of FILAS.entries()) {
    const e = estadoInicial({ cuenta: true });
    sembrarDesdeFila(e, f);
    const franco = calcularTope(perfilTope(e), M)?.uf ?? null;
    const pagina = topeDeConversacion(perfilTopeSembrado(f), M);
    if (pagina !== franco) F(`1 · fila ${i}: la página da ${pagina} y Franco ${franco}`);
    if ((calcularTope(perfilTopeDeFila(f), M)?.uf ?? null) !== franco) distinta = true;
  }
  // Sin una fila donde lo guardado y lo sembrado den distinto, el bloque no probaría nada.
  if (!distinta) F("1 · ninguna fila de muestra guarda algo que la conversación no siembre (el bloque no mide)");
  // ⚠ ACTA 15-dic-2026 (punto 4 de la aprobación del paso 5): la cuenta vive en cuentaDelTope, que comparten la página y el saludo.
  // ⚠ ACTA 18-dic-2026 (paso 6): cuentaDelTope y armarMiPerfil son puras (mi-perfil-armar.ts); el servidor solo lee la preaprobación
  // vigente y se la pasa. Se mide la conducta: la página da lo mismo que la regla de la conversación, y con una aprobada, topeConAprobada.
  const armar1 = sinComentarios(leer("src/lib/asesoria/mi-perfil-armar.ts"));
  if (!/const pt = perfilTopeSembrado\(fila\);/.test(armar1) || !/const topeUF = pt\.pieUF == null \|\| pt\.pieUF === 0 \? null : topeDe\(pt\);/.test(armar1)) F("1 · la página no calcula el tope en vivo con lo que la conversación sembraría");
  if (!/const topeDe = \(p: PerfilTope\): number \| null => \(aprob \? topeConAprobada\(perfilParaAprobada\(p\), aprob, m\) : topeDeConversacion\(p, m\)\);/.test(armar1)) F("1 · con una preaprobación vigente la página no usa topeConAprobada");
  if (!/const aprob = aprobadaVigente\(pre\.doc, hoyChile\(\)\);/.test(serv)) F("1 · el servidor no le pasa a la página la preaprobación vigente");
  for (const f of [FILA_P, { ...FILA_P, pie_uf: 2000 }, { ...FILA_P, otras_cuotas_clp: 400_000 }]) {
    const esperado = topeDeConversacion(perfilTopeSembrado(f), M);
    const r = armarMiPerfil(f, { m: M, aprob: null, enRevision: false, universo: U_PAG });
    if ((r.tope?.topeUF ?? null) !== esperado) F(`1 · la página da ${r.tope?.topeUF} y la regla de la conversación ${esperado}`);
    const ra = armarMiPerfil({ ...f, preaprobado: "tengo" }, { m: M, aprob: APROB, enRevision: false, universo: U_PAG });
    if ((ra.tope?.topeUF ?? null) !== topeConAprobada(perfilParaAprobada(perfilTopeSembrado({ ...f, preaprobado: "tengo" })), APROB, M)) F("1 · con preaprobación la página no da lo de topeConAprobada");
  }
  if (!/topeConAprobada\(perfilParaAprobada\(junto\), aprob, mercado\)/.test(sinComentarios(leer("src/lib/franco-conversa/perfil-servidor.ts")))) F("1 · el guardado de la conversación arma otro perfil para la preaprobación");
  const pa = perfilParaAprobada({ rentaCLP: 2_000_000, pieUF: 500, edad: 60, deudasCLP: 50_000 });
  if (pa.pieUF !== 500 || pa.pieTiene !== "si" || pa.otrasCuotasCLP !== 50_000 || pa.tipoRenta !== "contrato" || pa.noDiceRenta || pa.preaprobado !== "tengo") F("1 · perfilParaAprobada no pasa el pie, las deudas o la renta");
  if (!/sembrarDesdeFila\(/.test(sinComentarios(leer("src/app/api/asesoria/conversar/route.ts")))) F("1 · la conversación ya no siembra desde la fila (la equivalencia no vale)");
  const url = urlLosQueAlcanzan(3010, 25);
  if (!/[?&]h=3010(&|$)/.test(url) || !/[?&]z=25(&|$)/.test(url) || !/[?&]solo=1(&|$)/.test(url) || !url.startsWith("/explorar?")) F(`1 · «Ver los deptos que me alcanzan» no lleva el tope, el plazo y solo Comprar (${url})`);
  // Opción «c» del recálculo (15-dic-2026): con las comunas del perfil, solo esas (las del mapa, sin repetir); sin ellas, ninguna. El plazo
  // sigue siendo el suyo (corrección 6): con 20 años, z=20.
  const urlC = new URLSearchParams(urlLosQueAlcanzan(3010, 20, ["Ñuñoa", "Santiago", "Ñuñoa", "Comuna Inventada"]).split("?")[1]);
  if (urlC.get("c") !== "Ñuñoa,Santiago" || urlC.get("z") !== "20") F(`1 · el botón no lleva las comunas del perfil o cambia el plazo (${urlC.toString()})`);
  if (new URLSearchParams(url.split("?")[1]).has("c")) F("1 · sin comunas en el perfil, el botón inventa comunas");
  const mU = pag();
  if (mU.urlAlcanzan !== urlLosQueAlcanzan(mU.tope!.topeUF, mU.tope!.plazo, ["Ñuñoa", "San Miguel", "Estación Central"])) F("1 · la página no le pasa las comunas del perfil al botón");

  // ── 2 · ENTRA A MEDIAS ──
  if (/tipo_perfil/.test(serv)) F("2 · la página todavía exige el tipo de perfil");
  if (!/from\("inv_perfiles"\)\.select\("user_id"\)\.eq\("user_id", userId\)\.maybeSingle\(\);\s*return !!data;/.test(serv)) F("2 · tienePerfilInversion no es «tiene una fila»");
  if (!/if \(!f\) return null;/.test(serv)) F("2 · sin fila la página no vuelve al mapa");
  const pagTsx = sinComentarios(leer("src/app/explorar/perfil/page.tsx"));
  if (!/if \(!user\) redirect\("\/explorar"\);/.test(pagTsx) || !/if \(!m\) redirect\("\/explorar"\);/.test(pagTsx)) F("2 · la página no vuelve al mapa sin cuenta o sin perfil");

  // ── 3 · LO QUE SE GUARDA ──
  // ⚠ ACTA 18-dic-2026 (paso 6, decisión 2 de la FASE 0 de Mi perfil): el aporte ya no va de $0 a $300.000; sin máximo de producto, solo
  // un tope técnico de $5.000.000 contra errores de tipeo, el mismo en la vista y en el servidor, con «Revisa el monto» y sin rango en el texto.
  if (APORTE_MAX_CLP !== 5_000_000 || !/const APORTE_MAX = RANGOS_PERFIL\.aporte\.max;/.test(vista) || P.aporte.mucho !== "Revisa el monto." || /300\.000/.test(JSON.stringify(P.aporte))) F("3 · el aporte no tiene el tope técnico de $5.000.000 (o un texto dice un rango)");
  const ok = (x: unknown) => pedidoMiPerfil(x) != null;
  if (!ok({ aporte: 0 }) || !ok({ aporte: 300_001 }) || !ok({ aporte: 110_000 })) F("3 · un aporte válido se rechaza");
  if (ok({ aporte: 5_000_001 }) || ok({ aporte: -1 }) || ok({ aporte: 1.5 }) || ok({ aporte: "100000" }) || ok({})) F("3 · un aporte sobre el tope técnico (o no entero) pasa");
  if (!ok({ tipoRenta: "boletas" }) || ok({ tipoRenta: "sueldo" }) || ok({ aporte: 0, tipoRenta: "contrato" })) F("3 · el tipo de renta no se valida (o pasan dos cosas en un pedido)");
  if (JSON.stringify(pendientesSinAporte({ pendientes: ["objetivo", "aporte"], chips: 1 })) !== JSON.stringify({ pendientes: ["objetivo"], chips: 1 })) F("3 · el aporte guardado sigue pendiente");
  if (!/\.update\(\{ aporte_mensual_clp: pedido\.aporte, tope_supuestos: pendientesSinAporte\(f\.tope_supuestos\)/.test(ruta) || !/guardarPerfilConversacion\(admin, user\.id, \{ comunas: \[\], donde: null, tipoRenta: pedido\.tipoRenta \}/.test(ruta)) F("3 · la ruta no guarda el aporte o el tipo de renta como debe");
  // ⚠ ACTA 19-dic-2026 (parte E): «Avísame cuando me alcance» escribe su fila en perfil_busqueda (un upsert); el perfil de inversión
  //   sigue sin crearse desde la ruta: ningún insert y ese único upsert.
  if (!/if \(!f\) return NextResponse\.json\(\{ error: "sin-perfil" \}, \{ status: 404 \}\);/.test(ruta) || /insert\(/.test(ruta) || (ruta.match(/upsert\(/g) ?? []).length !== 1 || !/admin\.from\("perfil_busqueda"\)\.upsert\(/.test(ruta)) F("3 · la ruta puede crear una fila");
  // Un doble clic no manda dos pedidos: el candado es una ref, no el estado (revisión con sesión del 15-dic-2026: salían dos POST).
  // ⚠ ACTA 18-dic-2026 (paso 6, decisión 6): son siete hojas que guardan; todas pasan por useGuardar, el único que llama a guardar().
  const hojasQueGuardan = ["HojaMontoAfinar", "HojaRenta2", "HojaAporte", "HojaOpciones", "HojaDonde", "HojaRenta", "HojaPie"];
  for (const hoja of hojasQueGuardan) {
    const i = vista.indexOf(`function ${hoja}`), cuerpo = i < 0 ? "" : vista.slice(i, vista.indexOf("\nfunction ", i + 10));
    if (!/const \{ enviando, error, enviar \} = useGuardar\(alCerrar\);/.test(cuerpo) || !((/const listo = [^;\n]*!enviando/.test(cuerpo) && /(disabled=\{!listo\}|enviar=\{\{ listo,)/.test(cuerpo)) || /disabled=\{(!sel\.length \|\| )?enviando\}/.test(cuerpo))) F(`3 · ${hoja}: no guarda con el candado de useGuardar (o su botón no se apaga mientras envía)`);
  }
  if ((vista.match(/await guardar\(/g) ?? []).length !== 1) F("3 · alguna hoja llama a guardar() por fuera de useGuardar");
  for (const h of vista.matchAll(/^function (Hoja\w+)\(/gm)) if (!hojasQueGuardan.includes(h[1]) && !["Hoja", "HojaCalculo", "HojaBanco"].includes(h[1])) F(`3 · hoja nueva sin vigilar: ${h[1]}`);
  if (!/inputMode="numeric"/.test(vista) || !/formatearMiles\(/.test(vista) || !/numeroDelCampo\(valor\)/.test(vista) || !/className="as-campo-monto"/.test(vista)) F("3 · el aporte no usa el campo de monto del chat");

  // ── 4 · LO QUE SE DIBUJA ──
  // ⚠ ACTA 18-dic-2026 (paso 6, láminas 22 a 22e): los estados de la página, cada uno con su fila de muestra por armarMiPerfil.
  const casos: Array<[string, MiPerfil]> = [
    ["completo", pag()],
    ["a medias", pag({ experiencia: null, pie_uf: null, aporte_mensual_clp: null, preaprobado: null, tope_supuestos: { dicho: { renta: true, donde: true } } })],
    ["con preaprobación", pag({ pie_uf: 2000, preaprobado: "tengo" }, APROB)],
    ["con un «Sí» sin documento", pag({ preaprobado: "tengo" })],
    ["aporte cero", pag({ aporte_mensual_clp: 0 })],
    ["cerca", pag({ pie_uf: 420 })],
    ["lejos", pag({ pie_uf: 150 })],
    ["sin pie", pag({ pie_uf: 0 })],
  ];
  const clasesUsadas = new Set<string>();
  const html: Record<string, string> = {};
  for (const [nombre, m] of casos) {
    const h = dibujar(m), texto = textoDe(h);
    html[nombre] = h;
    // C · un solo botón negro. ⚠ ACTA 19-dic-2026 (parte E): sin alcance, el de «Avísame cuando me alcance» (o «Elegir comunas para
    //   avisarte»), salvo sin tope, que no tiene nada que avisar; antes, ninguno. «Avísame» solo se dice sin alcance.
    const negros = (h.match(/class="mp-principal"/g) ?? []).length;
    const esperados = m.estado.k !== "no_alcanza" ? 1 : botonAviso({ topeUF: m.estado.topeUF, estado: m.aviso ?? "no", datos: m.datos }) ? 1 : 0;
    if (negros !== esperados) F(`4 · ${nombre}: ${negros} botones negros (van ${esperados})`);
    if (!new RegExp(`href="${URL_ABRIR_CHAT.replace(/[?]/g, "\\?")}"[^>]*data-mi-perfil="franco"`).test(h)) F(`4 · ${nombre}: sin el círculo de Franco`);
    if (/\bpide\b|cap rate|lupa|plazo más corto|plazo corto|codeudor|Pondrías al mes|Lo que mejora|no te conviene|\$0 a \$|hasta \$5\.000\.000/i.test(texto) || (m.estado.k !== "no_alcanza" && /Avísame/.test(texto))) F(`4 · ${nombre}: dice «pide», «cap rate», «Avísame» fuera del estado sin alcance, «Pondrías», H, I o un rango del aporte`);
    // H e I salieron (decisión H de la FASE 0): ni sus marcas.
    if (/data-mi-perfil="(mejora|no-conviene|caro|rinde|tipo-perfil|frase-perfil)/.test(h)) F(`4 · ${nombre}: vuelve H, I o el chip del tipo de perfil`);
    // Todo monto en pesos que se dibuja va a miles.
    for (const x of texto.matchAll(/\$\s?([\d.]+)/g)) if (!/\.000$/.test(x[1])) F(`4 · ${nombre}: un monto en pesos no va a miles ($${x[1]})`);
    // Nunca «no cambia» sin su razón.
    if (/Tu tope no cambia(?!:)/.test(texto)) F(`4 · ${nombre}: «Tu tope no cambia» sin razón`);
    // «N de 6» cuenta lo que tiene; «Completo» con visto cuando no falta nada.
    const nFaltan = m.faltan.length;
    if (nFaltan === 0 ? !h.includes(`data-mi-perfil="completo"><i aria-hidden="true">✓</i>${P.perfil.completo}<`) : !h.includes(`data-mi-perfil="n-de">${6 - nFaltan} de 6<`)) F(`4 · ${nombre}: el encabezado de «Tu perfil» no dice «Completo» o «N de 6»`);
    // Seis filas; cada una con su valor o «Falta» (en ciruela, data-falta).
    if ((h.match(/data-mi-perfil="dato-(experiencia|donde|renta|pie|aporte|preaprobado)"/g) ?? []).length !== 6) F(`4 · ${nombre}: «Tu perfil» no son seis filas`);
    for (const k of m.faltan) if (!new RegExp(`data-mi-perfil="dato-${k === "aporte" ? "aporte" : k}-valor"[^>]*data-falta="1"[^>]*>${P.perfil.falta}<|data-falta="1"[^>]*data-mi-perfil="dato-${k}-valor"[^>]*>${P.perfil.falta}<`).test(h)) F(`4 · ${nombre}: ${k} falta y su fila no dice «Falta» marcada`);
    for (const c of h.matchAll(/class="([^"]+)"/g)) for (const x of c[1].split(/\s+/)) if (x) clasesUsadas.add(x);
  }
  const [mC, mM, mA, mD, m0, mCe, mL, mS] = casos.map(([, m]) => m);
  const hC = html["completo"], hM = html["a medias"], hA = html["con preaprobación"], hD = html["con un «Sí» sin documento"], h0 = html["aporte cero"], hCe = html["cerca"], hL = html["lejos"];
  // Completo: el tope, cuántos dentro, «Ver cómo se calcula» y el botón a los que alcanzan.
  if (mC.estado.k !== "con_tope" || !hC.includes(`data-mi-perfil="tope-cifra">UF\u00A0${mC.tope!.topeUF.toLocaleString("es-CL")}<`) || !hC.includes(`data-mi-perfil="dentro">Te alcanzan y convienen <b>${mC.dentro}</b>.<`) || !hC.includes(`data-mi-perfil="ver-calculo">${P.verCalculo}<`)) F("4 · completo: la tarjeta no dice el tope, cuántos dentro o «Ver cómo se calcula»");
  if (!hC.includes(`href="${mC.urlAlcanzan!.replace(/&/g, "&amp;")}" data-mi-perfil="ver-alcanzan">${P.verAlcanzan}<`)) F("4 · completo: el botón negro no lleva a los deptos que le alcanzan");
  if (mC.faltan.length !== 0 || !hC.includes(`data-mi-perfil="dato-aporte-valor">${P.perfil.aporte.v(110_000)}<`)) F("4 · completo: falta algo o el aporte no sale en su fila");
  // La hoja del cálculo dice la regla con las cifras de la cuenta.
  const hCalc = dibujar(mC, { hoja: "calculo" });
  if (!hCalc.includes(`data-mi-perfil="hoja-calculo"`) || !textoDe(hCalc).includes(P.calculo)) F("4 · «Ver cómo se calcula» no abre su hoja");
  // A medias (22c): la tarjeta gris, «Completar con Franco» al chat, y lo que falta.
  if (mM.estado.k !== "medias" || !hM.includes(`data-mi-perfil="medias"`) || !hM.includes(`href="${URL_ABRIR_CHAT}" data-mi-perfil="completar">${P.medias.boton}<`) || /data-mi-perfil="tope-cifra"/.test(hM)) F("4 · a medias: no es la tarjeta gris con «Completar con Franco» (o dice un tope)");
  if (mM.faltan.length < 2) F("4 · a medias: la muestra no deja datos sin responder (el bloque no mide)");
  // El aporte NULL cuenta como «Falta» (decisión 15).
  if (!pag({ aporte_mensual_clp: null }).faltan.includes("aporte")) F("4 · el aporte sin responder no cuenta como «Falta»");
  // Con preaprobación (decisión 4): el tope del banco, sin «Para afinar», pasos 1 a 3 con visto y el 4 «Estás aquí»; el texto «con».
  if (!mA.aprobada || mA.tope?.topeUF == null || /data-mi-perfil="afinar"/.test(hA)) F("4 · con preaprobación: no manda el banco o sigue «Para afinar»");
  if (JSON.stringify(mA.pasos) !== JSON.stringify({ hechos: [true, true, true, false], actual: 4 }) || (hA.match(/data-hecho="1"/g) ?? []).length !== 3 || !/data-mi-perfil="paso-carpeta"[^>]*>[^]*?data-mi-perfil="estas-aqui"/.test(hA)) F(`4 · con preaprobación: los pasos no son 1 a 3 con visto y el 4 «Estás aquí» (${JSON.stringify(mA.pasos)})`);
  if (!dibujar(mA, { abierta: "preaprobado" }).includes(P.perfil.preaprobado.con)) F("4 · con preaprobación la fila no dice que manda la del banco");
  // Con un «Sí» dicho sin documento: el paso 3 «Estás aquí» y el texto «dicha».
  if (mD.aprobada || mD.pasos.actual !== 3 || !dibujar(mD, { abierta: "preaprobado" }).includes(P.perfil.preaprobado.dicha) || P.perfil.preaprobado.dicha !== "Me dijiste que tienes una. Cuando la subas, tu tope pasa a ser el que te aprobó el banco.") F("4 · con un «Sí» sin documento no queda en el paso 3 con su texto");
  // El paso 4 nunca está hecho (decisión 10).
  for (const [nombre, m] of casos) if (m.pasos.hechos[3]) F(`4 · ${nombre}: el paso 4 sale hecho`);
  if (!/data-mi-perfil="afinar-ahora"/.test(hC) || /data-mi-perfil="afinar-ahora"/.test(hA)) F("4 · «Afinar ahora» no está en el paso 2 (o sigue con preaprobación)");
  // Aporte cero: la línea de los 3 lo dice y solo entran los que no piden poner.
  if (!textoDe(h0).includes("sin poner nada al mes") || m0.tres.some((x) => (x.flujo ?? 0) < 0)) F("4 · aporte cero: la línea no lo dice o entra uno que pide poner");
  // Los 3: tipología con baños, el chip de Comprar y el monto del mes.
  if (!/data-mi-perfil="tres-linea"/.test(hC) || (hC.match(/data-mi-perfil="depto"/g) ?? []).length !== mC.tres.length || mC.tres.length !== 3) F("4 · completo: no salen los 3 con su línea");
  if ((hC.match(new RegExp(`data-mi-perfil="nivel">${CHIP_CLASE_COPY.comprar}<`, "g")) ?? []).length !== 3) F("4 · los 3 no llevan el chip de Comprar");
  if (tipologiaDepto(2, 2) !== "2D2B" || tipologiaDepto(1, 1) !== "1D1B" || tipologiaDepto(0, 1) !== "Studio1B" || tipologiaDepto(2, null) !== "2D") F("4 · la tipología no se escribe como en el resto de la app");
  // Cerca y lejos (22e): el título, el precio desde, solo caminos que llegan y ningún botón negro.
  if (mCe.estado.k !== "no_alcanza" || !mCe.estado.cerca || !textoDe(hCe).includes(P.noAlcanza.t(true))) F("4 · cerca: no dice que está cerca");
  if (mL.estado.k !== "no_alcanza" || mL.estado.cerca || !textoDe(hL).includes(P.noAlcanza.t(false))) F("4 · lejos: dice que está cerca");
  for (const [nombre, m] of [["cerca", mCe], ["lejos", mL]] as const) {
    if (m.estado.k !== "no_alcanza" || !m.estado.desde) { F(`4 · ${nombre}: sin el precio desde`); continue; }
    for (const c of m.estado.caminos) if ((c.topeUF ?? 0) < m.estado.desde.precioUF) F(`4 · ${nombre}: un camino que no llega (${JSON.stringify(c)})`);
  }
  if (!/data-mi-perfil="camino-pie"/.test(hCe)) F("4 · cerca: no ofrece el camino del pie");
  if (mS.estado.k !== "no_alcanza" || mS.estado.topeUF !== null) F("4 · sin pie: dice una cifra");
  if (tipoPerfilVisible(null) !== null) F("4 · sin fila sale un tipo de perfil");
  const copy = JSON.stringify(P) + Object.values(P).filter((v) => typeof v === "function").map(String).join(" ");
  if (/\bpide\b|cap rate/i.test(copy)) F("4 · el copy de la página dice «pide» o «cap rate»");
  // Las hojas nuevas (decisión 6) se dibujan con su título, y la renta lleva el tipo adentro.
  for (const h of ["experiencia", "donde", "renta", "pie", "aporte", "preaprobado", "banco"] as const) if (!dibujar(mC, { hoja: h }).includes(`data-mi-perfil="hoja-${h}"`)) F(`4 · la hoja «${h}» no se dibuja`);
  const hR = dibujar(mC, { hoja: "renta" });
  for (const o of OPCIONES_RENTA) if (!hR.includes(`data-mi-perfil="renta-${o.id}"`)) F(`4 · la hoja de «Recibes» no trae el tipo «${o.id}»`);
  const hAp = dibujar(mC, { hoja: "aporte" });
  if (!hAp.includes(`data-mi-perfil="aporte-nada"`) || !textoDe(hAp).includes("Nada: que se pague solo")) F("4 · la hoja del aporte no trae «Nada: que se pague solo»");
  for (const h of Object.values(html)) for (const c of h.matchAll(/class="([^"]+)"/g)) for (const x of c[1].split(/\s+/)) if (x) clasesUsadas.add(x);
  for (const h of [hCalc, hR, hAp]) for (const c of h.matchAll(/class="([^"]+)"/g)) for (const x of c[1].split(/\s+/)) if (x) clasesUsadas.add(x);

  // ── 7 · FRANCO DA EL TOPE DE INMEDIATO ──
  const dec = sinComentarios(leer("src/lib/franco-conversa/base/decidir.ts"));
  const iPide = dec.indexOf("if (c.pideTope) {");
  const bloquePide = iPide < 0 ? "" : dec.slice(iPide, dec.indexOf("\n  }\n", iPide));
  if (!bloquePide) F("7 · no se encontró el pedido del tope en decidir.ts");
  const iCalc = bloquePide.indexOf("if (!e.tope) e.tope = calcularTope(perfilTope(e), ctx);");
  const iTarjeta = bloquePide.indexOf("if (e.tope && !yaTarjeta)");
  if (iCalc < 0 || iTarjeta < 0 || iCalc > iTarjeta) F("7 · al pedir el tope con la fila sembrada, Franco no lo calcula antes de la tarjeta (pregunta primero)");
  // La siembra no inventa «compra»: sin segunda renta guardada, no lo sabe (lo dirá si complementa).
  for (const [i, f] of FILAS.entries()) {
    const e = estadoInicial({ cuenta: true });
    sembrarDesdeFila(e, f);
    const esperado = perfilTopeDeFila(f).renta2CLP != null ? "dos" : undefined;
    if (e.perfil.compra?.valor !== esperado) F(`7 · fila ${i}: la siembra deja «compra» en ${e.perfil.compra?.valor} (esperado ${esperado})`);
  }

  // ── 8 · AFINAR MI PERFIL ──
  runAfinar(F, vista, ruta, clasesUsadas);

  // ── 9 · LA APROBACIÓN DEL PASO 5 (15-dic-2026): el rótulo del banco, el saludo con el tope de hoy y el cartel sin «UF 0» ──
  runAprobacion(F);

  // ── 5 · TODA CLASE TIENE SU REGLA ──
  for (const c of vista.matchAll(/(?:className|clase)="([^"]+)"/g)) for (const x of c[1].split(/\s+/)) if (x) clasesUsadas.add(x);
  const cssPerfil = sinComentariosCss(leer("src/app/explorar/perfil/perfil.css"));
  const cssChat = sinComentariosCss(leer("src/app/explorar/asesoria/asesoria.css"));
  const tieneRegla = (css: string, x: string) => new RegExp(`\\.${x.replace(/[-[\]]/g, "\\$&")}(?![\\w-])[^{}]*\\{`).test(css);
  // La marca de PostHog para no grabar la pantalla (no es de estilo) y la «f.» de MarcaF, el componente compartido de la barra: su letra es
  // la del wordmark, la única excepción a Inter que permite CLAUDE.md, y su regla vive en el tema global.
  const SIN_REGLA = new Set(["ph-no-capture", "font-heading"]);
  for (const x of clasesUsadas) {
    if (SIN_REGLA.has(x)) continue;
    const ok = x.startsWith("as-") ? tieneRegla(cssChat, x) : tieneRegla(cssPerfil, x);
    if (!ok) F(`5 · la clase ${x} no tiene regla en ${x.startsWith("as-") ? "asesoria.css" : "perfil.css"}`);
    // ⚠ ACTA 18-dic-2026 (parte D): la frase del círculo es la del mapa (CirculoFranco, .as-burbuja), con su caja propia (.mp-burbuja-caja).
    if (!x.startsWith("mp") && !["as-raiz", "as-compositor", "as-campo-monto", "as-prefijo", "as-enviar", "as-burbuja"].includes(x) && !SIN_REGLA.has(x)) F(`5 · la vista usa una clase de otra pantalla (${x})`);
  }
  if (/as-banda|as-principal/.test(vista)) F("5 · la cabecera vuelve a depender de la banda o del botón del chat");
  // Un monto nunca se corta con «…»: si no cabe, baja de línea (revisión visual del 15-dic-2026: «$564.2…» a 360 px).
  // ⚠ ACTA 18-dic-2026 (paso 6): las cifras viven ahora en el valor de cada fila (.mp-dato-v) y en las de la hoja del cálculo.
  if (/text-overflow\s*:\s*ellipsis/.test(cssPerfil)) F("5 · un monto de Mi perfil se corta con «…»");
  if (!/\.mp-dato-v\s*\{[^}]*overflow-wrap\s*:\s*anywhere/.test(cssPerfil)) F("5 · el valor de una fila no baja de línea cuando no cabe");

  // ── 6 · LAS CUENTAS ──
  const perfil = { rentaCLP: 3_000_000, tipoRenta: "contrato" as const, pieUF: 720, edad: 37, deudasCLP: 0 };
  const t0 = calcularTope(perfil, M)!;
  const c0 = cuentasDelTope(perfil, t0.uf, M);
  const g = CAMINOS[CAMINO_DE_HOY].gastosPct / 100;
  if (c0.pieNecesarioUF !== Math.round(t0.uf * 0.2) || c0.gastosUF !== Math.round(t0.uf * g)) F("6 · el pie y los gastos no son los de la regla");
  const credito = Math.max(0, t0.uf * (1 + g) - perfil.pieUF);
  if (c0.dividendoCLP !== Math.round(cuota(credito * M.uf, M.tasaPct, c0.plazoAnios))) F("6 · el dividendo no es la cuota del crédito que usa");
  if (c0.subeUnPuntoCLP !== Math.round(cuota(credito * M.uf, M.tasaPct + 1, c0.plazoAnios) - cuota(credito * M.uf, M.tasaPct, c0.plazoAnios))) F("6 · «Si la tasa sube un punto» no es la diferencia de cuotas");
  if (t0.limita === "renta" && (c0.dividendoPct == null || c0.topePct == null || Math.abs(c0.dividendoPct - c0.topePct) > 1)) F(`6 · con la renta limitando, el dividendo (${c0.dividendoPct} %) no es el tope de la regla (${c0.topePct} %)`);
  if (c0.topePct !== 25) F(`6 · con contrato y sin deudas el tope de la regla no es 25 % (${c0.topePct})`);
  // Los 3: la elección del chat con su aporte (sin aporte, sin límite).
  const u: Candidato[] = [
    ...Array.from({ length: 14 }, (_, i) => cand(i, { precioUF: 2400 + i * 50, comuna: i % 2 ? "Ñuñoa" : "San Miguel", flujo: { 30: -40_000 - i * 9000, 25: null, 20: null, 15: null } })),
    ...Array.from({ length: 12 }, (_, i) => cand(100 + i, { precioUF: t0.uf + 200 + i * 40, flujo: { 30: -260_000 - i * 5000, 25: null, 20: null, 15: null } })),
    ...Array.from({ length: 11 }, (_, i) => cand(200 + i, { comuna: "Las Condes", dormitorios: 1, precioUF: 2800, arriendo: 300_000 })),
  ];
  const sinAporte = tresQueCalzan(u, { plazo: 30, aporte: null, topeUF: t0.uf, comunas: [], uf: M.uf }).map((c) => c.id).join();
  if (sinAporte !== elegirTres(u, { plazo: 30, aporte: Number.MAX_SAFE_INTEGER, topeUF: t0.uf, comunas: [], uf: M.uf }).map((e) => e.c.id).join()) F("6 · sin aporte los 3 no son la elección del chat sin límite");
  if (tresQueCalzan(u, { plazo: 30, aporte: 60_000, topeUF: t0.uf, comunas: [], uf: M.uf }).some((c) => -(c.flujo[30] ?? 0) > 60_000)) F("6 · con aporte, entra uno que pone más de lo que pondría");
  // ⚠ ACTA 18-dic-2026 (paso 6, decisión H): «Lo que mejora» y «Lo que hoy no te conviene» salieron de la página, y con ellas sus
  // cuentas (mejoras, noConvieneHoy) y sus chequeos: reemplazado se retira. El camino con más pie lo cubren los caminos de «Qué te falta».

  // ── 12 · LAS CORRECCIONES DE LA C (revisión de Claude sobre las capturas, 18-dic-2026) ──
  runCorreccionesC(F);
  // ── 14 · LOS DOS AJUSTES DE LA C (aprobación en vivo del 18-dic-2026) ──
  runAjustesC(F);
  // ── 15 · EL CÍRCULO, SUS FRASES POR BLOQUE Y EL TEMA SIN MODELO (parte D, 18-dic-2026) ──
  runCirculoD(F);

  // ── 10 · EL ESTADO DE LA PÁGINA (paso 6, láminas 22 a 22e, parte A): mi-perfil-estado-catch-test.ts ──
  runLoQueHaria(F);
  runMiPerfilEstado(F);
}

/** BLOQUE 12 · LAS CORRECCIONES DE LA C (aprobación de la parte C, 18-dic-2026). */
function runCorreccionesC(F: (m: string) => void): void {
  const css = sinComentariosCss(leer("src/app/explorar/perfil/perfil.css"));
  const vista = sinComentarios(leer("src/app/explorar/perfil/vista-mi-perfil.tsx"));
  // 1 · Los 3: lista vertical (los tres a la vista sin deslizar, lámina 22b), fila compacta con la foto a la izquierda, y el monto del mes
  //     en tinta, no en azul.
  const regla = (sel: string) => (css.match(new RegExp(`(^|})\\s*${sel.replace(/[.]/g, "\\.")}\\s*\\{([^}]*)\\}`)) ?? [])[2] ?? "";
  const tres = regla(".mp-tres"), depto = regla(".mp-depto"), flujoB = regla(".mp-depto-flujo b");
  if (!/flex-direction:\s*column/.test(tres) || /overflow-x/.test(tres) || /scroll-snap/.test(tres)) F("12.1 · los 3 no son una lista vertical (siguen deslizándose)");
  if (!/flex-direction:\s*row/.test(depto) || /width:\s*150px/.test(depto)) F("12.1 · la fila de cada uno no es compacta con la foto a la izquierda");
  // La foto no le da alto a la fila: la imagen va encima y la etiqueta de la calle (su regla vive en explorar.css, que esta página no carga) no va.
  if (!/position:\s*absolute;\s*inset:\s*0/.test(regla(".mp-foto-img")) || !/display:\s*none/.test(regla(".mp-foto .ex-img-etq"))) F("12.1 · la foto alarga la fila de los 3 (imagen en el flujo o la etiqueta de la calle visible)");
  if (!/color:\s*var\(--franco-text/.test(flujoB) || /#2B558F/i.test(regla(".mp-depto-flujo"))) F("12.1 · el monto del mes de los 3 no va en tinta");
  const hTres = dibujar(pag());
  const iFoto = hTres.indexOf('class="mp-foto"'), iDatos = hTres.indexOf('class="mp-depto-d"', iFoto);
  if (iFoto < 0 || iDatos < 0 || !/data-mi-perfil="flujo"><span>(Pones|Te sobran) al mes<\/span> <b>\$[\d.]+<\/b>/.test(hTres)) F("12.1 · la fila no lleva la foto primero y «Pones/Te sobran al mes» con el monto en negrita");
  // 2 · Los pasos hechos dicen lo logrado, no la instrucción.
  const paso = (m: MiPerfil, id: string) => { const h = dibujar(m); const i = h.indexOf(`data-mi-perfil="paso-${id}"`); return i < 0 ? "" : textoDe(h.slice(i, h.indexOf("</li>", i))); };
  const C = P.camino;
  const mC = pag(), mAf = pag({ otras_cuotas_clp: 250_000 }), mAp = pag({ pie_uf: 2000, preaprobado: "tengo" }, APROB);
  if (!paso(mC, "estimado").includes(`Con tu renta y tu pie: UF\u00A0${mC.tope!.topeUF.toLocaleString("es-CL")}.`)) F("12.2 · el tope estimado hecho no dice «Con tu renta y tu pie: UF X.»");
  if (!paso(mAp, "estimado").includes(`Con lo que te aprobó el banco: UF\u00A0${mAp.tope!.topeUF.toLocaleString("es-CL")}.`)) F("12.2 · con preaprobación el tope estimado no dice «Con lo que te aprobó el banco: UF X.»");
  if (!mAf.pasos.hechos[1] || !paso(mAf, "afinado").includes("Ya cuenta tus deudas y tu edad.") || /Suma tus/.test(paso(mAf, "afinado"))) F("12.2 · el tope afinado hecho no dice «Ya cuenta tus deudas y tu edad.»");
  if (!paso(mAp, "afinado").includes("El banco ya miró tus deudas y tu edad.")) F("12.2 · con preaprobación el tope afinado no dice «El banco ya miró tus deudas y tu edad.»");
  if (!paso(mAp, "preaprobacion").includes("Tu banco ya confirmó cuánto te presta.") || paso(mAp, "preaprobacion").includes("El banco confirma")) F("12.2 · la preaprobación hecha no dice «Tu banco ya confirmó cuánto te presta.»");
  if (!paso(mC, "preaprobacion").includes(C.preaprobacion.t) || !paso(mC, "preaprobacion").includes("El banco confirma cuánto te presta")) F("12.2 · la preaprobación sin hacer perdió su texto");
  // 3 · El tope afinado sin hacer nombra solo lo que falta.
  if (!paso(mC, "afinado").includes("Suma tus deudas y el número se acerca a lo que te diría un banco.")) F("12.3 · con la edad dicha y sin deudas, el paso 2 no nombra solo las deudas");
  const sinNada = pag({ tope_supuestos: { dicho: DICHO.dicho } });
  if (sinNada.afinar.edad.valor != null || !paso(sinNada, "afinado").includes("Suma tus deudas y tu edad, y el número se acerca a lo que te diría un banco.")) F("12.3 · con las dos pendientes el paso 2 no dice el texto de las dos");
  // 4 · Espacio duro: ni «UF» ni «%» se separan de su número en ninguna pantalla de Mi perfil (la hoja del cálculo partía «25 %»).
  const pantallas: string[] = [];
  for (const m of [mC, mAf, mAp, pag({ pie_uf: 420 }), pag({ pie_uf: 150 }), pag({ pie_uf: 2000, otras_cuotas_clp: 1_200_000 }), pag({ pie_uf: 0 }), pag({ aporte_mensual_clp: 0 })]) {
    pantallas.push(dibujar(m));
    for (const h of ["calculo", "banco", "aporte", "pie", "renta", "deudas", "edad", "renta2", "donde", "experiencia", "preaprobado"] as const) pantallas.push(dibujar(m, { hoja: h }));
    for (const a of ["experiencia", "donde", "renta", "pie", "aporte", "preaprobado", "deudas", "renta2", "edad"]) pantallas.push(dibujar(m, { abierta: a }));
  }
  const partidos = new Set<string>();
  for (const h of pantallas) for (const x of textoDe(h).matchAll(/.{0,12}(\bUF [\d$]|\d %).{0,8}/g)) partidos.add(x[0]);
  // Y en el texto de la página, también lo que ninguna muestra dibuja: ningún «UF» ni «%» con espacio común en los textos.
  for (const x of sinComentarios(leer("src/lib/asesoria/mi-perfil-pagina.ts")).matchAll(/.{0,16}(\bUF [\d$]| %).{0,8}/g)) partidos.add(x[0]);
  if (partidos.size) F(`12.4 · «UF» o «%» con espacio común, se pueden partir: ${[...partidos].slice(0, 6).join(" | ")}`);
  // b · El camino de la renta: «Complementar renta con otra persona» y debajo «Con $X más al mes, tu tope llega a UF Y.».
  if (P.noAlcanza.renta.t !== "Complementar renta con otra persona" || P.noAlcanza.renta.c(100_000, 2110) !== "Con $100.000 más al mes, tu tope llega a UF\u00A02.110.") F("12.b · el camino de la renta no tiene los textos aprobados");
  if (!/P\.noAlcanza\.renta\.c\(c\.masCLP, c\.topeUF\)/.test(vista)) F("12.b · la vista no le pasa al camino de la renta lo que falta al mes");
  // 13 · El esqueleto de entrada y «Calculando tu tope…» (punto 13 de la FASE 0, construido el 18-dic-2026 sin esperar la medición).
  const rutaLoading = "src/app/explorar/perfil/loading.tsx";
  const loading = sinComentarios(leer(rutaLoading));
  if (!/import "\.\/perfil\.css";/.test(loading) || !/\{P\.titulo\}/.test(loading) || !/role="status">\{P\.calculando\}/.test(loading) || /fetch\(|supabase|await /.test(loading)) F("13 · el esqueleto no trae la forma de la página con «Calculando tu tope…» (o pide datos)");
  if (P.calculando !== "Calculando tu tope…") F("13 · el texto no es «Calculando tu tope…»");
  for (const c of loading.matchAll(/className="([^"]+)"/g)) for (const x of c[1].split(/\s+/)) if (x.startsWith("mp") && !new RegExp(`\\.${x}(?![\\w-])[^{}]*\\{`).test(css)) F(`13 · la clase ${x} del esqueleto no tiene regla`);
  if (!/@media \(prefers-reduced-motion: reduce\) \{ \.mp-esq \{ animation: none; \} \}/.test(css)) F("13 · el pulso del esqueleto no se apaga con menos movimiento");
  // Al guardar: la página se vuelve a pedir en una transición, y la hoja se cierra recién cuando termina (no apenas se manda).
  const iUg = vista.indexOf("function useGuardar("), ug = iUg < 0 ? "" : vista.slice(iUg, vista.indexOf("\nfunction ", iUg + 10));
  if (!/const \[pendiente, empezar\] = useTransition\(\);/.test(ug) || !/recalculando\.current = true;\s*setCalculando\(true\);\s*empezar\(\(\) => router\.refresh\(\)\);/.test(ug)) F("13 · guardar no recalcula en una transición con «Calculando…»");
  if (!/if \(!recalculando\.current \|\| pendiente\) return;\s*recalculando\.current = false;\s*setCalculando\(false\);\s*alCerrar\(\);/.test(ug) || /router\.refresh\(\)\);\s*alCerrar\(\)/.test(ug)) F("13 · la hoja se cierra antes de que termine el recálculo");
  if (!/useEffect\(\(\) => \(\) => \{ if \(recalculando\.current\) setCalculando\(false\); \}/.test(ug)) F("13 · cerrar la hoja a medio recálculo deja «Calculando…» prendido");
  const hCalc = dibujar(pag(), { hoja: "pie", calculando: true }), hQuieto = dibujar(pag(), { hoja: "pie" });
  if (!hCalc.includes(`data-mi-perfil="calculando-hoja">${P.calculando}<`) || !hCalc.includes(`data-mi-perfil="dato-pie-valor">${P.calculando}<`) || hQuieto.includes(P.calculando)) F("13 · mientras recalcula, la fila y la hoja no dicen «Calculando tu tope…» (o lo dicen sin recalcular)");
  if (!dibujar(pag(), { hoja: "deudas", calculando: true }).includes(`data-mi-perfil="dato-deudas-valor">${P.calculando}<`)) F("13 · en «Para afinar» la fila no dice «Calculando tu tope…»");
  // d · Con la página abajo del todo, el círculo no tapa nada: el final de la página deja al menos el alto del círculo y su margen.
  const pb = /\.mp-cuerpo\s*\{[^}]*padding:\s*[^;]*calc\((\d+)px/.exec(css);
  const fr = /\.mp-franco\s*\{[^}]*bottom:\s*calc\((\d+)px[^}]*height:\s*(\d+)px/.exec(css);
  if (!pb || !fr || Number(pb[1]) < Number(fr[1]) + Number(fr[2]) + 16) F(`12.d · el final de la página (${pb?.[1]} px) no deja libre el círculo (${fr ? Number(fr[1]) + Number(fr[2]) : "?"} px + 16)`);
}

/** BLOQUE 14 · LOS DOS AJUSTES DE LA C (aprobación de la parte C en vivo, 18-dic-2026). */
function runAjustesC(F: (m: string) => void): void {
  // 1 · Con una aprobada vigente la fila no se cambia (la manda el documento), y dice cómo se actualiza: «Si tu preaprobación cambió, sube
  //     la nueva.», con su acción, que abre la subida de Invierte con Franco.
  const mAp = pag({ pie_uf: 2000, preaprobado: "tengo" }, APROB);
  const hAp = dibujar(mAp, { abierta: "preaprobado" }), hSin = dibujar(pag(), { abierta: "preaprobado" }), hDicha = dibujar(pag({ preaprobado: "tengo" }), { abierta: "preaprobado" });
  if (hAp.includes('data-mi-perfil="dato-preaprobado-accion"')) F("14.1 · con una aprobada, la fila de la preaprobación ofrece «Cambiar»");
  if (!hAp.includes(`data-mi-perfil="dato-preaprobado-nueva">Si tu preaprobación cambió, sube la nueva.<`)) F("14.1 · con una aprobada, la fila no dice «Si tu preaprobación cambió, sube la nueva.»");
  if (!/<a [^>]*href="\/invierte\/preaprobacion\?subir=1"[^>]*data-mi-perfil="dato-preaprobado-subir">[^<]+<\/a>/.test(hAp)) F("14.1 · la línea de la aprobada no lleva su acción a la subida de la preaprobación");
  if (hSin.includes("dato-preaprobado-nueva") || hDicha.includes("dato-preaprobado-nueva") || !hSin.includes('data-mi-perfil="dato-preaprobado-accion"')) F("14.1 · sin aprobada, la fila perdió «Cambiar» o dice lo de la aprobada");
  // 2 · «Hoy hay N deptos que convienen…» cuenta el MISMO conjunto que abre «Ver los deptos que me alcanzan»: se cuenta con el filtro del
  //     mapa (portalDeUrl + pasaFiltros, solo los Comprar a su plazo) sobre la URL del botón, y la frase dice dónde.
  // La muestra suma uno que conviene fuera de sus comunas (Providencia), para que sus comunas y todo el mapa den cifras distintas.
  // Y uno en Ñuñoa, barato, que no conviene a su plazo: el mapa (solo=1) no lo muestra.
  const U14: Candidato[] = [
    ...U_PAG,
    cand(40, { id: "t4", comuna: "Providencia", precioUF: 2500, lat: -33.44, lng: -70.64 }),
    cand(41, { id: "t5", comuna: "Ñuñoa", precioUF: 2200, lat: -33.46, lng: -70.65, comprar: { 30: false, 25: false, 20: false, 15: false } }),
  ];
  const pag14 = (o: Record<string, unknown> = {}) => armarMiPerfil({ ...FILA_P, ...o }, { m: M, aprob: null, enRevision: false, universo: U14 });
  const delBoton = (m: MiPerfil) => {
    const f = portalDeUrl(new URLSearchParams(m.urlAlcanzan!.split("?")[1])).filtros;
    return U14.filter((c) => c.comprar[f.plazo as 30] && pasaFiltros({ id: c.id, comuna: c.comuna, lat: c.lat, lng: c.lng, m2: c.m2, dormitorios: c.dormitorios, precioUF: c.precioUF, flujo: null, alta: null } as unknown as PinMapa, f)).length;
  };
  const dentroTexto = (m: MiPerfil) => { const h = dibujar(m); const i = h.indexOf('data-mi-perfil="dentro">'); return i < 0 ? "" : h.slice(i + 24, h.indexOf("</p>", i)).replace(/<[^>]+>/g, ""); };
  const casos: Array<[string, MiPerfil, string]> = [
    ["sus comunas", pag14(), "en Ñuñoa, San Miguel y Estación Central"],
    ["comunas sin ninguno que convenga", pag14({ comunas: ["Las Condes"] }), "en todo Santiago"],
    ["donde convenga", pag14({ donde: "convenga", comunas: [] }), "en todo Santiago"],
    ["cerca del metro", pag14({ donde: "metro", comunas: [] }), "en todo Santiago"],
  ];
  for (const [nombre, m, donde] of casos) {
    if (m.estado.k !== "con_tope" || m.dentro == null) { F(`14.2 · ${nombre}: la muestra no tiene tope (no mide)`); continue; }
    const n = delBoton(m);
    if (n === 0 || m.dentro !== n) F(`14.2 · ${nombre}: la tarjeta dice ${m.dentro} y el botón abre ${n}`);
    // ⚠ ACTA 19-dic-2026 (lámina 23): la línea pasó a «Revisé N deptos. Te alcanzan y convienen M.» y ya no nombra dónde (`donde`
    //   queda para la URL del botón, que sigue abriendo sus comunas o todo Santiago). Sin el resumen de la noche, solo la segunda frase.
    void donde;
    const esperado = n === 1 ? "Te alcanza y conviene 1." : `Te alcanzan y convienen ${n.toLocaleString("es-CL")}.`;
    if (dentroTexto(m) !== esperado) F(`14.2 · ${nombre}: la tarjeta dice «${dentroTexto(m)}», no «${esperado}»`);
  }
  // Con sus comunas la cuenta es menor que la de todo el mapa (la muestra lo distingue: si no, el chequeo de arriba no mediría nada).
  const todo = U14.filter((c) => c.comprar[30] && c.precioUF <= Math.round(pag14().tope!.topeUF)).length;
  if (!(pag14().dentro! < todo)) F("14.2 · la muestra no distingue sus comunas de todo el mapa");
  // El redondeo: la URL lleva `ufMax` redondeado y el mapa filtra precio ≤ ufMax. Con un tope con decimales (una aprobada puede traerlos),
  // la cuenta cuenta lo mismo que el filtro del mapa sobre esa URL, por arriba y por abajo.
  for (const [tope, precio] of [[3000.4, 3000.2], [3000.6, 3000.8]] as const) {
    const u = [cand(50, { id: "r1", precioUF: precio })];
    const f = portalDeUrl(new URLSearchParams(urlLosQueAlcanzan(tope, 30).split("?")[1])).filtros;
    const mapa = u.filter((c) => pasaFiltros({ comuna: c.comuna, lat: c.lat, lng: c.lng, dormitorios: c.dormitorios, precioUF: c.precioUF, flujo: null, alta: null } as unknown as PinMapa, f)).length;
    if (dentroDelTope(u, tope, 30) !== mapa) F(`14.2 · con tope UF ${tope} y un depto de UF ${precio}, la tarjeta cuenta ${dentroDelTope(u, tope, 30)} y el mapa muestra ${mapa}`);
  }
  // La línea de la tarjeta cambió con la lámina 23 (19-dic-2026): «Revisé N deptos. Te alcanzan y convienen M.» (§18.8); M sigue siendo
  // este mismo conjunto.
}

/** BLOQUE 15 · LA PARTE D (paso 6, 18-dic-2026; lámina 22 y punto 12 de la aprobación de la FASE 0). */
function runCirculoD(F: (m: string) => void): void {
  // 15.1 · CirculoFranco salió de asesoria.tsx SIN CAMBIAR EL MAPA: con las props del mapa, el marcado es idéntico al de antes (el de
  //        antes, escrito acá tal como estaba en asesoria.tsx), y el mapa ya no lleva su propia copia ni su propio reloj.
  const estilo = { ["--as-abajo" as string]: "12px" };
  const antesFab = renderToStaticMarkup(createElement("button", { type: "button", className: "as-raiz as-fab ph-no-capture", onClick: () => {}, "aria-label": "Abrir", "data-asesoria": "fab", style: estilo }, createElement(MarcaF, { tamano: 28, color: "#FFFFFF" })));
  const ahoraFab = renderToStaticMarkup(createElement(BotonCirculo, { clase: "as-raiz as-fab ph-no-capture", etiqueta: "Abrir", onClick: () => {}, datos: { "data-asesoria": "fab" }, estilo, colorMarca: "#FFFFFF" }));
  const antesB = renderToStaticMarkup(createElement("button", { type: "button", className: "as-raiz as-burbuja ph-no-capture", onClick: () => {}, "data-asesoria": "burbuja", style: estilo }, createElement("span", { className: "as-burbuja-t" }, "Hola, ¿seguimos?")));
  const ahoraB = renderToStaticMarkup(createElement(BurbujaCirculo, { clase: "as-raiz as-burbuja ph-no-capture", onClick: () => {}, datos: { "data-asesoria": "burbuja" }, estilo, children: "Hola, ¿seguimos?" }));
  if (antesFab !== ahoraFab) F(`15.1 · el círculo del mapa cambió: «${ahoraFab.slice(0, 120)}»`);
  if (antesB !== ahoraB) F(`15.1 · la frase del mapa cambió: «${ahoraB.slice(0, 120)}»`);
  const ases = sinComentarios(leer("src/app/explorar/asesoria/asesoria.tsx"));
  if (!/<BotonCirculo clase="as-raiz as-fab ph-no-capture" etiqueta=\{MI_PERFIL_COPY\.abrirChat\} onClick=\{abrirCirculo\} datos=\{\{ "data-asesoria": "fab" \}\} estilo=\{\{ \["--as-abajo" as string\]: `\$\{abajo\}px` \}\} colorMarca="#FFFFFF" \/>/.test(ases)
    || !/<BurbujaCirculo clase="as-raiz as-burbuja ph-no-capture" onClick=\{abrirCirculo\} datos=\{\{ "data-asesoria": "burbuja" \}\}/.test(ases)) F("15.1 · el mapa no dibuja el círculo y la frase con CirculoFranco y sus props de siempre");
  if (/className="as-raiz as-(fab|burbuja)/.test(ases) || /setTimeout\(\(\) => setBurbuja\(null\)/.test(ases)) F("15.1 · el mapa sigue con su propia copia del círculo o de su reloj");
  if (!/useBurbujaCirculo\(textoBurbuja, plegadoAhora && !p\.tapado, invitaB \? \{ esperaMs: CIRCULO_INVITA_MS, claveUnaVez: CLAVE_INVITA \} : null\)/.test(ases)) F("15.1 · el reloj del mapa no es el de CirculoFranco con la invitación de siempre");
  const circ = sinComentarios(leer("src/components/chrome/CirculoFranco.tsx"));
  if (!/window\.setTimeout\(\(\) => setBurbuja\(null\), espera \+ CIRCULO_MS\)/.test(circ) || CIRCULO_MS !== 8000) F("15.1 · la frase ya no se recoge sola a los 8 segundos");

  // 15.2 · Las frases de la lámina 22, tal como están escritas.
  const lam: Record<TemaMiPerfil, string> = { pie: "¿Y si juntas más pie? Te digo cuánto cambia.", banco: "¿Qué vas a necesitar para el banco? Te lo cuento.", tres: "¿Te explico por qué estos tres?", plan: "¿Armamos un plan para llegar?" };
  for (const t of Object.keys(lam) as TemaMiPerfil[]) if (FRASE_BLOQUE[t] !== lam[t]) F(`15.2 · la frase de «${t}» no es la de la lámina`);

  // 15.3 · El mensaje de cada tema, con las cifras de la página (las mismas cuentas que la dibujan).
  const mC = pag(), mAp = pag({ pie_uf: 2000, preaprobado: "tengo" }, APROB), mCe = pag({ pie_uf: 420 }), mBol = pag({ tipo_renta: "boletas" });
  const tP = mensajeDeTema("pie", mC) ?? "";
  const conMas = pag({ pie_uf: 720 + MAS_PIE_UF });
  if (!mC.masPie || mC.masPie.topeUF !== conMas.tope?.topeUF || !(mC.masPie.topeUF > mC.tope!.topeUF)) F("15.3 · «con más pie» no es el tope de la misma cuenta con UF 100 más");
  const ufx = (n: number) => `UF\u00A0${n.toLocaleString("es-CL")}`;
  if (!tP.includes(`Hoy tienes ${ufx(720)} de pie y te alcanza para deptos de hasta ${ufx(mC.tope!.topeUF)}.`) || !tP.includes(`Con ${ufx(MAS_PIE_UF)} más de pie, llegarías hasta ${ufx(mC.masPie!.topeUF)}.`)) F(`15.3 · el tema del pie no dice las cifras: «${tP}»`);
  const tB = mensajeDeTema("banco", mC) ?? "", tBb = mensajeDeTema("banco", mBol) ?? "", tBa = mensajeDeTema("banco", mAp) ?? "";
  if (!tB.toLowerCase().includes(P.banco.texto("contrato").toLowerCase()) || !tBb.toLowerCase().includes(P.banco.texto("boletas").toLowerCase()) || !tB.includes("Antes de eso conviene la preaprobación")) F("15.3 · el tema del banco no dice los documentos de su tipo de renta");
  if (!tBa.includes("La preaprobación ya la tienes") || tBa.includes("conviene la preaprobación")) F("15.3 · con una aprobada, el tema del banco le pide la preaprobación");
  // Corrección de Fabrizio del 19-dic-2026: «Para el crédito vas a necesitar: …», no «el banco te va a pedir».
  if (!tB.startsWith("Para el crédito vas a necesitar: ") || !tBa.startsWith("Para el crédito vas a necesitar: ")) F(`15.3 · el tema del banco no empieza con «Para el crédito vas a necesitar:»: «${tB.slice(0, 60)}»`);
  const tT = mensajeDeTema("tres", mC) ?? "";
  if (!tT.startsWith("Los busqué en Ñuñoa, San Miguel y Estación Central, hasta") || mC.tres.some((x) => !tT.includes(tituloDeptoPerfil(x)))) F(`15.3 · el tema de los 3 no dice dónde buscó o no nombra a los 3: «${tT.slice(0, 140)}»`);
  if (!mC.tres.some((x) => x.porQue === "rinde") || !tT.includes("es el que mejor rinde de los que calzan")) F("15.3 · el tema de los 3 no dice por qué está el que mejor rinde");
  const tPl = mensajeDeTema("plan", mCe) ?? "";
  if (mCe.estado.k !== "no_alcanza" || !mCe.estado.desde || !mCe.estado.caminos.length) F("15.3 · la muestra «cerca» no tiene caminos (no mide)");
  else {
    if (!tPl.startsWith(`Los deptos que convienen parten en ${ufx(mCe.estado.desde.precioUF)}`)) F(`15.3 · el plan no dice desde cuánto parten: «${tPl}»`);
    for (const c of mCe.estado.caminos) if (!tPl.includes(`llegas a ${ufx(c.topeUF)}`)) F(`15.3 · el plan no dice hasta dónde llega el camino «${c.k}»`);
  }
  // Si con más pie el tope no subiera, no hay «cuánto cambia» (nunca un «no cambia» sin razón).
  if (mensajeDeTema("pie", { ...mC, masPie: { masUF: MAS_PIE_UF, topeUF: mC.tope!.topeUF } }) != null) F("15.3 · el tema del pie sale aunque más pie no cambie el tope");
  // Sin qué decir, sin frase: sin tope no hay «cuánto cambia» ni los 3; con tope no hay plan; sin caminos no hay plan.
  const mMed = pag({ renta_liquida_clp: null });
  if (mensajeDeTema("pie", mMed) != null || mensajeDeTema("tres", mMed) != null || mensajeDeTema("plan", mC) != null || mensajeDeTema("pie", mCe) != null) F("15.3 · un bloque sin cifras que decir tiene frase");
  for (const [n, x] of [["pie", tP], ["banco", tB], ["tres", tT], ["plan", tPl]] as const) {
    if (/UF 0\b|UF\u00A00\b|Lo que ve Franco|undefined|NaN|null/.test(x)) F(`15.3 · el tema «${n}» dice algo que no va: «${x.slice(0, 120)}»`);
    if (/\b(tenés|querés|podés|juntá|decime|contame|mirá)\b/i.test(x)) F(`15.3 · el tema «${n}» va con voseo`);
    if (/\b(pid(o|e|es|en|a|as|an|amos|ió|ieron|iendo)|ped(ir\w*|í|iste|imos|ido|ida|ía\w*))\b/i.test(x)) F(`15.3 · el tema «${n}» dice «pide» o «pedir»: «${x.slice(0, 120)}»`);
  }

  // 15.4 · En la página: los cuatro bloques marcados, la frase solo si su bloque tiene mensaje y nunca con una hoja abierta.
  const h = dibujar(mC);
  for (const b of ["pie", "banco", "tres"]) if (!h.includes(`data-bloque="${b}"`)) F(`15.4 · el bloque «${b}» no está marcado`);
  if (!dibujar(mCe).includes('data-bloque="plan"')) F("15.4 · la tarjeta de «no te alcanza» no está marcada");
  const conFrase = dibujar(mC, { frase: "pie" });
  if (!conFrase.includes(`data-mi-perfil="frase" data-tema="pie"><span class="as-burbuja-t">${FRASE_BLOQUE.pie}</span>`)) F("15.4 · la frase del tope no se dibuja junto al círculo");
  if (dibujar(mC, { frase: "pie", hoja: "pie" }).includes('data-mi-perfil="frase"') || dibujar(mC, { frase: "pie", hoja: "calculo" }).includes('data-mi-perfil="frase"')) F("15.4 · la frase aparece con una hoja abierta");
  if (dibujar(mC, { frase: "plan" }).includes('data-mi-perfil="frase"')) F("15.4 · sale una frase sin mensaje (el plan con tope)");
  if (!/<a class="mp-franco" href="\/explorar\?asesoria=abrir" aria-label="[^"]+" data-mi-perfil="franco">/.test(h)) F("15.4 · el círculo de Mi perfil dejó de abrir el chat donde quedó");
  const vista = sinComentarios(leer("src/app/explorar/perfil/vista-mi-perfil.tsx"));
  if (!/if \(o\.hoja\) \{ setTema\(null\); setMidiendo\(false\); return; \}/.test(vista) || !/return \{ tema: o\.hoja \? null : tema, midiendo \};/.test(vista)) F("15.4 · abrir una hoja no recoge la frase");
  if (!/!dichos\.current\.has\(t\)/.test(vista) || !/dichos\.current\.add\(tema\)/.test(vista)) F("15.4 · la frase de un bloque puede salir más de una vez por visita");
  if (!/!enVista\.current\.has\(tema\)\) setTema\(null\)/.test(vista)) F("15.4 · la frase no se recoge cuando su bloque sale de la vista");
  if (!/if \(tapaAlgo\(o\.burbuja\.current, o\.cuerpo\.current, sobreColumna\(\)\)\) \{/.test(vista) || !/\.mp-burbuja-caja\[data-midiendo\] \{ visibility: hidden; \}/.test(sinComentariosCss(leer("src/app/explorar/perfil/perfil.css")))) F("15.4 · la frase no se mide antes de mostrarse (puede tapar un texto o un botón)");

  // 15.6 · EN EL CELULAR (corrección de Fabrizio del 19-dic-2026, su opción b): la frase va sobre la columna y puede tapar filas de datos
  //        mientras dura, nunca un botón ni la tarjeta del tope; se recoge a los 8 s, al seguir bajando o al tocar fuera. En el computador,
  //        como estaba. (⚠ ACTA: 15.4 lee ahora `tapaAlgo(…, sobreColumna())`, la firma nueva.)
  const cssPerfil = sinComentariosCss(leer("src/app/explorar/perfil/perfil.css"));
  // ⚠ ACTA 19-dic-2026 (revisión de Claude, punto 5): en computador la frase ya no va en el margen de la columna sino a la izquierda del
  // círculo de la esquina (lo fija §18.12); «sobre la columna» sigue siendo bajo 1024 px, el ancho en que la página es una sola columna.
  if (MEDIA_FRASE_SOBRE_COLUMNA !== "(max-width: 1023px)") F("15.6 · «sobre la columna» no es bajo 1024 px, el ancho de la página en una columna");
  for (const x of ["a", "button:not(.mp-dato-cab)", "input", "select", "textarea", '[data-bloque="pie"]', '[data-bloque="plan"]']) if (!NO_TAPAR_CELULAR.split(", ").includes(x)) F(`15.6 · en el celular la frase puede tapar «${x}»`);
  // La fila de datos es un botón entero (FilaDato › .mp-dato-cab): la excepción tiene que apuntar a esa clase, la de la fila.
  if (!/<button type="button" className="mp-dato-cab" aria-expanded=\{abierta\} onClick=\{alTocar\}/.test(vista)) F("15.6 · la fila de datos ya no es .mp-dato-cab (la excepción del celular apunta a otra cosa)");
  if (/mp-dato-v|mp-tope-uf|mp-depto-p/.test(NO_TAPAR_CELULAR)) F("15.6 · en el celular la frase sigue sin poder tapar filas de datos");
  for (const x of [".mp-dato-v", ".mp-tope-uf", ".mp-depto-p", "button"]) if (!NO_TAPAR_COMPUTADOR.split(", ").includes(x)) F(`15.6 · en el computador cambió lo que no tapa («${x}»)`);
  if (!/for \(const el of Array\.from\(cuerpo\.querySelectorAll<HTMLElement>\(celular \? NO_TAPAR_CELULAR : NO_TAPAR_COMPUTADOR\)\)\)/.test(vista) || !/if \(celular\) return false;\s*const w = document\.createTreeWalker/.test(vista)) F("15.6 · tapaAlgo no usa la regla del celular (o sigue midiendo los textos con cifras)");
  if (!/const sobreColumna = \(\) => typeof window !== "undefined" && window\.matchMedia\(MEDIA_FRASE_SOBRE_COLUMNA\)\.matches;/.test(vista)) F("15.6 · «en el celular» no se mide con el ancho de la columna");
  if (BAJAR_RECOGE_PX > 48 || !recogeAlBajar(100, 100 + BAJAR_RECOGE_PX) || recogeAlBajar(100, 100 + BAJAR_RECOGE_PX - 1) || recogeAlBajar(100, 40)) F("15.6 · «al seguir bajando» no se cumple");
  const efCel = vista.match(/if \(!tema \|\| midiendo \|\| !sobreColumna\(\)\) return;[^]*?\}, \[tema, midiendo\]\);/)?.[0] ?? "";
  if (!efCel) F("15.6 · en el celular la frase no tiene su efecto de recogerse (al bajar o al tocar fuera)");
  else {
    if (!/const yAlSalir = window\.scrollY;/.test(efCel) || !/if \(recogeAlBajar\(yAlSalir, window\.scrollY\)\) setTema\(null\);/.test(efCel) || !/window\.addEventListener\("scroll", alBajar/.test(efCel)) F("15.6 · en el celular la frase no se recoge al seguir bajando");
    if (!/if \(!o\.burbuja\.current\?\.contains\(ev\.target as Node\)\) setTema\(null\);/.test(efCel) || !/document\.addEventListener\("pointerdown", alTocar, true\)/.test(efCel)) F("15.6 · en el celular la frase no se recoge al tocar fuera");
  }

  // 15.5 · El tema se abre sin modelo: la frase deja el mensaje en la pestaña (nunca en la dirección), el mapa lo toma una vez y Franco lo
  //        dice con decirLocal, sin pasar por el servidor.
  if (URL_TEMA !== `/explorar?asesoria=${PARAM_TEMA}` || /\d/.test(URL_TEMA)) F("15.5 · la dirección del tema lleva datos");
  if (!/if \(texto\) \{ try \{ window\.sessionStorage\.setItem\(CLAVE_TEMA, JSON\.stringify\(\{ tema, texto, at: Date\.now\(\) \}/.test(vista) || !/window\.location\.assign\(URL_TEMA\)/.test(vista)) F("15.5 · tocar la frase no deja el tema en la pestaña antes de abrir el mapa");
  if (!/tema = desde === PARAM_TEMA, abrir = desde === PARAM_ABRIR \|\| tema;/.test(ases) || !/temaRef\.current = tomarTema\(st, Date\.now\(\)\)\?\.texto \?\? null;/.test(ases)) F("15.5 · el mapa no abre la conversación con el tema guardado");
  const iT = ases.indexOf("if (!conversa || !cv.listo || cv.enviando || !temaRef.current) return;"), efT = iT < 0 ? "" : ases.slice(iT, ases.indexOf("}, [conversa", iT));
  if (!/cv\.decirLocal\(texto\);/.test(efT) || /cv\.enviar|fetch\(/.test(efT)) F("15.5 · el tema no lo dice Franco con la plantilla local (o pasa por el servidor)");
  const mem = (o: Record<string, string>) => ({ d: { ...o } as Record<string, string>, getItem(k: string) { return this.d[k] ?? null; }, removeItem(k: string) { delete this.d[k]; } });
  const s1 = mem({ [CLAVE_TEMA]: JSON.stringify({ tema: "pie", texto: "Hola", at: 1_000 }) });
  if (tomarTema(s1, 1_000 + 1_000)?.texto !== "Hola" || s1.getItem(CLAVE_TEMA) != null) F("15.5 · el tema vigente no se toma (o no se borra al tomarlo)");
  if (tomarTema(mem({ [CLAVE_TEMA]: JSON.stringify({ tema: "pie", texto: "Hola", at: 1_000 }) }), 1_000 + TEMA_VIGENTE_MS + 1) != null) F("15.5 · un tema viejo se dice igual");
  if (tomarTema(mem({ [CLAVE_TEMA]: "{roto" }), 5) != null || tomarTema(null, 5) != null) F("15.5 · un tema ilegible no da null");

  // 16 · PARTE F (19-dic-2026, decisión de Fabrizio): los campos de monto sin la franja del iPhone. Las tres medidas: (1) ningún <form>
  //      en Mi perfil: Enter y «↑» mandan a mano; (2) `transaction-amount` en los montos (la edad, apagado); (3) una sola constante con el
  //      chat (autollenado.ts), y ninguna palabra que invite a autollenar en el id, el name ni la etiqueta. La franja misma solo se ve en
  //      un iPhone: esto fija lo que la provoca, no la prueba.
  const vF = sinComentarios(leer("src/app/explorar/perfil/vista-mi-perfil.tsx"));
  if (/<form\b|onSubmit|type="submit"/.test(vF)) F("16 · Mi perfil vuelve a tener un <form> (o un submit)");
  const campoF = vF.slice(vF.indexOf("function CampoMonto("), vF.indexOf("const enRango"));
  if (!/name=\{`franco-\$\{id\}`\} \{\.\.\.\(id === "edad" \? EDAD_SIN_AUTOLLENADO : MONTO_SIN_AUTOLLENADO\)\}/.test(campoF) || /autoComplete=/.test(campoF)) F("16 · el campo de monto no lleva su name y las marcas compartidas (o pisa el autocomplete)");
  if (!/onKeyDown=\{\(ev\) => \{ if \(ev\.key === "Enter" && !ev\.nativeEvent\.isComposing\) \{ ev\.preventDefault\(\); alEnviar\(\); \} \}\}/.test(campoF)) F("16 · Enter no guarda en el campo de monto");
  if (!/<button type="button" className="as-enviar" data-negro="1" disabled=\{!enviar\.listo\} onClick=\{alEnviar\}/.test(campoF)) F("16 · «↑» no guarda a mano");
  // Cinco usos: deudas y edad comparten uno (HojaMontoAfinar), más renta2, aporte, renta y pie.
  const usosF = vF.match(/<CampoMonto [^]*?\/>/g) ?? [];
  // Cada uso guarda de verdad: `mandar` (la misma función que su botón) o una flecha que llama a `enviar` cuando está listo.
  if (usosF.length !== 5 || usosF.some((u) => !/alEnviar=\{(mandar|\(\) => \{ if \(listo[^}]*\) void enviar\()/.test(u))) F(`16 · un campo de monto no sabe guardar (${usosF.length} usos)`);
  for (const u of usosF) { const id = u.match(/id=\{?"?([a-z0-9]+|que)/)?.[1] ?? ""; if (PALABRAS_AUTOLLENADO.test(id)) F(`16 · el id «${id}» invita a autollenar`); }
  for (const t of [P.hojas.renta.campo, P.hojas.pie.campo, P.aporte.campo, P.afinar.deudas.campo, P.afinar.renta2.campo, P.afinar.edad.campo]) if (PALABRAS_AUTOLLENADO.test(t)) F(`16 · la etiqueta «${t}» invita a autollenar`);
  if (MONTO_SIN_AUTOLLENADO.autoComplete !== "transaction-amount" || EDAD_SIN_AUTOLLENADO.autoComplete !== "off" || SIN_AUTOLLENADO.autoComplete !== "off") F("16 · el autocomplete de los campos no es el acordado");
  for (const k of ["aria-autocomplete", "data-form-type", "data-lpignore", "data-1p-ignore"] as const) if (MONTO_SIN_AUTOLLENADO[k] !== SIN_AUTOLLENADO[k] || EDAD_SIN_AUTOLLENADO[k] !== SIN_AUTOLLENADO[k]) F(`16 · Mi perfil y el chat no comparten «${k}»`);
  if (SIN_AUTOLLENADO["data-form-type"] !== "other" || SIN_AUTOLLENADO["aria-autocomplete"] !== "none") F("16 · las marcas compartidas dejaron de decir «no es un formulario»");
  if (!/import \{ SIN_AUTOLLENADO \} from "@\/lib\/asesoria\/autollenado";/.test(leer("src/app/explorar/asesoria/conversacion.tsx")) || /export const SIN_AUTOLLENADO = /.test(leer("src/app/explorar/asesoria/conversacion.tsx"))) F("16 · el chat tiene su propia copia de las marcas");
  if (!PALABRAS_AUTOLLENADO.test("mp-campo-numero") || !PALABRAS_AUTOLLENADO.test("Tu dirección") || PALABRAS_AUTOLLENADO.test("Lo que recibes al mes")) F("16 · la lista de palabras no reconoce lo que debe");

  runAvisarAlcance(F);
}

/**
 * 17 · «AVÍSAME CUANDO ME ALCANCE» (paso 6, parte E, 19-dic-2026; respuestas de Fabrizio a la fase 0). Las reglas puras, el aviso inmediato
 * con la marca propia, los correos, la ruta, el cron y lo que se dibuja.
 */
function runAvisarAlcance(F: (m: string) => void) {
  const ahora = new Date("2026-12-19T12:00:00Z");
  const hace = (d: number) => new Date(ahora.getTime() - d * 864e5);
  // 1 · Dormitorios: todos.
  if (DORMS_TODOS.join(",") !== "0,1,2,3,4,5") F(`17.1 · los dormitorios del aviso no son todos (${DORMS_TODOS.join(",")})`);
  const fila = filaAvisoAlcance({ topeUF: 3412.6, comunas: ["Ñuñoa"], ahora });
  if (fila.precio_max_uf !== 3413 || fila.comunas.join() !== "Ñuñoa" || fila.dormitorios.join(",") !== "0,1,2,3,4,5" || fila.avisar_alcance_at !== ahora.toISOString() || fila.inmediato_baja_at !== null) F(`17.1 · la fila del aviso no lleva el tope, las comunas, todos los dormitorios y la marca (${JSON.stringify(fila)})`);
  // 3 · Nunca el horizonte, nunca `actualizado_at` (es el «desde» del «Ya» dicho a mano: tocarlo le renueva los 60 días).
  if ("horizonte_compra" in fila || "actualizado_at" in fila) F("17.3 · el aviso escribe el horizonte o actualizado_at");
  const ruta = sinComentarios(leer("src/app/api/asesoria/mi-perfil/route.ts"));
  if (/horizonte_compra|actualizado_at/.test(ruta)) F("17.3 · la ruta de Mi perfil escribe el horizonte o actualizado_at");
  // 2 · Sin comunas (metro, «donde convenga», ninguna o más de 8): «Elegir comunas para avisarte».
  const ocho = ["a", "b", "c", "d", "e", "f", "g", "h"];
  if (comunasParaAvisar({ donde: "comuna", comunas: ocho })?.length !== 8 || comunasParaAvisar({ donde: "comuna", comunas: [...ocho, "i"] }) !== null
    || comunasParaAvisar({ donde: "metro", comunas: ["a"] }) !== null || comunasParaAvisar({ donde: "convenga", comunas: ["a"] }) !== null || comunasParaAvisar({ donde: "comuna", comunas: [] }) !== null) F("17.2 · las comunas del aviso no son de 1 a 8");
  if (COMUNAS_AVISO.min !== 1 || COMUNAS_AVISO.max !== 8 || AVISO_COPY.lineaComunas !== "Para avisarte necesito de 1 a 8 comunas.") F("17.2 · la línea de las comunas no es la acordada");
  const dC = { donde: "comuna", comunas: ["Ñuñoa"] }, dM = { donde: "metro", comunas: [] as string[] };
  if (botonAviso({ topeUF: 3000, estado: "no", datos: dC })?.k !== "avisar" || botonAviso({ topeUF: 3000, estado: "no", datos: dM })?.k !== "comunas"
    || botonAviso({ topeUF: 3000, estado: "vencido", datos: dC })?.k !== "avisar" || botonAviso({ topeUF: 3000, estado: "activo", datos: dM })?.k !== "activo"
    || botonAviso({ topeUF: null, estado: "no", datos: dC }) !== null || botonAviso({ topeUF: 0, estado: "no", datos: dC }) !== null) F("17.2 · el botón del aviso no es el que corresponde");
  if (AVISO_COPY.avisar !== "Avísame cuando me alcance" || AVISO_COPY.comunas !== "Elegir comunas para avisarte" || AVISO_COPY.activo !== "Te aviso cuando entre uno" || AVISO_COPY.dejar !== "Dejar de recibirlos") F("17.2 · los textos del botón no son los acordados");
  // El estado del aviso desde perfil_busqueda.
  const iso = (d: Date) => d.toISOString();
  if (estadoAvisoAlcance({ avisarAlcanceAt: iso(hace(5)), inmediatoBajaAt: null, yaPreguntaAt: null }) !== "activo"
    || estadoAvisoAlcance({ avisarAlcanceAt: iso(hace(5)), inmediatoBajaAt: iso(hace(1)), yaPreguntaAt: null }) !== "no"
    || estadoAvisoAlcance({ avisarAlcanceAt: null, inmediatoBajaAt: null, yaPreguntaAt: null }) !== "no"
    || estadoAvisoAlcance({ avisarAlcanceAt: iso(hace(70)), inmediatoBajaAt: null, yaPreguntaAt: iso(hace(8)) }) !== "vencido"
    || estadoAvisoAlcance({ avisarAlcanceAt: iso(hace(2)), inmediatoBajaAt: null, yaPreguntaAt: iso(hace(8)) }) !== "activo") F("17 · el estado del aviso desde perfil_busqueda no es el que corresponde");
  // 7 · Quien pide el aviso y no tenía perfil de búsqueda NO entra al semanal (19-dic-2026, decisión de Fabrizio): la fila nace con su
  // MARCA PROPIA (`semanal_solo_aviso_at`, segunda vuelta del mismo día), que apaga solo el semanal; la baja general (`semanal_baja_at`)
  // no se toca, porque corta también el carrito, el pack, el anuncio y el correo del día. Quien ya tenía perfil de búsqueda, o ya recibía
  // el semanal por otra vía (un informe o el perfil de «Lo que sigue»), queda como estaba. «Dejar de recibirlos» no lo mete al semanal.
  const completa = { comunas: ["Ñuñoa"], dormitorios: [2], precio_max_uf: 3000, semanal_baja_at: null, semanal_solo_aviso_at: null };
  if (fueraDelSemanal({ previa: null, otraVia: false }) !== true) F("17.7 · sin perfil de búsqueda, el aviso lo mete al semanal");
  if (fueraDelSemanal({ previa: { ...completa, comunas: null }, otraVia: false }) !== true || fueraDelSemanal({ previa: { ...completa, precio_max_uf: null }, otraVia: false }) !== true || fueraDelSemanal({ previa: { ...completa, dormitorios: [] }, otraVia: false }) !== true)
    F("17.7 · una fila sin comunas, dormitorios o tope (no era un perfil de búsqueda) entra al semanal con el aviso");
  if (fueraDelSemanal({ previa: completa, otraVia: false }) !== false) F("17.7 · quien ya tenía perfil de búsqueda queda fuera de su semanal");
  if (fueraDelSemanal({ previa: null, otraVia: true }) !== false) F("17.7 · quien ya recibía el semanal por un informe queda fuera de él");
  if (fueraDelSemanal({ previa: { ...completa, comunas: null, semanal_baja_at: iso(hace(30)) }, otraVia: false }) !== false) F("17.7 · una baja anterior se reescribe con otra fecha");
  if (fueraDelSemanal({ previa: { ...completa, comunas: null, semanal_solo_aviso_at: iso(hace(30)) }, otraVia: false }) !== false) F("17.7 · la marca de solo el aviso se reescribe con otra fecha");
  const conBaja = filaAvisoAlcance({ topeUF: 3000, comunas: ["Ñuñoa"], ahora, fueraDelSemanal: true }) as Record<string, unknown>;
  if (conBaja.semanal_solo_aviso_at !== ahora.toISOString()) F("17.7 · la fila del aviso no lleva la marca de solo el aviso cuando corresponde");
  if ("semanal_baja_at" in conBaja) F("17.7 · la fila del aviso usa la baja general (corta también el carrito, el pack y el anuncio)");
  if ("semanal_solo_aviso_at" in (fila as Record<string, unknown>) || "semanal_baja_at" in (fila as Record<string, unknown>)) F("17.7 · la fila del aviso apaga el semanal sin que corresponda");
  if (!/fueraDelSemanal\(\{\s*previa[^]{0,600}filaAvisoAlcance\(\{[^}]*fueraDelSemanal/.test(ruta)) F("17.7 · la ruta no decide la baja del semanal con la fila previa antes de escribir el aviso");
  if (!/count: nInformes[^]{0,120}count: nLoQueSigue[^]{0,400}from\("perfil_busqueda"\)[^]{0,300}from\("analisis"\)[^]{0,300}from\("perfiles_inversion"\)/.test(ruta)
    || !/otraVia: \(nInformes \?\? 0\) \+ \(nLoQueSigue \?\? 0\) > 0/.test(ruta)) F("17.7 · la ruta no mira si ya recibía el semanal por un informe o por el perfil de «Lo que sigue»");
  const dejar = ruta.match(/if \(!pedido\.avisar\) \{[^]*?return NextResponse/)?.[0] ?? "";
  if (!dejar) F("17.7 · NO CORRIÓ: no encontré la rama de «Dejar de recibirlos»");
  else if (/semanal_baja_at|semanal_solo_aviso_at/.test(dejar)) F("17.7 · «Dejar de recibirlos» toca la baja o la marca del semanal");
  if (!/from\("perfil_busqueda"\)\.select\("comunas, dormitorios, precio_max_uf, semanal_baja_at, semanal_solo_aviso_at"\)/.test(ruta)
    || !/semanal_solo_aviso_at: previa\.semanal_solo_aviso_at as string \| null/.test(ruta)) F("17.7 · la ruta no lee la marca de solo el aviso de la fila previa");
  {
    // 7b · La marca apaga SOLO el semanal: la entrada al semanal por el perfil de búsqueda la filtra; los otros correos que leen la baja
    // general (el del día, el carrito, el pack, el anuncio de Invierte) no la miran.
    const sem = sinComentarios(leer("src/lib/guia/semanal-servidor.ts"));
    const fPS = sem.slice(sem.indexOf("export async function personasSemanal("), sem.indexOf("export async function cuentasDePruebaAlFinal("));
    if (!fPS) F("17.7 · NO CORRIÓ: no encontré personasSemanal");
    else if (!/\.not\("precio_max_uf", "is", null\)\.is\("semanal_baja_at", null\)\.is\("semanal_solo_aviso_at", null\)/.test(fPS)) F("17.7 · el semanal no deja fuera a quien entró solo por el aviso");
    for (const f of ["src/lib/correo-baja.ts", "src/lib/guia/del-dia-servidor.ts", "src/lib/invierte/anuncio.ts", "src/lib/guia/inmediato-servidor.ts"])
      if (/semanal_solo_aviso|semanalSoloAviso/.test(sinComentarios(leer(f)))) F(`17.7 · ${f} lee la marca de solo el aviso (la marca apaga solo el semanal)`);
    // /cuenta: el interruptor del semanal dice la verdad (apagado con la marca) y prenderlo la borra.
    const cta = sinComentarios(leer("src/app/cuenta/page.tsx")), cor = sinComentarios(leer("src/app/api/cuenta/correos/route.ts"));
    if (!/semanal: !pp\.semanalBajaAt && !pp\.semanalSoloAvisoAt/.test(cta)) F("17.7 · /cuenta muestra el semanal prendido a quien entró solo por el aviso");
    if (!/correo === "semanal" && body\.recibe \? \{ semanal_solo_aviso_at: null \} : \{\}/.test(cor)) F("17.7 · prender el semanal en /cuenta no borra la marca de solo el aviso");
    const pbs = sinComentarios(leer("src/lib/perfil-busqueda-servidor.ts"));
    if (!/semanalSoloAvisoAt: \(m\?\.semanal_solo_aviso_at as string \| null\) \?\? null/.test(pbs)) F("17.7 · el perfil de búsqueda no lee la marca de solo el aviso");
  }
  // 8 · Quien ya recibía el semanal: bajo «Te aviso cuando entre uno», «Tu correo semanal usa desde ahora este perfil.» (19-dic-2026,
  // decisión de Fabrizio). Solo con el aviso activo y el semanal vivo (ni la baja ni la marca de solo el aviso).
  if (AVISO_COPY.semanal !== "Tu correo semanal usa desde ahora este perfil.") F("17.8 · la línea del semanal no es la aprobada");
  if (semanalConEstePerfil({ estado: "activo", semanalBajaAt: null, semanalSoloAvisoAt: null }) !== true) F("17.8 · a quien recibía el semanal no le dice que usa este perfil");
  if (semanalConEstePerfil({ estado: "activo", semanalBajaAt: null, semanalSoloAvisoAt: iso(hace(1)) }) !== false) F("17.8 · a quien entró solo por el aviso le dice lo del semanal");
  if (semanalConEstePerfil({ estado: "activo", semanalBajaAt: iso(hace(9)), semanalSoloAvisoAt: null }) !== false) F("17.8 · a quien se dio de baja del semanal le dice lo del semanal");
  if (semanalConEstePerfil({ estado: "no", semanalBajaAt: null, semanalSoloAvisoAt: null }) !== false || semanalConEstePerfil({ estado: "vencido", semanalBajaAt: null, semanalSoloAvisoAt: null }) !== false) F("17.8 · sin el aviso activo dice lo del semanal");
  {
    const srvMP = sinComentarios(leer("src/lib/asesoria/mi-perfil-servidor.ts"));
    if (!/avisoSemanal: semanalConEstePerfil\(\{ estado, semanalBajaAt: \(r\?\.semanal_baja_at as string \| null\) \?\? null, semanalSoloAvisoAt: \(r\?\.semanal_solo_aviso_at as string \| null\) \?\? null \}\)/.test(srvMP)) F("17.8 · el servidor de Mi perfil no calcula la línea del semanal desde la fila");
  }
  // 3 y 6 · La marca vale como un «Ya» para los avisos, sin el horizonte, y vence a los 60 días con la misma pregunta.
  const base = { horizonte: null, yaDesde: null, ultimaCompra: null, preguntaAt: null, bajaAt: null, ahora };
  if (estadoYa({ ...base, alcanceDesde: hace(10) }) !== "vigente") F("17.3 · la marca no le corre los avisos sin el «Ya»");
  if (estadoYa({ ...base }) !== "no") F("17.3 · sin «Ya» ni marca igual le corren");
  if (estadoYa({ ...base, alcanceDesde: hace(DIAS_VENCE_YA) }) !== "preguntar") F("17.6 · la marca no vence a los 60 días");
  if (estadoYa({ ...base, alcanceDesde: hace(DIAS_VENCE_YA + 5), preguntaAt: hace(3) }) !== "vencido") F("17.6 · preguntado y sin responder, igual le corren");
  if (estadoYa({ ...base, alcanceDesde: hace(10), bajaAt: hace(1) }) !== "no") F("17 · con la baja de los avisos igual le corren por la marca");
  if (estadoYa({ ...base, horizonte: "ya", yaDesde: hace(DIAS_VENCE_YA + 1), alcanceDesde: hace(3) }) !== "vigente") F("17.3 · un «Ya» viejo le gana a la marca reciente");
  if (estadoYa({ ...base, horizonte: "ya", yaDesde: hace(10) }) !== "vigente" || estadoYa({ ...base, horizonte: "meses", yaDesde: hace(10) }) !== "no") F("17 · el «Ya» de siempre cambió");
  if (desdeDelAviso({ horizonte: "ya", yaDesde: hace(20), alcanceDesde: hace(3) })?.getTime() !== hace(3).getTime()) F("17 · el aviso no corre desde el más reciente");
  if (motivoDelAviso({ horizonte: "ya", yaDesde: hace(20), alcanceDesde: hace(3) }) !== "alcance" || motivoDelAviso({ horizonte: "ya", yaDesde: hace(2), alcanceDesde: hace(3) }) !== "ya" || motivoDelAviso({ horizonte: null, yaDesde: null, alcanceDesde: hace(3) }) !== "alcance") F("17 · el correo no dice el motivo que corresponde");
  // El correo dice por qué llega: el asunto y la primera línea (después del saludo).
  const datos = { nombre: "Camila", busca: "en Ñuñoa", piePct: 20, plazoAnios: 30, deptos: [], saldo: 1, urlBoton: "x", urlComprar: "y", urlBaja: "z" } as unknown as Parameters<typeof correoInmediato>[0];
  const cA = correoInmediato({ ...datos, motivo: "alcance" }), cY = correoInmediato(datos);
  const textoC = (h: string) => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  if (cA.subject !== "Entró un depto que te alcanza" || INMEDIATO.alcance.primera !== "Me pediste que te avisara cuando entrara un depto que convenga dentro de tu tope.") F("17 · el asunto o la primera línea del correo no son los de Fabrizio");
  if (!/Hola, Camila: Me pediste que te avisara cuando entrara un depto que convenga dentro de tu tope\./.test(textoC(cA.html))) F("17 · la primera línea del correo no va primero, después del saludo");
  if (cY.subject !== INMEDIATO.asunto || /Me pediste/.test(cY.html)) F("17 · el correo del «Ya» cambió");
  if (!correoPreguntaYa({ nombre: null, urlRespuesta: () => "u", motivo: "alcance" }).html.includes(INMEDIATO.alcance.preguntaCuerpo) || correoPreguntaYa({ nombre: null, urlRespuesta: () => "u" }).html.includes(INMEDIATO.alcance.preguntaCuerpo)) F("17.6 · la pregunta de los 60 días no recuerda el «Avísame»");
  // 4 · El tope sigue a Mi perfil mientras el aviso esté activo; sin tope no se toca el que había.
  const act = actualizacionAvisoAlcance({ estado: "activo", topeUF: 2890.4, datos: dC });
  if (act?.precio_max_uf !== 2890 || act.comunas?.join() !== "Ñuñoa") F("17.4 · el guardado no actualiza el tope del aviso");
  if (actualizacionAvisoAlcance({ estado: "no", topeUF: 2890, datos: dC }) !== null || actualizacionAvisoAlcance({ estado: "vencido", topeUF: 2890, datos: dC }) !== null) F("17.4 · el guardado toca un aviso que no está activo");
  const sinT = actualizacionAvisoAlcance({ estado: "activo", topeUF: null, datos: dM });
  if (sinT !== null) F("17.4 · sin tope ni comunas, el guardado escribe algo");
  if (!/await actualizarAvisoAlcance\(admin, user\.id\);\s*return NextResponse\.json\(\{ ok: true \}/.test(ruta)) F("17.4 · el guardado de Mi perfil no actualiza el tope del aviso");
  // La ruta: { avisar } validado; sin comunas o sin tope, 409; true escribe la fila; false borra la marca.
  if (JSON.stringify(pedidoMiPerfil({ avisar: true })) !== '{"avisar":true}' || JSON.stringify(pedidoMiPerfil({ avisar: false })) !== '{"avisar":false}' || pedidoMiPerfil({ avisar: "si" }) !== null) F("17 · el pedido del aviso no se valida");
  if (!/if \(!comunas\) return NextResponse\.json\(\{ error: "comunas" \}, \{ status: 409 \}\);/.test(ruta) || !/if \(tope == null\) return NextResponse\.json\(\{ error: "sin-tope" \}, \{ status: 409 \}\);/.test(ruta)) F("17 · la ruta pide el aviso sin comunas o sin tope");
  if (!/\.upsert\(\{ user_id: user\.id, \.\.\.filaAvisoAlcance\(\{ topeUF: tope, comunas, ahora, fueraDelSemanal: fuera \}\) \}, \{ onConflict: "user_id" \}\)/.test(ruta) || !/\.update\(\{ avisar_alcance_at: null \}\)\.eq\("user_id", user\.id\)/.test(ruta)) F("17 · «Avísame» o «Dejar de recibirlos» no escriben lo que corresponde");
  // 5 · El cron mira además a quien pidió el aviso, con las cuentas de prueba al final; y el aviso lee la marca.
  const cron = sinComentarios(leer("src/app/api/cron/aviso-inmediato/route.ts")), srv = sinComentarios(leer("src/lib/guia/inmediato-servidor.ts"));
  if (!/const personas = await personasInmediato\(admin, await personasSemanal\(admin\)\);/.test(cron)) F("17.5 · el cron no mira a quien pidió el aviso");
  const fPI = srv.slice(srv.indexOf("export async function personasInmediato("), srv.indexOf("export const rutaSueltoInmediato"));
  if (!/\.not\("avisar_alcance_at", "is", null\)\.is\("inmediato_baja_at", null\)/.test(fPI) || !/return cuentasDePruebaAlFinal\(admin, \[\.\.\.delSemanal\.map\(\(p\) => p\.userId\), \.\.\.extra\]\);/.test(fPI)) F("17.5 · las personas del aviso no van con las de prueba al final");
  if (!/alcanceDesde: fecha\(lp\.avisarAlcanceAt\)/.test(srv) || !/correoInmediato\(\{\s*motivo,/.test(srv) || !/preguntar\(admin, userId, desde, sitio, motivo\)/.test(srv)) F("17 · el aviso del día no lee la marca o no dice el motivo");
  // «Quiero comprar ya» lo renueva; las otras respuestas lo dejan.
  const hz = sinComentarios(leer("src/app/api/inmediato/horizonte/route.ts"));
  if (!/\.update\(\{ avisar_alcance_at: h === "ya" \? new Date\(\)\.toISOString\(\) : null \}\)\s*\.eq\("user_id", userId\)\.not\("avisar_alcance_at", "is", null\)/.test(hz)) F("17.6 · la respuesta a la pregunta no renueva ni deja el aviso");
  // Lo que se dibuja: los tres estados del botón y la hoja con su línea.
  const cerca = pag({ pie_uf: 420 });
  if (cerca.estado.k !== "no_alcanza") F("17 · el caso «cerca» dejó de ser sin alcance");
  const hAs = dibujar({ ...cerca, aviso: "activo", avisoSemanal: true });
  if (!new RegExp(`data-mi-perfil="aviso-activo">${AVISO_COPY.activo}</p><p class="mp-aviso-semanal" data-mi-perfil="aviso-semanal">${AVISO_COPY.semanal}</p><button type="button" class="mp-aviso-dejar"`).test(hAs)) F("17.8 · activo y con semanal, la línea no va bajo «Te aviso cuando entre uno»");
  if (/aviso-semanal/.test(dibujar({ ...cerca, aviso: "activo" })) || /aviso-semanal/.test(dibujar({ ...cerca, avisoSemanal: true }))) F("17.8 · la línea del semanal sale sin el aviso activo o sin el semanal");
  const hAv = dibujar(cerca), hAc = dibujar({ ...cerca, aviso: "activo" }), hCo = dibujar(pag({ pie_uf: 420, donde: "metro", comunas: [] }));
  if (!new RegExp(`<button type="button" class="mp-principal" data-mi-perfil="avisar">${AVISO_COPY.avisar}</button>`).test(hAv)) F("17 · sin alcance no se dibuja «Avísame cuando me alcance»");
  if (!new RegExp(`<p class="mp-principal" data-quieto="1" role="status" data-mi-perfil="aviso-activo">${AVISO_COPY.activo}</p><button type="button" class="mp-aviso-dejar" data-mi-perfil="aviso-dejar">${AVISO_COPY.dejar}</button>`).test(hAc) || /data-mi-perfil="avisar"/.test(hAc)) F("17 · activo, el botón no queda «Te aviso cuando entre uno», sin acción, con «Dejar de recibirlos»");
  if (!new RegExp(`<button type="button" class="mp-principal" data-mi-perfil="avisar-comunas">${AVISO_COPY.comunas}</button>`).test(hCo)) F("17.2 · sin comunas no se dibuja «Elegir comunas para avisarte»");
  const iAv = hAv.indexOf('data-mi-perfil="avisar"'), iCam = hAv.indexOf('data-mi-perfil="caminos"');
  if (iCam >= 0 && iAv > iCam) F("17 · «Avísame» va después de «Qué te falta»");
  const hHo = dibujar(pag({ pie_uf: 420, donde: "metro", comunas: [] }), { hoja: "donde-avisar" });
  if (!new RegExp(`data-mi-perfil="donde-avisar">${AVISO_COPY.lineaComunas}</p>`).test(hHo) || dibujar(cerca, { hoja: "donde" }).includes('data-mi-perfil="donde-avisar"')) F("17.2 · la hoja de «Dónde buscas» no lleva la línea solo cuando abre desde el aviso");
  const vistaE = sinComentarios(leer("src/app/explorar/perfil/vista-mi-perfil.tsx"));
  if (!/const demasiadas = !!paraAvisar && sel\.length > COMUNAS_AVISO\.max;/.test(vistaE) || !/disabled=\{!sel\.length \|\| demasiadas \|\| enviando\}/.test(vistaE)) F("17.2 · desde el aviso la hoja guarda más de 8 comunas");
  if (!/onClick=\{\(\) => void enviar\(\{ avisar: true \}\)\}/.test(vistaE) || !/onClick=\{\(\) => void enviar\(\{ avisar: false \}\)\}/.test(vistaE) || !/alElegirComunas=\{\(\) => setHoja\("donde-avisar"\)\}/.test(vistaE)) F("17 · los botones del aviso no hacen lo que dicen");
  const srvMP = sinComentarios(leer("src/lib/asesoria/mi-perfil-servidor.ts"));
  if (!/rindeMaxTres \}\), \.\.\.aviso \};/.test(srvMP)) F("17 · la página no recibe el estado del aviso");
}

export async function runMiPerfilTier(): Promise<{ hard: number }> {
  console.log("\n─── TIER MI-PERFIL (Mi perfil de inversión: la misma cifra que el mapa y Franco, a medias, el aporte, un botón negro, las cuentas · 0 tokens) ───");
  const fallas: string[] = [];
  try {
    runMiPerfil((m) => fallas.push(m));
  } catch (e) {
    fallas.push(`el tier se cayó: ${(e as Error).message}`);
  }
  for (const f of fallas) console.log(`  ✗ ${f}`);
  console.log(fallas.length ? `  ${fallas.length} falla(s) dura(s)` : "  ✓ MI-PERFIL en orden");
  return { hard: fallas.length };
}

if (process.argv[1]?.endsWith("mi-perfil-catch-test.ts")) {
  void runMiPerfilTier().then((r) => process.exit(r.hard ? 1 : 0));
}
