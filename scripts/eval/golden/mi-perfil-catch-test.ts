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
  APORTE_MAX_CLP, MAS_PIE_UF, MIN_EJEMPLO, cuentasDelTope, dentroDelTope, mejoras, noConvieneHoy, pedidoMiPerfil, pendientesSinAporte,
  tipoPerfilVisible, topeDeConversacion, tresQueCalzan, urlLosQueAlcanzan,
} from "../../../src/lib/asesoria/mi-perfil-cuentas";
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
import { estadoInicial } from "../../../src/lib/franco-conversa/base/estado";
import { calcularTope } from "../../../src/lib/franco-conversa/base/tope";
import { cuota, CAMINOS, CAMINO_DE_HOY } from "../../../src/lib/tope/regla";
import { runMiPerfilEstado } from "./mi-perfil-estado-catch-test";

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

const SIN_AFINAR: MiPerfil["afinar"] = { deudas: { valor: null, efecto: null }, renta2: { valor: null, efecto: null }, edad: { valor: null, supuesta: null, efecto: null } };
function muestra(o: Partial<MiPerfil> = {}): MiPerfil {
  const tope = cuentasDelTope({ rentaCLP: 3_000_000, tipoRenta: "contrato", pieUF: 720, edad: 37 }, 3010, M);
  return {
    estado: "con_tope", tope, aprobada: false, dentro: 214, urlAlcanzan: urlLosQueAlcanzan(3010, 30), aporte: null, tipoRenta: "contrato",
    rentaCLP: 3_000_000, pieUF: 720, preaprobado: "no", tasaPct: M.tasaPct, tipoPerfil: null,
    tres: [{ id: "t1", comuna: "Ñuñoa", lugar: "Av. Grecia", dormitorios: 2, banos: 2, m2: 54, precioUF: 2900, flujo: -95_000 }],
    noConviene: [{ k: "caro", precioUF: 4000, poneCLP: 280_000, aporte: null, topeUF: 3010 }, { k: "rinde", dormitorios: 1, comuna: "Las Condes", rindePct: 3.6 }],
    mejoras: [{ k: "pie", masUF: 100, deptos: 40, topeUF: 3090 }, { k: "preaprobacion" }],
    afinar: SIN_AFINAR,
    ...o,
  };
}
const dibujar = (m: MiPerfil) => renderToStaticMarkup(createElement(VistaMiPerfil, { m }));

/** BLOQUE 8 · AFINAR (paso 5). Las filas de muestra son las de /dev/mi-perfil: renta $3.000.000 con contrato; con UF 720 de pie lo limita
 *  el pie (las deudas no lo mueven), con UF 2.000 lo limita la renta (las deudas lo bajan, la segunda renta lo sube, 54 años lo acortan). */
function runAprobacion(F: (m: string) => void): void {
  // Punto 3: el rótulo de los documentos.
  if (P.banco !== "Lo que vas a necesitar para el banco") F("9 · el rótulo de los documentos no es «Lo que vas a necesitar para el banco»");
  if (!dibujar(muestra()).includes(P.banco)) F("9 · la página no dibuja el rótulo de los documentos");
  // Punto 4: el saludo usa el tope de HOY, el de Mi perfil: la ruta lo recalcula con topeDeHoy, y topeDeHoy usa la MISMA cuenta.
  const rutaConv = sinComentarios(leer("src/app/api/asesoria/conversacion/route.ts"));
  if (!/const rmHoy = toca && user && rm\?\.tope \? \{ \.\.\.rm, tope: await topeDeHoy\(admin, user\.id\) \} : rm;/.test(rutaConv) || !/const retomar = toca \? fraseRetomarMapa\(rmHoy\) : null;/.test(rutaConv)) F("9 · el saludo del chat no usa el tope de hoy");
  const srv = sinComentarios(leer("src/lib/asesoria/mi-perfil-servidor.ts"));
  const iHoy = srv.indexOf("export async function topeDeHoy("), cuerpoHoy = iHoy < 0 ? "" : srv.slice(iHoy, srv.indexOf("\n}\n", iHoy));
  if (!/cuentaDelTope\(f as Record<string, unknown>, cfg, pre\)\.topeUF/.test(cuerpoHoy) || !/const \{ m, pt, aprob, topeDe, topeCon, topeUF \} = cuentaDelTope\(fila, cfg, pre\);/.test(srv) || (srv.match(/topeConAprobada\(/g) ?? []).length !== 1) F("9 · el saludo y Mi perfil no calculan el tope con la misma cuenta");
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
  if (A.efecto({ k: "baja", topeUF: 5280, desdeUF: 5520 }) !== "Tu tope baja de UF 5.520 a UF 5.280" || A.efecto({ k: "sube", topeUF: 6940, desdeUF: 5520 }) !== "Tu tope sube de UF 5.520 a UF 6.940" || A.efecto({ k: "igual", topeUF: 3000, desdeUF: 3000 }) !== "Tu tope no cambia") F("8 · el efecto no dice «Tu tope baja/sube de UF X a UF Y» o «Tu tope no cambia»");
  // ⚠ ACTA 15-dic-2026 (punto 2): «no te alcanza para un crédito», no «el banco no te presta».
  if (A.efecto({ k: "cero", topeUF: 0, desdeUF: 3100 }) !== "Con esto, hoy no te alcanza para un crédito" || efectoDe(0, 3100)?.k !== "cero" || efectoDe(0, 0) !== null) F("8 · las deudas que dejan el tope en cero no lo dicen");
  // Con el tope en cero por las deudas, la página no dice «Todavía no sé» (revisión con sesión del 15-dic-2026).
  if (!/if \(topeUF != null && topeUF <= 0 && base\.afinar\.deudas\.efecto\?\.k === "cero"\) return \{ \.\.\.base, estado: "sin_credito"/.test(sinComentarios(leer("src/lib/asesoria/mi-perfil-servidor.ts")))) F("8 · con el tope en cero por las deudas la página no tiene su estado");
  const hc = dibujar(muestra({ estado: "sin_credito", tope: null, dentro: null, urlAlcanzan: null, tres: [], noConviene: [], mejoras: [] }));
  if (!hc.includes(P.sinCredito.t) || hc.includes(P.sinTope.t) || (hc.match(/class="mp-principal"/g) ?? []).length !== 1) F("8 · con el tope en cero por las deudas la página dice que no sabe (o pierde su botón)");
  // Punto 2 de la aprobación (15-dic-2026): el título y el botón negro, que abre la hoja de deudas.
  if (P.sinCredito.t !== "Con tus deudas de hoy, no te alcanza para un crédito" || P.sinCredito.boton !== "Revisar mis deudas") F("9 · sin crédito el título o el botón no son los aprobados");
  if (!/<button type="button" class="mp-principal" data-mi-perfil="revisar-deudas">Revisar mis deudas<\/button>/.test(hc) || hc.includes('data-mi-perfil="contarle"')) F("9 · sin crédito el botón negro no es «Revisar mis deudas»");
  if (!/m\.estado === "sin_credito"\s*\? <button type="button" className="mp-principal" onClick=\{\(\) => setHoja\("deudas"\)\} data-mi-perfil="revisar-deudas">\{P\.sinCredito\.boton\}<\/button>/.test(vista)) F("9 · «Revisar mis deudas» no abre la hoja de deudas");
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
  // Lo que se dibuja: tres tarjetas con el valor y el efecto, la nota, y sigue un solo botón negro.
  const conDeudas = muestra({ afinar: af({ ...FILA, pie_uf: 2000, otras_cuotas_clp: 500_000, tope_supuestos: conEdad(37) }) });
  const hs = dibujar(conDeudas), h0 = dibujar(muestra());
  for (const c of hs.matchAll(/class="([^"]+)"/g)) for (const x of c[1].split(/\s+/)) if (x) clases.add(x);
  if ((h0.match(/data-mi-perfil="afinar-(deudas|renta2|edad)"/g) ?? []).length !== 3 || !h0.includes(A.k) || !h0.includes(A.nota)) F("8 · no se dibujan las tres tarjetas, el rótulo y la nota");
  if ((h0.match(/class="mp-afinar"/g) ?? []).length !== 3) F("8 · no son tres tarjetas (la antigüedad laboral queda fuera: ninguna regla la usa)");
  if (!h0.includes(`data-mi-perfil="afinar-deudas-linea">${A.deudas.antes}<`) || !h0.includes(`data-mi-perfil="afinar-edad-linea">${A.edad.antes}<`)) F("8 · sin afinar la línea no es la de antes de responder");
  const bajaA = conDeudas.afinar.deudas.efecto!.topeUF.toLocaleString("es-CL");
  const desdeA = conDeudas.afinar.deudas.efecto!.desdeUF.toLocaleString("es-CL");
  if (!hs.includes(`<b>${A.deudas.tV(500_000)}</b>`) || !hs.includes(`data-mi-perfil="afinar-deudas-linea">Tu tope baja de UF ${desdeA} a UF ${bajaA}<`) || !hs.includes(`data-mi-perfil="afinar-edad-linea">Tu tope no cambia<`)) F("8 · con deudas afinadas la tarjeta no dice el monto y el efecto");
  if ((hs.match(/class="mp-principal"/g) ?? []).length !== 1) F("8 · con Afinar hay más de un botón negro");
  if (!dibujar(muestra({ afinar: af({ ...FILA, rango_edad: "40_49" }) })).includes(`data-mi-perfil="afinar-edad-linea">${A.edad.supuesta(49)}<`)) F("8 · con solo el rango la tarjeta no dice la edad supuesta");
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
  if (!/const enCurso = useRef\(false\);/.test(ug) || !/if \(enCurso\.current\) return;\s*enCurso\.current = true;/.test(ug) || !/router\.refresh\(\);/.test(ug)) F("8 · guardar desde una hoja no tiene candado o no vuelve a pedir la página");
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
  const copy = JSON.stringify(A) + [A.efecto, A.deudas.tV, A.renta2.tV, A.edad.tV, A.edad.supuesta].map(String).join(" ");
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
  if (!/const pt = perfilTopeSembrado\(fila\);/.test(serv) || !/const topeCon = \(pieUF: number\): number \| null => topeDe\(\{ \.\.\.pt, pieUF \}\);/.test(serv) || !/const topeUF = pt\.pieUF == null \|\| pt\.pieUF === 0 \? null : topeCon\(pt\.pieUF\);/.test(serv)) F("1 · la página no calcula el tope en vivo con lo que la conversación sembraría");
  if (!/const aprob = aprobadaVigente\(pre\.doc, hoyChile\(\)\);/.test(serv) || !/const topeDe = \(p: PerfilTope\): number \| null => \(aprob \? topeConAprobada\(perfilParaAprobada\(p\), aprob, m\) : topeDeConversacion\(p, m\)\);/.test(serv)) F("1 · con una preaprobación vigente la página no usa topeConAprobada");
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
  if (!/urlAlcanzan: urlLosQueAlcanzan\(topeUF, tope\.plazo, comunas\)/.test(serv)) F("1 · el servidor no le pasa las comunas del perfil al botón");

  // ── 2 · ENTRA A MEDIAS ──
  if (/tipo_perfil/.test(serv)) F("2 · la página todavía exige el tipo de perfil");
  if (!/from\("inv_perfiles"\)\.select\("user_id"\)\.eq\("user_id", userId\)\.maybeSingle\(\);\s*return !!data;/.test(serv)) F("2 · tienePerfilInversion no es «tiene una fila»");
  if (!/if \(!f\) return null;/.test(serv)) F("2 · sin fila la página no vuelve al mapa");
  const pag = sinComentarios(leer("src/app/explorar/perfil/page.tsx"));
  if (!/if \(!user\) redirect\("\/explorar"\);/.test(pag) || !/if \(!m\) redirect\("\/explorar"\);/.test(pag)) F("2 · la página no vuelve al mapa sin cuenta o sin perfil");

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
  if (!/if \(!f\) return NextResponse\.json\(\{ error: "sin-perfil" \}, \{ status: 404 \}\);/.test(ruta) || /upsert|insert\(/.test(ruta)) F("3 · la ruta puede crear una fila");
  // Un doble clic no manda dos pedidos: el candado es una ref, no el estado (revisión con sesión del 15-dic-2026: salían dos POST).
  for (const hoja of ["HojaAporte", "HojaDatos"]) {
    const cuerpo = vista.slice(vista.indexOf(`function ${hoja}(`), vista.indexOf("\nfunction ", vista.indexOf(`function ${hoja}(`) + 10));
    if (!/const enCurso = useRef\(false\);/.test(cuerpo) || !/\|\| enCurso\.current\) return;\s*enCurso\.current = true;/.test(cuerpo)) F(`3 · ${hoja}: un doble clic manda dos pedidos`);
  }
  if (!/inputMode="numeric"/.test(vista) || !/formatearMiles\(/.test(vista) || !/numeroDelCampo\(valor\)/.test(vista) || !/className="as-campo-monto"/.test(vista)) F("3 · el aporte no usa el campo de monto del chat");

  // ── 4 · LO QUE SE DIBUJA ──
  const casos: Array<[string, MiPerfil]> = [
    ["a medias", muestra()],
    ["completo", muestra({ aporte: 110_000, tipoPerfil: "primer_paso" })],
    ["con preaprobación", muestra({ aporte: 110_000, aprobada: true, preaprobado: "tengo", mejoras: [], tipoPerfil: "rentista" })],
    ["sin deptos", muestra({ tres: [], dentro: 0, noConviene: [] })],
    ["sin tope", muestra({ estado: "sin_tope", tope: null, dentro: null, urlAlcanzan: null, tres: [], noConviene: [], mejoras: [] })],
    ["sin pie", muestra({ estado: "sin_pie", tope: null, dentro: null, urlAlcanzan: null, pieUF: 0, tres: [], noConviene: [], mejoras: [] })],
  ];
  const clasesUsadas = new Set<string>();
  for (const [nombre, m] of casos) {
    const h = dibujar(m);
    const negros = (h.match(/class="mp-principal"/g) ?? []).length;
    if (negros !== 1) F(`4 · ${nombre}: ${negros} botones negros`);
    if (!new RegExp(`data-mi-perfil="franco"[^>]*href="${URL_ABRIR_CHAT.replace(/[?]/g, "\\?")}"|href="${URL_ABRIR_CHAT.replace(/[?]/g, "\\?")}"[^>]*data-mi-perfil="franco"`).test(h)) F(`4 · ${nombre}: sin el círculo de Franco`);
    const texto = h.replace(/<[^>]+>/g, " ");
    // «Afinar mi perfil» ya no se prohíbe (paso 5, 15-dic-2026: decisión de Fabrizio, lámina 16b); lo vigila el bloque 8.
    if (/\bpide\b|cap rate|Cap rate|lupa|Lupa|Avísame|plazo más corto|plazo corto|codeudor/i.test(texto)) F(`4 · ${nombre}: dice «pide», «cap rate», la lupa, «Avísame», el plazo corto o «codeudor»`);
    // Corrección 1: todo monto en pesos que se dibuja va a miles (las muestras escriben el aporte y la renta ya redondos).
    for (const x of texto.matchAll(/\$\s?([\d.]+)/g)) if (!/\.000$/.test(x[1])) F(`4 · ${nombre}: un monto en pesos no va a miles ($${x[1]})`);
    // Corrección 5: el chip y su frase, solo cuando la muestra trae el tipo de perfil.
    const tp = m.tipoPerfil;
    if (tp ? !h.includes(`data-mi-perfil="tipo-perfil">${P.tipoPerfil[tp].chip}<`) || !h.includes(`data-mi-perfil="frase-perfil">${P.tipoPerfil[tp].frase}<`)
      : /data-mi-perfil="(tipo|frase)-perfil"|Primer paso|Rentista|Patrimonial|Equilibrado/.test(h)) F(`4 · ${nombre}: el chip del tipo de perfil ${tp ? "no sale con su frase" : "sale sin que haya respondido su objetivo"}`);
    for (const c of h.matchAll(/class="([^"]+)"/g)) for (const x of c[1].split(/\s+/)) if (x) clasesUsadas.add(x);
  }
  const [medias, completo, aprobada, sinDeptos, sinTope] = casos.map(([, m]) => dibujar(m));
  if (!/data-mi-perfil="cifra-aporte"[^>]*data-vacio="1"[^>]*>.*?<b>Agregar<\/b>/.test(medias)) F("4 · sin aporte el chip no dice «Agregar»");
  if (!/data-mi-perfil="cifra-aporte"[^>]*>.*?<span>Pondrías<\/span><b>\$110\.000<\/b>/.test(completo)) F("4 · con aporte el chip no dice «Pondrías $110.000»");
  if (!medias.includes(`href="${urlLosQueAlcanzan(3010, 30).replace(/&/g, "&amp;")}"`) || !medias.includes(P.verAlcanzan)) F("4 · el botón negro no lleva a los deptos que le alcanzan");
  if (!medias.includes("UF 3.010") || !/<b>214 deptos<\/b> que convienen están dentro de ese monto\./.test(medias)) F("4 · la tarjeta no dice el tope o cuántos convienen dentro");
  if (!/data-mi-perfil="razon-aprobada"/.test(aprobada) || /data-mi-perfil="razon-dividendo"/.test(aprobada)) F("4 · con preaprobación la razón no lo dice (o sigue el dividendo contra la renta)");
  if (!sinDeptos.includes(P.sinDeptos)) F("4 · sin deptos no dice que hoy no hay deptos que calcen");
  if (!/data-mi-perfil="contarle"/.test(sinTope) || /data-mi-perfil="ver-alcanzan"/.test(sinTope)) F("4 · sin tope el botón no lleva a contarle a Franco");
  // Con cero deptos dentro del tope, el botón principal no lleva a una lista vacía (revisión visual del 15-dic-2026).
  if (!/data-mi-perfil="contarle"/.test(sinDeptos) || /data-mi-perfil="ver-alcanzan"/.test(sinDeptos)) F("4 · con 0 deptos dentro el botón lleva a una lista vacía");
  if (!/data-mi-perfil="ver-alcanzan"/.test(completo)) F("4 · con deptos dentro el botón no lleva a los que alcanzan");
  // El título de la razón del pie dice lo mismo que su ícono (revisión visual del 15-dic-2026: con la preaprobación por UF 3.400 y
  // UF 720 de ahorro, decía «cubre» con el «!»). Una muestra con UF 500 de ahorro no cubre; «completo» (UF 720 para UF 602 + UF 117) sí.
  const base = muestra();
  const noCubre = dibujar(muestra({ tope: base.tope && { ...base.tope, pieUF: 500 }, pieUF: 500 }));
  if (!noCubre.includes(P.razonPie.tNo) || noCubre.includes(P.razonPie.t)) F("4 · el ahorro no cubre y la razón dice que cubre");
  if (!completo.includes(P.razonPie.t) || completo.includes(P.razonPie.tNo)) F("4 · el ahorro cubre y la razón dice que no alcanza");
  // Corrección 1: el dividendo de la tarjeta, a miles aunque la cuenta no dé redondo.
  const divCrudo = base.tope!.dividendoCLP;
  if (divCrudo % 1000 === 0) F("4 · la muestra tiene un dividendo redondo (el chequeo de miles no mide)");
  if (!medias.includes(`data-mi-perfil="cifra-dividendo"><span>${P.dividendo}</span><b>$${(Math.round(divCrudo / 1000) * 1000).toLocaleString("es-CL")}</b>`)) F("4 · el dividendo de la tarjeta no va a miles");
  // Corrección 2: la tipología como en el resto de la app.
  if (tipologiaDepto(2, 2) !== "2D2B" || tipologiaDepto(1, 1) !== "1D1B" || tipologiaDepto(0, 1) !== "Studio1B" || tipologiaDepto(2, null) !== "2D") F("4 · la tipología no se escribe como en el resto de la app");
  if (!medias.includes("2D2B · 54 m²")) F("4 · los 3 no dicen la tipología con baños («2D2B»)");
  // Corrección 5: la regla del chip.
  const fila = (o: Record<string, unknown>) => tipoPerfilVisible({ objetivo: "ambas", tope_supuestos: { pendientes: ["objetivo"] }, ...o });
  const regla: Array<[Record<string, unknown>, string | null]> = [
    [{ experiencia: "primera" }, "primer_paso"],
    [{ experiencia: "uno" }, null],
    [{ experiencia: "varios", objetivo: "plusvalia" }, null],
    [{ experiencia: "uno", objetivo: "arriendo", tope_supuestos: { pendientes: [] } }, "rentista"],
    [{ experiencia: "varios", objetivo: "plusvalia", tope_supuestos: {} }, "patrimonial"],
    [{ experiencia: "uno", objetivo: "ambas", tope_supuestos: { pendientes: ["aporte"] } }, "equilibrado"],
    [{ experiencia: "uno", objetivo: "no_se", tope_supuestos: null }, "equilibrado"],
    [{ objetivo: "arriendo", tope_supuestos: {} }, null],
  ];
  for (const [f, esperado] of regla) if (fila(f) !== esperado) F(`4 · el chip del tipo de perfil con ${JSON.stringify(f)} da ${fila(f)} (esperado ${esperado})`);
  if (tipoPerfilVisible(null) !== null) F("4 · sin fila sale un chip");
  if (!/tipoPerfil: tipoPerfilVisible\(fila\)/.test(serv)) F("4 · la página no arma el chip con tipoPerfilVisible");
  const copy = JSON.stringify(P) + Object.values(P).filter((v) => typeof v === "function").map(String).join(" ");
  if (/\bpide\b|cap rate/i.test(copy)) F("4 · el copy de la página dice «pide» o «cap rate»");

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
    if (!x.startsWith("mp") && !["as-raiz", "as-compositor", "as-campo-monto", "as-prefijo", "as-enviar"].includes(x) && !SIN_REGLA.has(x)) F(`5 · la vista usa una clase de otra pantalla (${x})`);
  }
  if (/as-banda|as-principal/.test(vista)) F("5 · la cabecera vuelve a depender de la banda o del botón del chat");
  // Un monto de la tarjeta nunca se corta con «…»: si no cabe, baja de línea (revisión visual del 15-dic-2026: «$564.2…» a 360 px).
  const reglasCifras = cssPerfil.match(/\.mp-tope-c[^{}]*\{[^}]*\}/g) ?? [];
  if (reglasCifras.length === 0) F("5 · no se encontró la regla de las cifras de la tarjeta");
  if (reglasCifras.some((r) => /text-overflow\s*:\s*ellipsis/.test(r))) F("5 · un monto de la tarjeta se corta con «…»");
  if (!/\.mp-tope-cifras\s*\{[^}]*flex-wrap\s*:\s*wrap/.test(cssPerfil)) F("5 · las cifras de la tarjeta no bajan de línea cuando no caben");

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
  // «Lo que mejora»: con UF 100 más de pie, la misma regla, y los deptos que suma.
  const topeCon = (pie: number) => topeDeConversacion({ ...perfil, pieUF: pie }, M);
  const me = mejoras({ universo: u, topeUF: t0.uf, plazo: 30, topeCon, pieUF: perfil.pieUF, preaprobado: "no" }, M);
  const mp = me.find((x) => x.k === "pie");
  const otro = topeCon(perfil.pieUF + MAS_PIE_UF)!;
  if (otro > t0.uf && (!mp || mp.k !== "pie" || mp.topeUF !== otro || mp.deptos !== dentroDelTope(u, otro, 30, M) - dentroDelTope(u, t0.uf, 30, M))) F("6 · «UF 100 más de pie» no pasa por la regla del tope o cuenta mal los deptos");
  if (!me.some((x) => x.k === "preaprobacion") || mejoras({ universo: u, topeUF: t0.uf, plazo: 30, topeCon, pieUF: perfil.pieUF, preaprobado: "tengo" }, M).some((x) => x.k === "preaprobacion")) F("6 · «Una preaprobación» no depende de tenerla");
  // Lo que no conviene: el caro con lo que pondría; el que rinde menos que el crédito; nada sin deptos que lo respalden.
  const nc = noConvieneHoy(u, { topeUF: t0.uf, plazo: 30, aporte: 110_000 }, M);
  if (!nc.some((x) => x.k === "caro" && x.poneCLP >= 260_000)) F("6 · no sale el ejemplo caro con lo que pondría");
  if (!nc.some((x) => x.k === "rinde" && x.comuna === "Las Condes" && x.rindePct < M.tasaPct)) F("6 · no sale el que rinde menos que el crédito");
  if (noConvieneHoy(u.slice(0, MIN_EJEMPLO - 1), { topeUF: 2000, plazo: 30, aporte: null }, M).length) F("6 · sale un ejemplo con menos deptos de los que lo respaldan");
  if (P.caro.c(280_000, 110_000, 3010) !== "Pondrías $280.000 al mes, más del doble de lo que quieres poner." || P.caro.c(150_000, 110_000, 3010) !== "Pondrías $150.000 al mes, más de lo que quieres poner." || P.caro.c(150_000, null, 3010) !== "Pasa tu tope de UF 3.010.") F("6 · la frase del caro afirma más que las cifras");

  // ── 10 · EL ESTADO DE LA PÁGINA (paso 6, láminas 22 a 22e, parte A): mi-perfil-estado-catch-test.ts ──
  runMiPerfilEstado(F);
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
