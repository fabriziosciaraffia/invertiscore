// ─────────────────────────────────────────────────────────────────────────────
// TIER FRANCO-CELULAR (01-dic-2026, encargo «Franco en celular: hilo, bandeja del paso y preguntas de a una», con la Parte A del
// financiamiento sobre 80 %). Lámina: lamina-chat-celular-01dic. Cada sección se escribió EN ROJO antes de su código.
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import * as Estandar from "../../../src/lib/avisos/estandar-deptos";
import * as Regla from "../../../src/lib/tope/regla";
import * as Cap from "../../../src/lib/asesoria/capacidad";
import * as Fin from "../../../src/lib/asesoria/financiamiento";
import * as Cel from "../../../src/lib/asesoria/celular";
import * as Prompt from "../../../src/lib/franco-conversa/prompt";
import * as Turno from "../../../src/lib/franco-conversa/turno";
import * as Perfil from "../../../src/lib/asesoria/perfil";
import * as Precios from "../../../src/lib/franco-conversa/precios";
import { BURBUJA_MAX, fraseBurbuja } from "../../../src/lib/asesoria/circulo";
import { sinCortarCodigo } from "../../../src/lib/explorar/codigo";
import { CARTEL_COPY, cartelVista } from "../../../src/lib/franco-conversa/base/comandos";

const RAIZ = join(__dirname, "../../..");
const leer = (p: string) => (existsSync(join(RAIZ, p)) ? readFileSync(join(RAIZ, p), "utf8") : "");

export async function runFrancoCelular(): Promise<{ hard: number }> {
  console.log("\n─── TIER FRANCO-CELULAR (el chat de la lámina del 02-dic, los filtros como vista y la cuenta desde «Ver este depto» · 0 tokens) ───");
  const fallas: string[] = [];
  const F = (m: string) => fallas.push(m);
  try {
    // ── 1 · LA NOCHE CON PIE 15 % Y 10 % (Parte A) ──
    // Las columnas veredicto_15 / veredicto_10 (pie 15 % y 10 % a 30 años) — NO las _20_15 de los plazos cortos (pie 20 % a 15 años).
    const E = Estandar as unknown as Record<string, unknown>;
    const pies = E.PIES_MENORES as readonly number[] | undefined;
    if (!pies || pies.join(",") !== "15,10") F("1 · no están los pies menores 15 y 10");
    if (typeof E.evaluarPiesMenores !== "function") F("1 · no existe evaluarPiesMenores");
    const vacio = E.PIES_MENORES_VACIO as Record<string, unknown> | undefined;
    if (!vacio || Object.keys(vacio).sort().join(",") !== "flujo_10,flujo_15,score_10,score_15,veredicto_10,veredicto_15") F("1 · las columnas de los pies menores no son veredicto/score/flujo _15 y _10");
    const est = leer("src/lib/avisos/estandar-deptos.ts");
    if (!/sondaDeCandidato\(c, \{ piePct: pie, plazoAnios: PLAZO_POR_DEFECTO \}/.test(est)) F("1 · los pies menores no se evalúan a 30 años con la misma sonda");
    const fila = leer("src/lib/avisos/fila-evaluada.ts");
    if (!/evaluarPiesMenores\(candidato, cfg\)/.test(fila)) F("1 · el cron de la noche no escribe los pies menores");
    const relleno = leer("scripts/rellenar-pies-menores.ts");
    if (!relleno || !/--seco/.test(relleno) || !/\.eq\("evaluado_at", f\.evaluado_at\)/.test(relleno) || !/HORAS_DEL_CRON/.test(relleno)) F("1 · falta el relleno por tandas (seco, sin pisar lo que el cron reevaluó y fuera de la hora del cron)");
    if (/veredicto_20_15|score_20_15/.test(relleno)) F("1 · el relleno de los pies menores toca las columnas de los plazos cortos");

    // ── 2 · EL MOTOR DEL TOPE (Parte A y las dos rentas; decisiones de Fabrizio del 01-dic-2026) ──
    const R = Regla as unknown as Record<string, any>;
    const C = Cap as unknown as Record<string, any>;
    // 2.1 · El pie por tramo: con financiamiento 90 %, el tope por pie es pie ÷ (10 % + gastos).
    const t20 = R.topesDeCompra({ pieUF: 600, creditoUF: null });
    const t10 = R.topesDeCompra({ pieUF: 600, creditoUF: null, piePct: 10 });
    if (Math.round(t20.topePieUF) !== 2513 || Math.round(t10.topePieUF) !== Math.round(600 / (0.10 + 0.0388))) F("2.1 · el tope por pie no cambia con el tramo de pie");
    // 2.2 · El tramo de cada depto: el más alto que el pie cubre (20, si no 15 con 85 % o 90 %, si no 10 con 90 %), y el crédito alcanza.
    const tr = R.tramoDelDepto;
    if (typeof tr !== "function") F("2.2 · no existe tramoDelDepto");
    else {
      const c = { pieUF: 600, creditoUF: 5000 };
      if (tr({ precioUF: 2400, ...c, financiamiento: 80 }) !== 20) F("2.2 · un depto que alcanza al 20 % no queda en el 20");
      if (tr({ precioUF: 2400, ...c, financiamiento: 90 }) !== 20) F("2.2 · un depto que alcanza al 20 % cambia de tramo con más financiamiento (el conteo bajaría)");
      if (tr({ precioUF: 3100, ...c, financiamiento: 80 }) !== null) F("2.2 · con 80 % entra un depto que el pie no cubre");
      if (tr({ precioUF: 3100, ...c, financiamiento: 85 }) !== 15) F("2.2 · con 85 % no entra al 15 % un depto que el pie cubre al 15");
      if (tr({ precioUF: 4200, ...c, financiamiento: 85 }) !== null || tr({ precioUF: 4200, ...c, financiamiento: 90 }) !== 10) F("2.2 · el 10 % no es solo con 90 %");
      if (tr({ precioUF: 4200, pieUF: 600, creditoUF: 3000, financiamiento: 90 }) !== null) F("2.2 · entra un depto cuyo crédito no cabe en la renta");
      // El crédito que falta es precio + gastos menos TODO el pie que pone (como el tope por renta): con UF 820 de pie y UF 3.550 de crédito, UF 4.200 al 15 % entra.
      if (tr({ precioUF: 4200, pieUF: 820, creditoUF: 3550, financiamiento: 85 }) !== 15) F("2.2 · el crédito se mide con el pie mínimo del tramo y no con todo el pie que pone");
    }
    // 2.3 · Las dos rentas: cada una con su tipo (contrato 100 %, boletas 70 %), sumadas; carga 40 % si alguno tiene contrato, 35 % solo boletas.
    const dos = R.creditoPorRentaRegla({ rentas: [{ rentaCLP: 2_000_000, tipoRenta: "contrato" }, { rentaCLP: 1_000_000, tipoRenta: "boletas" }], plazoAnios: 30, tasaPct: 4.1, uf: 41_000 });
    if (Math.round(dos.rentaComputableCLP) !== 2_700_000 || dos.cargaMaxPct !== 40) F("2.3 · las dos rentas no se cuentan cada una con su tipo (o la carga no es 40 % con un contrato)");
    const soloBoletas = R.creditoPorRentaRegla({ rentas: [{ rentaCLP: 1_000_000, tipoRenta: "boletas" }, { rentaCLP: 1_000_000, tipoRenta: "boletas" }], plazoAnios: 30, tasaPct: 4.1, uf: 41_000 });
    if (soloBoletas.cargaMaxPct !== 35) F("2.3 · con solo boletas la carga no es 35 %");
    // 2.4 · La asesoría: el monto escrito manda en cualquier tramo; la edad exacta da el plazo; el financiamiento y la segunda renta entran.
    const base = { renta: "r2", tipoRenta: "contrato", edad: "e2", pie: "p3", deudas: "d0", preaprobado: "no" };
    const cfg = { tasaPct: 4.1, uf: 41_000 };
    const conMonto = C.capacidad({ ...base, montos: { renta: 2_000_000, pie: 750 } }, cfg);
    if (conMonto.rentaCLP !== 2_000_000 || conMonto.pieUF !== 750) F("2.4 · el monto escrito no manda en un tramo cerrado");
    const conEdad = C.capacidad({ ...base, edad: "e4", montos: { edad: 50 } }, cfg);
    if (conEdad.plazo !== 25) F("2.4 · la edad exacta no da el plazo (50 años → 25)");
    const fin90 = C.capacidad({ ...base, financiamiento: 90 }, cfg);
    const fin80 = C.capacidad(base, cfg);
    if (!(fin90.topePieUF > fin80.topePieUF) || fin90.financiamiento !== 90 || fin80.financiamiento !== 80) F("2.4 · el financiamiento no entra al tope (o no queda en 80 % por defecto)");
    const conDos = C.capacidad({ ...base, compra: "dos", tipoRenta2: "contrato", montos: { renta2: 1_500_000 } }, cfg);
    if (!(conDos.topeRentaUF > fin80.topeRentaUF) || conDos.rentaCLP !== 1_500_000 + 1_500_000) F("2.4 · la segunda renta no suma");
    if (C.numerosValidos({ ...base, compra: "dos" })) F("2.4 · «sumo la renta de alguien» pasa sin la renta del otro");
    // 2.5 · El servidor guarda lo escrito: el monto de un tramo cerrado si cae en él, la edad y la renta del otro (y nada fuera de rango).
    const ml = C.montosLimpios({ renta: 2_000_000, pie: 5_000, edad: 41, renta2: 900_000 }, { renta: "r2", pie: "p3" });
    if (ml?.renta !== 2_000_000 || ml?.pie !== undefined || ml?.edad !== 41 || ml?.renta2 !== 900_000) F("2.5 · montosLimpios no guarda lo escrito en un tramo cerrado, la edad o la renta del otro (o guarda un monto fuera de su tramo)");

    // ── 3 · EL CONTEO CON MÁS FINANCIAMIENTO (regla por depto) ──
    // Medido el 01-dic-2026 con 17.379 filas: ningún depto es Comprar al 15 % o al 10 % sin serlo al 20 %. Los candidatos son los Comprar de
    // hoy; cada uno lleva su marca (1 = Comprar al 15 %, 2 = al 10 %) y entra con el tramo que el pie cubre.
    const FN = Fin as unknown as Record<string, any>;
    if (typeof FN.alcanzaDepto !== "function") F("3 · no existe alcanzaDepto");
    else {
      const cap80 = { pieUF: 600, creditoUF: 5000, financiamiento: 80, topeUF: 2510 };
      const cap90 = { pieUF: 600, creditoUF: 5000, financiamiento: 90, topeUF: 4320 };
      if (!FN.alcanzaDepto(2400, cap80, undefined) || FN.alcanzaDepto(2512, cap80, 3)) F("3 · con 80 % no es la regla de siempre (precio bajo el tope)");
      if (!FN.alcanzaDepto(2400, cap90, undefined) || !FN.alcanzaDepto(2400, cap90, 1)) F("3 · un depto que alcanza al 20 % deja de contar con más financiamiento (el conteo bajaría)");
      if (FN.alcanzaDepto(3100, cap90, undefined) || FN.alcanzaDepto(3100, cap90, 2) || !FN.alcanzaDepto(3100, cap90, 1)) F("3 · al 15 % entra sin ser Comprar al 15 % (o no entra siéndolo)");
      if (FN.alcanzaDepto(4200, cap90, 1) || !FN.alcanzaDepto(4200, cap90, 2)) F("3 · al 10 % entra sin ser Comprar al 10 % (o no entra siéndolo)");
    }
    const ts = leer("src/lib/asesoria/tramos-servidor.ts");
    if (!/\.or\("veredicto_15\.eq\.COMPRAR,veredicto_10\.eq\.COMPRAR"\)/.test(ts) || !/\.order\("aviso_id"\)/.test(ts) || !/\.range\(/.test(ts)) F("3 · las marcas no se leen paginadas (PostgREST corta en 1.000) con veredicto_15 / veredicto_10");
    if (/_20_15/.test(ts)) F("3 · las marcas leen las columnas de los plazos cortos");
    const rt = leer("src/app/api/asesoria/tramos/route.ts");
    if (!/accesoAsesoriaDe/.test(rt) || !/status: 404/.test(rt) || !/universoAsesoria\(\)/.test(rt) || /precio/i.test(rt.replace(/\/\/[^\n]*/g, ""))) F("3 · la ruta de las marcas no se cierra sin acceso, no se limita a los Comprar de hoy o deja viajar precios");

    // ── 4 · LA LÓGICA DE LA PANTALLA (lámina 1–4; definiciones de Fabrizio del 01-dic-2026) ──
    const L = Cel as unknown as Record<string, any>;
    // 4.1 · Las etapas con nombre y el orden nuevo: Dónde antes que el aporte (que pasa a Tus deptos).
    if (JSON.stringify(L.ETAPAS) !== JSON.stringify(["Objetivo", "Tus números", "Dónde", "Tus deptos", "Cuenta"])) F("4.1 · las etapas no son Objetivo · Tus números · Dónde · Tus deptos · Cuenta");
    const et = (p: string) => L.etapaDe?.(p);
    if (et("gancho") !== 0 || et("objetivo") !== 0 || et("numeros") !== 1 || et("formula") !== 1 || et("donde") !== 2 || et("aporte") !== 3 || et("lupa") !== 3 || et("cierre") !== 4) F("4.1 · los pasos no caen en su etapa (el aporte y la lupa en Tus deptos)");
    if (!(L.ORDEN?.donde < L.ORDEN?.aporte) || !(L.ORDEN?.formula < L.ORDEN?.donde) || !(L.ORDEN?.aporte < L.ORDEN?.lupa)) F("4.1 · el orden no es Tus números → Dónde → Tus deptos (aporte, lupa)");
    // 4.2 · Las ocho preguntas de Tus números, de a una (la edad propia después de la 3; financiamiento y preaprobación se saltan).
    const P = L.PREGUNTAS_NUMEROS as Array<{ clave: string; titulo: string; paraQue: string; saltable: boolean }> | undefined;
    if (!P || P.map((x) => x.clave).join(",") !== "tipoRenta,renta,compra,edad,pie,financiamiento,deudas,preaprobado") F("4.2 · las preguntas no son las ocho, en el orden pedido");
    else {
      if (P.filter((x) => x.saltable).map((x) => x.clave).join(",") !== "financiamiento,preaprobado") F("4.2 · se pueden saltar otras que no son financiamiento y preaprobación");
      if (P.find((x) => x.clave === "edad")?.paraQue !== "Mientras más joven, a más años presta el banco.") F("4.2 · la edad no dice para qué sirve como pidió Fabrizio");
      if (P.some((x) => !x.titulo.startsWith("¿") || !x.paraQue)) F("4.2 · alguna pregunta sin título en pregunta o sin su línea de para qué sirve");
      if (L.tituloPregunta?.("edad", { compra: "dos" }) !== "¿Qué edad tiene el mayor de los dos?" || L.tituloPregunta?.("edad", {}) !== "¿Qué edad tienes?") F("4.2 · la edad no cambia de título cuando suman renta");
      if (!/lo habitual/i.test(P.find((x) => x.clave === "deudas")?.paraQue ?? "") || /el banco exige|como máximo/i.test(JSON.stringify(P))) F("4.2 · las cargas no se dicen como lo habitual");
    }
    // 4.3 · Lo que falta y la línea de puente (el código, no el modelo; no se repite si la respuesta ya termina en la pregunta de vuelta).
    if (L.faltaDe?.("numeros", { tipoRenta: "contrato", renta: "r2", compra: "solo", montos: { edad: 35 } }) !== "Pregunta 5 de 8: tu pie") F("4.3 · la bandeja encogida no dice qué pregunta falta");
    if (L.puente?.("numeros", { tipoRenta: "contrato", renta: "r2", compra: "solo", montos: { edad: 35 } }) !== "Sigamos con tus números: me falta saber cuánto tienes para el pie.") F("4.3 · el puente no dice el paso y lo que falta");
    if (L.puenteTrasRespuesta?.("Depende de tu pie. ¿Cuánto tienes hoy?", "¿Cuánto tienes hoy?", "numeros", {}) !== null) F("4.3 · el puente se repite cuando la respuesta ya termina en la pregunta de vuelta");
    if (typeof L.puenteTrasRespuesta?.("Lo habitual es 80 %.", null, "numeros", {}) !== "string") F("4.3 · después de una respuesta libre no se agrega el puente");
    // 4.4 · El premio en vivo: desde que hay renta o pie, sin llamadas al modelo.
    const cfg4 = { tasaPct: 4.1, uf: 41_000 };
    if (L.premioEnVivo?.({}, cfg4) !== null) F("4.4 · el premio aparece sin renta ni pie");
    const soloPie = L.premioEnVivo?.({ pie: "p3", montos: { pie: 600 } }, cfg4);
    if (soloPie !== 2510) F(`4.4 · con solo el pie el premio no es el tope por pie (UF 2.510; dio ${soloPie})`);
    if (!(L.premioEnVivo?.({ tipoRenta: "contrato", renta: "r2", montos: { renta: 2_000_000 } }, cfg4) > 0)) F("4.4 · con solo la renta no hay premio");
    // 4.5 · La línea del tope con el financiamiento, y la palanca solo cuando suma deptos.
    if (L.lineaTope?.({ pieUF: 850, financiamiento: 80, topeUF: 3550 }) !== "Con tu pie de UF 850 y 80 % de financiamiento, te alcanza para deptos de hasta UF 3.550.") F("4.5 · la línea del tope no es la de la lámina");
    if (L.palancaFinanciamiento?.({ actual: 80, conteos: { 80: 120, 85: 120, 90: 120 } }) !== null) F("4.5 · la palanca aparece sin sumar deptos");
    const pal = L.palancaFinanciamiento?.({ actual: 80, conteos: { 80: 120, 85: 150, 90: 190 } });
    if (!pal || !/90 %/.test(pal) || !/70 deptos más/.test(pal) || !/dividendo sube/.test(pal)) F("4.5 · la palanca no dice hasta dónde llega, cuántos suma y que el dividendo sube");
    // 4.6 · Una sola pregunta de plata al mes: la cuota del pie y el aporte son la misma.
    if (L.PREGUNTA_PLATA_MES !== "¿Cuánto puedes poner de tu bolsillo al mes?" || L.LINEA_YA_DICHA !== "Uso lo mismo que me dijiste para el pie: es tu tope si el arriendo no cubre todo.") F("4.6 · la pregunta de plata al mes no es una sola, con la línea de lo ya dicho");

    // ═══ v2 (02-dic-2026, «Franco en celular v2», lámina lamina-chat-celular-02dic). Escritas EN ROJO antes del código nuevo. ═══
    // ACTA (02-dic-2026): las secciones 5 a 10 de la primera versión (la bandeja del paso, las etapas, las etiquetas, «Pregunta N de 8», el
    // puente y el cuadro de 62 %) se retiraron con la capa visual que vigilaban: Fabrizio la probó y no funcionó, y la reemplazó la lámina
    // del 02-dic. Lo que seguía vigente de esas secciones (los precios del chat, la plusvalía por comuna, «créditos», lo que ya se sabe y la
    // frase fija) se conserva tal cual en §11.
    const Rec = await import("../../../src/lib/asesoria/recorrido") as unknown as Record<string, any>;
    const Est = await import("../../../src/lib/asesoria/estado") as unknown as Record<string, any>;
    const VP = await import("../../../src/lib/asesoria/vista-perfil").catch(() => ({})) as unknown as Record<string, any>;
    const sinComentarios = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/[^\n]*/g, "$1").replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
    const app = leer("src/app/explorar/asesoria/asesoria.tsx");
    const css = leer("src/app/explorar/asesoria/asesoria.css");
    const tresTsx = leer("src/app/explorar/asesoria/tres.tsx");
    const cuentaTsx = leer("src/app/explorar/asesoria/hoja-cuenta.tsx");
    const exp = leer("src/app/explorar/explorar-cliente.tsx");
    const uf = 40_000;

    // ── 5 · EL RECORRIDO: una pregunta por mensaje, una forma por pregunta ──
    // 5.1 · El recorrido entero, sin la pregunta del objetivo ni la lupa, termina con un perfil válido.
    const walk: string[] = [];
    let e5: any = { ...Est.ESTADO_INICIAL };
    const elegir = (k: string, id: string) => { e5 = Rec.aplicarEleccion(e5, k, id); };
    const monto = (k: string, v: number, u: "$" | "UF" = "$") => { const r = Rec.aplicarMonto(e5, k, v, u, uf); if (!r.ok) throw new Error(`5.1 · ${k} no acepta ${v}: ${r.error}`); e5 = r.e; };
    const PASOS5: Array<[string, () => void]> = [
      ["experiencia", () => elegir("experiencia", "primera")], ["tipoRenta", () => elegir("tipoRenta", "contrato")], ["renta", () => monto("renta", 2_500_000)],
      ["compra", () => elegir("compra", "solo")], ["edad", () => monto("edad", 35)], ["pie", () => monto("pie", 850, "UF")], ["financiamiento", () => elegir("financiamiento", "80")],
      ["deudas", () => monto("deudas", 0)], ["preaprobado", () => elegir("preaprobado", "no")], ["donde", () => elegir("donde", "todas")], ["plata", () => elegir("plata", "100000")],
    ];
    for (const [k, hacer] of PASOS5) { const a = Rec.preguntaActual(e5); walk.push(a); if (a !== k) { F(`5.1 · se esperaba «${k}» y el chat pregunta «${a}»`); break; } hacer(); }
    if (Rec.preguntaActual(e5) !== null) F("5.1 · con todo respondido el chat no llega al cierre");
    if (walk.some((k) => k === "objetivo" || k === "lupa")) F("5.1 · el chat vuelve a preguntar el objetivo o la lupa");
    if (!Est.listoParaPerfil(e5) || !Perfil.validarPedidoPerfil(Est.pedidoPerfil(e5)).ok) F("5.1 · el recorrido completo no deja un perfil válido (objetivo y lupa por defecto)");
    if (Rec.preguntaDe("experiencia", Est.ESTADO_INICIAL).texto !== "Para partir: ¿es tu primera inversión?" || Rec.preguntaDe("tipoRenta", { ...Est.ESTADO_INICIAL, experiencia: "primera" }).texto !== "Bien, partimos de cero. ¿Cómo recibes tus ingresos?"
      || Rec.preguntaDe("renta", Est.ESTADO_INICIAL).texto !== "¿Cuánto recibes al mes, líquido? Con eso veo cuánto te presta el banco.") F("5.1 · las tres primeras preguntas no dicen lo de la lámina 02");
    // 5.2 · Una forma por pregunta: las de elegir con opciones y sin campo; las de monto con campo, prefijo y ejemplo, sin opciones.
    for (const k of ["experiencia", "tipoRenta", "renta", "compra", "renta2", "tipoRenta2", "edad", "pie", "plataPie", "financiamiento", "deudas", "preaprobado", "donde", "plata"]) {
      const p = Rec.preguntaDe(k, Est.ESTADO_INICIAL);
      if (p.forma === "elegir" && (!p.opciones?.length || p.prefijo !== undefined || p.ejemplo)) F(`5.2 · «${k}» es de elegir y trae campo de monto`);
      if (p.forma === "monto" && (p.opciones || !p.ejemplo || p.prefijo === undefined)) F(`5.2 · «${k}» es de monto y trae opciones (o le falta el ejemplo)`);
    }
    if (Rec.preguntaDe("renta", Est.ESTADO_INICIAL).prefijo !== "$" || Rec.preguntaDe("pie", Est.ESTADO_INICIAL).prefijo !== "$" || !Rec.preguntaDe("pie", Est.ESTADO_INICIAL).cambiaUF || Rec.preguntaDe("edad", Est.ESTADO_INICIAL).prefijo !== null) F("5.2 · los prefijos no son $ en la renta, $ ↔ UF en el pie y ninguno en la edad");
    if (!/pregunta\.forma === "monto" \? <CampoMonto /.test(app) || /<CampoMonto[^>]*\/>\s*<FilaOpciones|<FilaOpciones[^>]*\/>\s*<CampoMonto/.test(app)) F("5.2 · la pantalla puede mostrar las opciones y el campo de monto a la vez");
    // 5.3 · Sumar una renta: la otra renta, su tipo y la edad del mayor; sin pie: la plata al mes, una sola vez.
    let e3: any = { ...Est.ESTADO_INICIAL, experiencia: "primera", objetivo: "ambas", lupa: "prefiero", numeros: { tipoRenta: "contrato", renta: "r2", montos: { renta: 2_000_000 } } };
    e3 = Rec.aplicarEleccion(e3, "compra", "dos");
    if (Rec.preguntaActual(e3) !== "renta2") F("5.3 · «Sumo una renta» no pregunta la otra renta");
    const r3 = Rec.aplicarMonto(e3, "renta2", 1_500_000, "$", uf); if (r3.ok) e3 = r3.e;
    if (Rec.preguntaActual(e3) !== "tipoRenta2") F("5.3 · no pregunta cómo recibe la otra persona");
    e3 = Rec.aplicarEleccion(e3, "tipoRenta2", "boletas");
    if (Rec.preguntaActual(e3) !== "edad" || !/mayor de los dos/.test(Rec.preguntaDe("edad", e3).texto)) F("5.3 · con dos rentas la edad no es la del mayor");
    let e3b: any = { ...e3, numeros: { ...e3.numeros, edad: "e2", montos: { ...e3.numeros.montos, edad: 40 } } };
    const r3b = Rec.aplicarMonto(e3b, "pie", 0, "$", uf); if (r3b.ok) e3b = r3b.e;
    if (Rec.preguntaActual(e3b) !== "plataPie") F("5.3 · sin pie no pregunta la plata al mes");
    e3b = Rec.aplicarEleccion(e3b, "plataPie", "100000");
    if (e3b.aporte !== 100_000 || !e3b.numeros.cuota || Rec.preguntaActual(e3b) !== "financiamiento") F("5.3 · la plata al mes del pie no queda como aporte y cuota");
    e3b = { ...e3b, numeros: { ...e3b.numeros, financiamiento: 80, deudas: "d0", preaprobado: "no" }, donde: { modo: "todas", comunas: [] } };
    if (Rec.preguntaActual(e3b) !== null || Rec.respondidas(e3b).includes("plata")) F("5.3 · sin pie vuelve a preguntar la plata al mes");
    // 5.4 · El campo: miles al escribir, viaja sin puntos (2500000 → «2.500.000» → 2500000).
    if (L.formatearMiles?.("2500000", 7)?.valor !== "2.500.000" || Rec.numeroDelCampo("2.500.000") !== 2_500_000 || Rec.numeroDelCampo("") !== null) F("5.4 · 2500000 no se ve 2.500.000 o no viaja sin puntos");
    if (!/const v = numeroDelCampo\(valor\);/.test(app) || !/formatearMiles\(/.test(app)) F("5.4 · el campo no manda el número sin puntos o no pone los miles");
    // 5.5 · Enviar se habilita apenas hay un número, sin esperar.
    if (!/const lleno = modoCampo === "num" \? numeroDelCampo\(valor\) != null : valor\.trim\(\)\.length >= 2;/.test(app) || !/disabled=\{!lleno \|\| ocupado\}/.test(app)) F("5.5 · «Enviar» no se habilita apenas hay un número");
    const campoBloque = (app.split("function CampoMonto(")[1] ?? "").split("\nfunction ")[0];
    if (!campoBloque || /setTimeout/.test(campoBloque)) F("5.5 · el campo del monto espera antes de habilitar o de mandar");
    // 5.6 · Con palabras: «30 millones», «850 UF», «2,5 millones», «150 mil»; una duda no es un monto. Franco confirma lo dicho con palabras.
    const lm = (t: string, u: "$" | "UF" | null = "$") => Rec.leerMonto(t, u);
    const casos: Array<[string, number, string, boolean]> = [["30 millones", 30_000_000, "$", true], ["850 UF", 850, "UF", true], ["uf 850", 850, "UF", true], ["2,5 millones", 2_500_000, "$", true], ["150 mil", 150_000, "$", true], ["$2.500.000", 2_500_000, "$", false]];
    for (const [t, v, u, p] of casos) { const r = lm(t); if (!r || r.valor !== v || r.unidad !== u || r.conPalabras !== p) F(`5.6 · «${t}» no se entiende como ${u} ${v}`); }
    if (lm("¿y si tengo deudas?") !== null || lm("no sé") !== null) F("5.6 · una duda se toma como un monto");
    // ACTA v2.1 (02-dic-2026, punto 2): la confirmación ya no es un mensaje aparte que agrega la pantalla (confirmarMonto en asesoria.tsx):
    // es el acuse al comienzo de la pregunta siguiente (recorrido.ts › acuseDe), y lo vigila §13.5. Acá queda el texto y su uso en el acuse.
    if (Rec.confirmarMonto(30_000_000, "$") !== "Anoto $30.000.000." || !/confirmarMonto\(n\.montos\.pie, "UF"\)/.test(leer("src/lib/asesoria/recorrido.ts"))) F("5.6 · Franco no confirma el monto dicho con palabras");
    // 5.7 · El pie en $ se guarda en UF; «abc» cambia a letras para una duda.
    const r7 = Rec.aplicarMonto({ ...Est.ESTADO_INICIAL, numeros: {} }, "pie", 30_000_000, "$", uf);
    if (!r7.ok || r7.e.numeros.montos?.pie !== 750) F("5.7 · el pie en pesos no se guarda en UF (30.000.000 / 40.000 = UF 750)");
    if (!/aria-label=\{K\.abcAria\}/.test(app) || !/inputMode=\{modoCampo === "num" \? "numeric" : "text"\}/.test(app)) F("5.7 · el campo no tiene «abc» para escribir una duda o no abre el teclado numérico");
    // 5.8 · El hilo (puro: armarHilo). ACTA v2.1 (02-dic-2026, punto 1): después de una duda el hilo YA NO repite la pregunta del guion (la
    // repetía mientras Franco seguía escribiendo); la vuelta es un mensaje propio que la pantalla agrega al cerrarse la duda (§12).
    if (typeof Rec.armarHilo !== "function") F("5.8 · no existe armarHilo (el hilo de mensajes)");
    else {
      const eR: any = { ...Est.ESTADO_INICIAL, experiencia: "primera", objetivo: "ambas", lupa: "prefiero", numeros: { tipoRenta: "contrato" } };
      const h0 = Rec.armarHilo(eR, []);
      const ult0 = h0[h0.length - 1];
      if (ult0?.tipo !== "franco" || ult0.clave !== "renta" || h0.filter((x: any) => x.tipo === "yo").length !== 2) F("5.8 · el hilo no termina en la pregunta en curso con las respuestas antes");
      const h1 = Rec.armarHilo(eR, [{ id: 1, ancla: 2, pos: "antes" }]);
      const ult1 = h1[h1.length - 1], penult = h1[h1.length - 2];
      if (ult1?.tipo !== "extra" || penult?.tipo !== "franco" || penult.clave !== "renta") F("5.8 · la duda no va después de la pregunta en curso");
      const hC = Rec.armarHilo(e5, []);
      if (!hC.some((x: any) => x.tipo === "resultado") || hC[hC.length - 1]?.tipo !== "cierre" || hC.findIndex((x: any) => x.tipo === "resultado") < hC.findIndex((x: any) => x.tipo === "yo" && x.clave === "preaprobado")) F("5.8 · la tarjeta del resultado no va después de la preaprobación o el cierre no va al final");
    }
    // 5.9 · La renta se responde en el teléfono: un monto de renta avanza a la pregunta siguiente.
    const r9 = Rec.aplicarMonto({ ...Est.ESTADO_INICIAL, experiencia: "primera", numeros: { tipoRenta: "contrato" } }, "renta", 2_500_000, "$", uf);
    if (!r9.ok || Rec.preguntaActual(r9.e) !== "compra") F("5.9 · responder la renta no avanza");
    // 5.10 · Las palabras: «créditos» y «ver el depto»; nunca «análisis», «informe» ni «asesoría de inversión».
    for (const [nombre, src] of [["recorrido.ts", leer("src/lib/asesoria/recorrido.ts")], ["vista-perfil.ts", leer("src/lib/asesoria/vista-perfil.ts")], ["asesoria.tsx", app], ["tres.tsx", tresTsx], ["hoja-cuenta.tsx", cuentaTsx]] as const) {
      if (!src) { F(`5.10 · falta ${nombre}`); continue; }
      const m = sinComentarios(src).match(/an[aá]lisis|informe|asesor[ií]a de inversi[oó]n/i);
      if (m) F(`5.10 · ${nombre} dice «${m[0]}»`);
    }
    // 5.11 · «Cambiar algo» vuelve a preguntar una respuesta y las demás quedan.
    if (typeof Rec.borrarRespuesta === "function") {
      const eB = Rec.borrarRespuesta(e5, "pie");
      if (Rec.preguntaActual(eB) !== "pie" || eB.numeros.renta !== e5.numeros.renta || !eB.donde) F("5.11 · «Cambiar algo» borra más que la respuesta elegida");
    } else F("5.11 · no existe borrarRespuesta");

    // ── 6 · LA PREGUNTA AMBIGUA: «¿Qué quieres saber?» con chips ──
    const PR = Prompt as unknown as Record<string, any>;
    const TU = Turno as unknown as Record<string, any>;
    if (!PR.ESQUEMA_RESPUESTA?.properties?.opciones || PR.ESQUEMA_RESPUESTA?.required?.includes("opciones")) F("6 · el esquema no tiene «opciones» (opcional)");
    if (!/«¿Cuánto cuesta\?»/.test(PR.REGLAS_FRANCO ?? "") || !/"ambigua"/.test(PR.REGLAS_FRANCO ?? "")) F("6 · el prompt no dice qué hacer con una pregunta que puede ser de varias cosas");
    if (PR.PREGUNTA_AMBIGUA !== "¿Qué quieres saber?") F("6 · la pregunta de vuelta de la ambigua no es «¿Qué quieres saber?»");
    if (typeof TU.ejecutarTurno === "function") {
      const falso6 = (json: unknown) => ({ messages: { stream: () => ({ on: () => undefined, finalMessage: () => Promise.resolve({ usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: "text", text: JSON.stringify(json) }] }) }) } });
      const md = leer("src/lib/franco-conversa/criterio-de-franco.md");
      const r6 = await TU.ejecutarTurno({ md, partes: { fija: "F", variable: "V" }, pregunta: "¿Cuánto cuesta?", perfil: {}, plazoMs: 5000,
        cliente: falso6({ fila: "ambigua", respuesta: "Para eso no tengo una respuesta firme. Dejé tu pregunta anotada para el equipo.", opciones: ["Cuánto cuesta un depto", "Cuánto cobra Franco", "Cuánto cuesta ver el detalle de un depto", "Otra cosa más"] }) }).catch((er: Error) => ({ error: er.message }));
      if (r6.error) F(`6 · el turno se cae con una ambigua (${r6.error})`);
      else {
        if (r6.visible !== "¿Qué quieres saber?" || r6.sinRespuesta || r6.contacto || r6.pregunta) F("6 · la ambigua no responde solo «¿Qué quieres saber?»");
        if (!Array.isArray(r6.opciones) || r6.opciones.length !== 3) F("6 · la ambigua no lleva dos o tres opciones");
      }
      const r6b = await TU.ejecutarTurno({ md, partes: { fija: "F", variable: "V" }, pregunta: "¿Cuánto cuesta?", perfil: {}, plazoMs: 5000,
        cliente: falso6({ fila: "ambigua", respuesta: "¿Qué quieres saber?", opciones: ["Una sola"] }) }).catch(() => null);
      if (!r6b || r6b.opciones?.length) F("6 · con menos de dos opciones igual salen chips de ambigua");
      const r6c = await TU.ejecutarTurno({ md, partes: { fija: "F", variable: "V" }, pregunta: "¿Cuánto cuesta?", perfil: {}, plazoMs: 5000,
        cliente: falso6({ fila: "ambigua", respuesta: "¿Qué quieres saber?", opciones: ["ÂżCuĂĄnto cuesta ver el detalle?", "ÂżCon cuĂĄnta plata se parte?", "¿Cuánto cobra Franco?"] }) }).catch(() => null);
      if (!r6c || r6c.opciones?.some((o: string) => /[ÂÃĂĹÄ]/.test(o))) F("6 · opciones mal decodificadas llegan a la pantalla");
    }
    if (!/opciones: r\.opciones/.test(leer("src/app/api/asesoria/preguntar/route.ts"))) F("6 · la ruta no manda las opciones");
    if (!/x\.opciones\?\.map/.test(app) || !/data-asesoria="charla-opcion"/.test(app) || !/onClick=\{\(\) => alOpcion\(o\)\}/.test(app)) F("6 · la pantalla no muestra las opciones como chips que preguntan esa");
    const set6 = leer("scripts/eval/franco-conversa/set.mjs");
    if (!/id: "A01"/.test(set6) || !/ambiguaOk: p\.ambigua \? r\.fila === "ambigua" && Array\.isArray\(r\.opciones\) && r\.opciones\.length >= 2/.test(leer("scripts/eval/franco-conversa/juzgar.mjs")) || !/ambiguaOk === false/.test(leer("scripts/eval/franco-conversa/gate.mjs"))) F("6 · el caso ambiguo no está en el set con su chequeo");

    // ── 7 · EL PERFIL GUARDA LO NUEVO y «Me da igual» ──
    const PF = Perfil as unknown as Record<string, any>;
    const pedido7 = { experiencia: "primera", objetivo: "ambas", aporte: 100_000, donde: { modo: "metro", comunas: [] }, lupa: "no",
      numeros: { renta: "r2", tipoRenta: "contrato", edad: "e2", pie: "p3", deudas: "d0", preaprobado: "no", financiamiento: 90, compra: "dos", tipoRenta2: "boletas", montos: { edad: 36, renta2: 900_000 } } };
    const v7 = PF.validarPedidoPerfil(pedido7);
    if (!v7.ok || v7.pedido.numeros.financiamiento !== 90 || v7.pedido.numeros.compra !== "dos" || v7.pedido.numeros.tipoRenta2 !== "boletas" || v7.pedido.numeros.montos?.edad !== 36 || v7.pedido.numeros.montos?.renta2 !== 900_000) F("7 · el perfil no guarda el financiamiento, la segunda renta o la edad escrita");
    else {
      const calc7 = PF.calcularPerfil(v7.pedido, { tasaPct: 4.1, uf: 41_000 });
      const fila7 = PF.filaPerfil("u", v7.pedido, calc7, { esPrueba: true, existe: false, elegidos: [] });
      if (fila7.tope_supuestos?.piePct !== 10 || fila7.tope_supuestos?.financiamiento !== 90) F("7 · los supuestos guardados dicen pie 20 % con financiamiento 90 %");
    }
    const v7t = PF.validarPedidoPerfil({ ...pedido7, donde: { modo: "todas", comunas: [] } });
    if (!v7t.ok) F("7 · «Me da igual» no es un perfil válido");
    else {
      const fila7t = PF.filaPerfil("u", v7t.pedido, PF.calcularPerfil(v7t.pedido, { tasaPct: 4.1, uf: 41_000 }), { esPrueba: true, existe: false, elegidos: [] });
      if (fila7t.donde !== "convenga" || (fila7t.comunas ?? []).length !== 0) F("7 · «Me da igual» no se guarda como «convenga» sin comunas (la base no admite otro valor)");
      const tres7 = PF.perfilTresDe?.(v7t.pedido, PF.calcularPerfil(v7t.pedido, { tasaPct: 4.1, uf: 41_000 }).cap, 41_000);
      if (!tres7 || (tres7.comunas ?? []).length !== 0 || tres7.enLugar) F("7 · con «Me da igual» los 3 mejores se eligen con un lugar");
    }

    // ── 8 · LOS FILTROS SON UNA VISTA: el chat cuenta con el universo entero y el perfil nunca recibe un filtro del mapa ──
    if (typeof VP.filtrosPerfilDelChat !== "function" || typeof VP.vistaPerfil !== "function") F("8 · no existe el módulo de la vista (vista-perfil.ts)");
    else {
      const fp = VP.filtrosPerfilDelChat({ comunas: ["Ñuñoa"], topeUF: 3550.4 });
      if (fp.comunas.join() !== "Ñuñoa" || fp.ufMax !== 3550 || fp.tipologias.length || fp.ufMin != null || fp.flujoPositivo || fp.pie !== 20 || fp.plazo !== 30) F("8.1 · la búsqueda del alta no es la vista global con sus comunas y su tope");
      const g = VP.BASE_ASESORIA;
      if (VP.vistaPerfil({ filtros: g, comunasPerfil: ["Ñuñoa"] }) !== "perfil") F("8.2 · sin filtros no se ve el perfil");
      if (VP.vistaPerfil({ filtros: { ...g, tipologias: ["2"] }, comunasPerfil: ["Ñuñoa"] }) !== "dentro" || VP.vistaPerfil({ filtros: { ...g, comunas: ["Ñuñoa"], ufMax: 3000 }, comunasPerfil: ["Ñuñoa"] }) !== "dentro") F("8.2 · un filtro que acota el perfil no queda «dentro»");
      if (VP.vistaPerfil({ filtros: { ...g, comunas: ["Macul"] }, comunasPerfil: ["Ñuñoa"] }) !== "fuera" || VP.vistaPerfil({ filtros: { ...g, modalidad: "str" }, comunasPerfil: [] }) !== "fuera") F("8.2 · otra comuna o renta corta no queda «fuera» del perfil");
      if (VP.vistaPerfil({ filtros: { ...g, pie: 30, plazo: 25 }, comunasPerfil: [] }) !== "perfil") F("8.2 · el pie o el plazo cuentan como filtro");
      if (VP.VISTA_COPY?.fueraLinea !== "Estás mirando fuera de tu perfil. Tu perfil sigue igual." || VP.VISTA_COPY?.volver?.(51) !== "← Volver a mis 51 deptos" || VP.VISTA_COPY?.dentro?.(18, 51)?.resto !== "de tus 51 deptos") F("8.2 · los textos de la vista no son los de las láminas 06 y 06b");
      if (VP.resumenPerfil?.({ donde: { modo: "comunas", comunas: ["Ñuñoa"] }, experiencia: "primera" }, 3550) !== "Hasta UF 3.550 · Ñuñoa · Primera inversión") F("8.2 · el resumen del perfil no es el de la lámina 08");
    }
    // 8.3 · El chat recibe el universo entero (la vista global), no lo que dejan los filtros del mapa; el alta, la búsqueda del chat.
    if (!/comprar=\{comprarBase\}/.test(exp) || !/const comprarBase = useMemo\(\(\) => \(universoPara\(BASE_ASESORIA, universos\) \?\? \[\]\)\.filter\(\(p\) => !caidos\.includes\(p\.avisoId\)\), \[universoPara, universos, caidos\]\);/.test(exp)) F("8.3 · el chat cuenta con lo que dejan los filtros del mapa");
    if (/comprar=\{visibles\}/.test(exp) || /filtrosPerfil: \{ \.\.\.filtrosAbiertos\(filtros\)/.test(exp) || !/filtrosPerfilDelChat\(/.test(exp)) F("8.3 · el alta desde el chat manda los filtros del mapa a perfil_busqueda");
    // 8.4 · La asesoría no conoce los filtros del mapa: ni los recibe ni los lee (ningún filtro del mapa puede cambiar el perfil).
    if (!app || /\bfiltros\b/.test(sinComentarios(app))) F("8.4 · la asesoría lee los filtros del mapa");
    // 8.5 · Los 3 mejores salen de las respuestas, no del mapa: el pedido es pedidoPerfil(e).
    if (!/fetch\("\/api\/asesoria\/tres", \{ method: "POST", headers: \{ "Content-Type": "application\/json" \}, body: JSON\.stringify\(pedidoPerfil\(e\)\) \}\)/.test(app)) F("8.5 · los 3 mejores no se piden con las respuestas del chat");
    // 8.6 · La vista: con «fuera», el mapa de siempre; «dentro», la intersección; «perfil», sus deptos del universo entero.
    if (!/const modoVista = filtroAsesoria\?\.ids && filtroAsesoria\.perfil \? vistaPerfil\(\{ filtros, comunasPerfil: filtroAsesoria\.perfil\.comunas \}\) : null;/.test(exp)
      || !/if \(ids && modoVista === "perfil"\) return comprarBase\.filter\(\(p\) => ids\.has\(p\.avisoId\)\);/.test(exp) || !/if \(ids && modoVista === "dentro"\) return visibles\.filter\(\(p\) => ids\.has\(p\.avisoId\)\);/.test(exp)) F("8.6 · el mapa no distingue perfil, dentro y fuera");

    // ── 9 · LA CUENTA DESDE «VER ESTE DEPTO» (lámina 08): el perfil se guarda en el alta y se abre el depto ──
    const Ab = await import("../../../src/lib/explorar/abierto") as unknown as Record<string, any>;
    const pedidoOk = Est.pedidoPerfil(e5);
    const filtrosChat = VP.filtrosPerfilDelChat ? VP.filtrosPerfilDelChat({ comunas: ["Ñuñoa"], topeUF: 3550 }) : null;
    const pp = Ab.perfilDelPedido({ puerta: "E", filtros: filtrosChat, asesoria: pedidoOk });
    if (!pp.ok || !pp.perfil.asesoria || pp.perfil.precio_max_uf !== 3550 || (pp.perfil.comunas ?? []).join() !== "Ñuñoa") F("9.1 · lo pendiente del alta no lleva las respuestas del chat con la búsqueda del chat");
    const ppMal = Ab.perfilDelPedido({ puerta: "E", filtros: filtrosChat, asesoria: { experiencia: "x" } });
    if (!ppMal.ok || "asesoria" in ppMal.perfil) F("9.1 · unas respuestas inválidas viajan con lo pendiente");
    // 9.2 · El alta guarda el perfil del chat ANTES de responder, en la cuenta nueva y en la que ya existía; perfil_busqueda nunca lo recibe.
    const Orden = await import("../../../src/lib/deptos/alta-orden") as unknown as Record<string, any>;
    for (const existe of [false, true]) {
      const visto: { asesoria: unknown; perfil: Record<string, unknown> | null; antesDeResponder: boolean } = { asesoria: null, perfil: null, antesDeResponder: false };
      let respondio = false;
      const ok = <T,>(v: T) => async () => v;
      const piezas = {
        pendiente: ok({ existe, creadoAt: "2026-12-02T10:00:00Z", perfil: { comunas: ["Ñuñoa"], precio_max_uf: 3550, asesoria: pedidoOk } }), reclavarGoogle: null,
        repetida: ok(null), existente: ok({ comunasNuevas: [], comunas: ["Ñuñoa"] }),
        perfilSiFalta: async (perfil: Record<string, unknown>) => { visto.perfil = perfil; return "creado"; },
        guardarAsesoria: async (a: unknown) => { await new Promise((r) => setTimeout(r, 20)); visto.asesoria = a; visto.antesDeResponder = !respondio; },
        filaDelDia: ok(undefined), creditos: ok(undefined), puerta: ok({ puerta: "E", invitacionUsada: false }), esPrueba: ok(false),
        regalo: async () => ({ estado: "otorgar", vence: "2027-01-01T00:00:00Z" }), vueltaDelDia: ok(undefined), atribucion: async () => undefined, meta: async () => undefined, borrarPendiente: ok(undefined), posthog: async () => undefined,
      };
      await Orden.ordenarAlta(piezas, { cuentaCreadaAt: existe ? "2026-01-01T00:00:00Z" : "2026-12-02T10:00:05Z", cuentaNueva: !existe, busquedaDe: () => null, espejoDe: () => null }, () => {}, { esperaRegaloMs: 0 });
      respondio = true;
      const cual = existe ? "la cuenta que ya existía" : "la cuenta nueva";
      if (!visto.asesoria || !visto.antesDeResponder) F(`9.2 · en ${cual} el perfil del chat no se guarda en el alta (o se guarda después de responder)`);
      if (!existe && (!visto.perfil || "asesoria" in visto.perfil)) F("9.2 · perfil_busqueda recibe las respuestas del chat");
    }
    const altaSrv = leer("src/lib/deptos/alta-servidor.ts");
    if (!/guardarAsesoria: \(asesoria\) =>/.test(altaSrv) || !/await guardarPerfilAsesoria\(admin, user\.id, v\.pedido, \{ esPrueba: acceso\.prueba \}\);/.test(altaSrv) || !/guardarPerfilAsesoria\(/.test(leer("src/app/api/asesoria/perfil/route.ts"))) F("9.2 · el alta y el cierre con cuenta no guardan el perfil con la misma función");
    // 9.3 · Después del alta se abre el depto tocado: la vuelta «ver» abre su pop-up (con el regalo de siempre).
    if (!(Ab.MOTIVOS_REGISTRO as string[]).includes("ver") || Ab.accionDeVuelta(new URLSearchParams("a=x1&hacer=ver"))?.motivo !== "ver") F("9.3 · no existe la vuelta «ver»");
    // ⚠ ACTA (04-dic-2026, las dos puertas de un depto): tras el alta el depto se abre directo con el regalo (analizar); solo sin saldo pasa
    // por el pop-up de compra. Y la vuelta «invertir» retoma la segunda puerta en el mismo depto.
    if (!/if \(it && v\.motivo === "ver"\) \{ if \(cuenta\.saldo\.tipo === "sin"\) pedirAnalisis\(it\); else void analizar\(it\); \}/.test(exp)) F("9.3 · al volver del alta no se abre el depto tocado");
    if (!/if \(it && v\.motivo === "invertir"\) invertirCon\(it\);/.test(exp)) F("9.3 · al volver del alta por «Invertir con Franco» no se retoma la firma del mismo depto");
    // 9.4 · La hoja de la cuenta: los textos de la lámina, Google y el correo con el código en la misma hoja, sin enlace por correo.
    const K = Rec.CHAT_COPY?.cuenta ?? {};
    if (K.titulo !== "Guardo tu perfil y te abro este depto" || K.cuerpo !== "Crea tu cuenta gratis. El primer depto va de regalo." || K.perfil !== "TU PERFIL DE INVERSIÓN" || K.google !== "Continuar con Google" || K.correo !== "Usar mi correo" || K.ahoraNo !== "Ahora no") F("9.4 · la hoja de la cuenta no dice lo de la lámina 08");
    // ⚠ ACTA (04-dic-2026, las dos puertas de un depto): con motivo «invertir» la hoja dice su título y su cuerpo (la orden no tiene costo);
    // con cualquier otro, los de la lámina 08.
    for (const k of ["perfil", "google", "correo", "ahoraNo"]) if (!new RegExp(`\\{K\\.${k}\\}`).test(cuentaTsx)) F(`9.4 · la hoja no dibuja «${k}»`);
    if (!/\{p\.motivo === "invertir" \? K\.cuerpoInvertir : K\.cuerpo\}/.test(cuentaTsx) || K.cuerpoInvertir !== "Crea tu cuenta gratis. Firmar la orden no tiene costo.") F("9.4 · la hoja no dibuja «cuerpo»");
    // El título (pasada del 03-dic-2026, punto 5): el de la lámina cuando abre un depto; «Guardo tu perfil y te aviso» solo cuando la
    // abre el «Sí, avísame» de la conversación (motivo «aviso»). Fuera de esa rama, sigue siendo el de la lámina.
    if (!/\{p\.motivo === "aviso" \? K\.tituloAviso : p\.motivo === "invertir" \? K\.tituloInvertir : K\.titulo\}/.test(cuentaTsx) || K.tituloAviso !== "Guardo tu perfil y te aviso" || K.tituloInvertir !== "Guardo tu perfil y seguimos con la orden") F("9.4 · la hoja no dibuja «titulo» (el de la lámina, o el de aviso solo con motivo «aviso»)");
    if (!cuentaTsx || /emailRedirectTo/.test(cuentaTsx) || !/signInWithOtp\(\{ email: c, options: \{ shouldCreateUser: true \} \}\)/.test(cuentaTsx)) F("9.4 · el correo manda un enlace en vez de solo el código");
    if (!/asesoria: p\.asesoria/.test(cuentaTsx) || !/motivo: p\.motivo === "invertir" \? "invertir" : "ver"/.test(cuentaTsx)) F("9.4 · la hoja no manda las respuestas del chat o no vuelve a abrir el depto");
    if (!/<HojaCuenta /.test(exp)) F("9.4 · «Ver este depto» sin cuenta no abre la hoja 08");
    // 9.5 · La tarjeta sin cuenta dice «Ver este depto».
    const MT = await import("../../../src/lib/explorar/mapa-todos") as unknown as Record<string, any>;
    if (MT.TARJETA_COPY?.verGratis !== "Ver este depto") F("9.5 · la tarjeta sin cuenta no dice «Ver este depto»");
    // 9.6 · Los 3 mejores sin cuenta: solo los id, con el tope del aporte; lo borroso no llega al navegador.
    const rutaTres = leer("src/app/api/asesoria/tres/route.ts");
    const jsons = rutaTres.split("\n").filter((l) => /NextResponse\.json\(/.test(l)).map((l) => l.slice(l.indexOf("NextResponse.json(")));
    if (!/topeAporte\(admin, \{ sesion: sesionAsesoria\(/.test(rutaTres) || !jsons.some((j) => /^NextResponse\.json\(\{ ids: tres\.map\(\(e\) => e\.c\.id\) \}/.test(j)) || jsons.some((j) => /precio|flujo|arriendo|cap/i.test(j))) F("9.6 · la ruta de los 3 mejores devuelve algo más que los id o no usa el tope del aporte");
    if (!tresTsx || !/p\.sinCuenta \? <i className="as-borroso" aria-hidden="true" \/>/.test(tresTsx)) F("9.6 · sin cuenta la tarjeta de los 3 dibuja cifras en vez del borroso fijo");

    // ── 10 · EL ALTO FIJO DEL CHAT (láminas 02 y 02b): la hoja no cambia de alto; con el teclado solo se achican los mensajes ──
    // ACTA (tanda 6, B3, 10-dic-2026): el borde de arriba sigue a 76 px sin teclado (el respaldo de la variable); con el teclado del iPhone
    // la hoja se coloca en el rectángulo visible (arriba = offsetTop + 12, alto = el visible − 12), porque Safari desplaza la página.
    if (!/\.as-hoja \{[^}]*position: fixed;[^}]*top: var\(--as-hoja-top, 76px\);[^}]*bottom: 0;/.test(css)) F("10 · la hoja del chat no es fija con su borde arriba a 76 px");
    if (!/\.as-hoja\.as-con-teclado \{ bottom: auto; height: var\(--as-hoja-h\); padding-bottom: 0; \}/.test(css)) F("10 · con el teclado, la hoja no toma el alto de lo que se ve");
    {
      const tsxT = sinComentarios(leer("src/app/explorar/asesoria/asesoria.tsx"));
      if (!/setProperty\("--as-hoja-top", `\$\{Math\.round\(vv\.offsetTop \+ HOJA_TOP_TECLADO_PX\)\}px`\)/.test(tsxT) || !/setProperty\("--as-hoja-h", `\$\{Math\.round\(vv\.height - HOJA_TOP_TECLADO_PX\)\}px`\)/.test(tsxT)) F("10 · con el teclado, la hoja no se coloca en el rectángulo visible (offsetTop y alto del visualViewport)");
      // B4 (tanda 6, 10-dic-2026): la burbuja sobre el mapa es corta y entera. Con el motivo largo dice lo que sigue al «; » y la pregunta;
      // nunca corta en el punto de miles («UF 1.590»: en el teléfono salió «590 y ninguno te alcanza; …»).
      const bL = fraseBurbuja("Cerca de Tobalaba convienen 30, pero con tu perfil llegas hasta UF 1.590 y ninguno te alcanza; cerca de Baquedano, a 5 estaciones, te alcanzan 4 y rinden parecido. ¿Te los muestro?");
      if (bL !== "Cerca de Baquedano, a 5 estaciones, te alcanzan 4 y rinden parecido. ¿Te los muestro?" || bL.length > BURBUJA_MAX) F(`10 · la burbuja con el motivo largo no queda corta y entera («${bL}»)`);
      const bC = fraseBurbuja("Con tu perfil llegas hasta UF 1.590. ¿Te muestro dónde sí?");
      if (bC !== "Con tu perfil llegas hasta UF 1.590. ¿Te muestro dónde sí?") F(`10 · la burbuja corta en el punto de miles («${bC}»)`);
      // El cartel con el perfil (láminas 17 y 17b): ninguno, algunos (con «Solo los que me alcanzan») y «todos en color» con la forma de volver.
      const cN = cartelVista({ n: 0, etiqueta: "cerca de Tobalaba", grises: Array(30).fill("x"), convienen: 30, topeUF: 1590 });
      const cA = cartelVista({ n: 13, etiqueta: "cerca de Lo Ovalle", grises: Array(51).fill("x"), convienen: 64, topeUF: 1590 });
      const cT = cartelVista({ n: 64, etiqueta: "cerca de Lo Ovalle", grises: [], convienen: 64, topeUF: 1590, todos: true });
      if (cN?.titulo !== "Cerca de Tobalaba convienen 30" || !/llegas hasta UF 1\.590 y ninguno te alcanza/.test(cN.texto) || cN.boton) F(`10 · el cartel de «ninguno» no es el de la lámina 17 (${JSON.stringify(cN)})`);
      if (cA?.texto !== "Te alcanzan 13. Los otros 51 se ven en gris." || cA.boton !== CARTEL_COPY.soloAlcanzan) F(`10 · el cartel de «algunos» no es el de la lámina 17b (${JSON.stringify(cA)})`);
      if (cT?.boton !== CARTEL_COPY.soloAlcanzan || !cT.lente) F(`10 · con «todos en color» el cartel no trae la forma de volver (${JSON.stringify(cT)})`);
      if (cartelVista({ n: 30, etiqueta: "cerca de Tobalaba", grises: [], convienen: 30, topeUF: null })) F("10 · sin perfil sale el cartel (debe ser la pastilla de siempre)");
      // Los grises llegan al mapa (en local Google no dibuja pines, así que esto no lo ve la revisión visual): la vista de Franco los suma a
      // `ids` (así `todos` los dibuja y la tarjeta los encuentra) y la capa los marca con la clase «gris» y su precio.
      const apG = leer("src/app/explorar/asesoria/asesoria.tsx"), cliG = leer("src/app/explorar/explorar-cliente.tsx");
      if (!/const ids = new Set\(\[\.\.\.\(vistaFranco\?\.ids \?\? \[\]\), [^\n]*\.\.\.\(grisesVista \?\? \[\]\)\]\);/.test(apG)) F("10 · los grises no van en los ids del mapa (no se dibujan ni se pueden tocar)");
      if (!/filtroAsesoria\?\.grises\?\.has\(it\.id\)\s*(?:\/\/[^\n]*\n\s*)*\? \{ \.\.\.it, clase: "gris" as const, texto: textoCifraPin\(todos\[i\], claseDePin\(todos\[i\]\), filtros\.cifra, uf, true\)/.test(cliG)) F("10 · la capa no marca los grises con su clase y su precio");
    }
    if (!/\.as-hoja \{[^}]*padding-bottom: var\(--as-teclado, 0px\);/.test(css)) F("10 · con el teclado la hoja no deja lugar abajo (el campo quedaría tapado)");
    if (!/\.as-hilo \{[^}]*flex: 1 1 auto;[^}]*min-height: 0;[^}]*overflow-y: auto;/.test(css) || !/\.as-hilo > :first-child \{ margin-top: auto; \}/.test(css)) F("10 · los mensajes no son lo único que se achica");
    if (/\.as-hoja\[data-[^\]]*\][^{]*\{[^}]*\b(top|height|max-height|min-height)\s*:/.test(css)) F("10 · el alto de la hoja cambia según la pregunta o el modo");
    if (!/@media \(min-width: 768px\) \{[^@]*\.as-hoja \{[^}]*width: 400px;/.test(css) || !/@media \(min-width: 768px\) \{[^@]*\.as-ver-mapa \{ display: none; \}/.test(css)) F("10 · en el computador el chat no es un panel de 400 px sin «Ver el mapa»");
    if (!/hoja\.style\.setProperty\("--as-teclado", `\$\{Math\.round\(tapa\)\}px`\)/.test(app) || !/vv\.addEventListener\("resize", ajustar\)/.test(app) || !/if \(hilo\) hilo\.scrollTop = Math\.max\(0, hilo\.scrollHeight - hilo\.clientHeight - desdeAbajo\);/.test(app)) F("10 · con el teclado abierto la última pregunta no queda a la vista");
    // ⚠ ACTA (04-dic-2026, prueba del teléfono, punto 10): al abrir o cerrar el teclado la conversación ya no salta al final: queda anclada por
    // abajo a lo que se veía (desdeAbajo). Con la vista al fondo —lo normal al escribir— es lo mismo que antes: lo último sobre el campo.
    // 10.1 · Lámina 04: eligiendo comunas no hay pines, y el mapa se encuadra una vez donde están los deptos que le alcanzan (no en la
    // caja fija de Gran Santiago). La asesoría manda esos ids, el cliente los vuelve puntos y el mapa los usa solo si no hay pines.
    const mpE = leer("src/app/explorar/mapa-explorar.tsx");
    if (!/encuadreEn: e\?\.eligiendo === "comunas" && alcanzan \? new Set\(alcanzan\.map\(\(x\) => x\.avisoId\)\) : null,/.test(app)
      || !/return ids && ids\.size \? comprarBase\.filter\(\(p\) => ids\.has\(p\.avisoId\)\) : null;/.test(exp) || !/encuadrarEn=\{puntosEncuadre\}/.test(exp)
      || !/: itemsRef\.current\.length \? itemsRef\.current : \(encuadrarEnRef\.current \?\? \[\]\);/.test(mpE)) F("10.1 · eligiendo comunas el mapa no se encuadra donde están los deptos que le alcanzan");
    const sonda = leer("scripts/eval/golden/franco-celular-alto-sonda.ts");
    if (!/w: 390, h: 470/.test(sonda)) F("10 · la sonda del alto no mide 390 × 470 (el teclado abierto)");

    // ── 11 · LO QUE SIGUE VIGENTE DE LA PRIMERA VERSIÓN (tal cual) ──
    // 11.1 (antes 8.1) · El chat de verdad tiene los precios que la medición le da.
    const PV = Precios as unknown as Record<string, any>;
    const lineaSet = (leer("scripts/eval/franco-conversa/set.mjs").match(/^- precios_vigentes:.*$/m) ?? [""])[0].trim();
    if (!lineaSet || typeof PV.lineaPreciosVigentes !== "function" || PV.lineaPreciosVigentes() !== lineaSet) F("11.1 · los precios del chat de verdad no son los que mide el gate");
    if (!/h\.push\(lineaPreciosVigentes\(\)\);/.test(leer("src/lib/franco-conversa/datos-servidor.ts"))) F("11.1 · el chat de verdad no le pasa los precios vigentes a Franco");
    const CR = await import("../../../src/lib/franco-conversa/criterio");
    const CRx = CR as unknown as Record<string, any>;
    const PRx = Prompt as unknown as Record<string, any>;
    const TUx = Turno as unknown as Record<string, any>;
    const datos9 = leer("src/lib/franco-conversa/datos-servidor.ts");
    // 11.2 (antes 9.1) · Plusvalía por comuna apagada.
    if (PRx.INTERRUPTORES?.plusvaliaComuna !== false) F("11.2 · la plusvalía por comuna no está apagada");
    if (!/plusvalia_por_comuna: APAGADA/.test(PRx.lineasInterruptores?.() ?? "")) F("11.2 · el prompt no dice que la plusvalía por comuna está apagada");
    if (CRx.PLUSVALIA_COMUNA_APAGADA !== !PRx.INTERRUPTORES?.plusvaliaComuna) F("11.2 · el espejo del interruptor en criterio.ts no coincide con el del prompt");
    if (!/if \(subio && INTERRUPTORES\.plusvaliaComuna\) h\.push\(/.test(datos9) || !/!INTERRUPTORES\.plusvaliaComuna \? null : pl \?/.test(datos9)) F("11.2 · los datos del chat todavía llevan la plusvalía de las comunas");
    if (/plusval[ií]a_comuna:|Donde más ha subido/.test(leer("scripts/eval/franco-conversa/set.mjs"))) F("11.2 · los datos de la medición todavía llevan la plusvalía por comuna");
    const conchali = "No hay una comuna que gane en las dos cosas. Donde más ha subido el precio es Conchalí, 9,4 % al año sobre la UF. En todas hay deptos que convienen.";
    if (!TUx.PLUSVALIA_COMUNA?.test(conchali) || TUx.PLUSVALIA_COMUNA?.test("Si sube 3 % al año sobre la UF, conviene igual.")) F("11.2 · el detector de plusvalía por comuna no caza «Conchalí 9,4 %» o caza un escenario");
    const limpia = TUx.sinPlusvaliaComuna?.(conchali) ?? "";
    if (/Conchalí|9,4/.test(limpia) || !limpia.endsWith(PRx.PLUSVALIA_SIN_COMUNA)) F("11.2 · si el modelo insiste, la plusvalía de la comuna igual llega a la pantalla");
    if (typeof TU.ejecutarTurno === "function") {
      const falso9 = (json: unknown) => ({ messages: { stream: () => ({ on: () => undefined, finalMessage: () => Promise.resolve({ usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: "text", text: JSON.stringify(json) }] }) }) } });
      const r9t = await TU.ejecutarTurno({ md: leer("src/lib/franco-conversa/criterio-de-franco.md"), partes: { fija: "F", variable: "V" }, pregunta: "¿Qué comuna me recomiendas?", perfil: {}, plazoMs: 60000,
        cliente: falso9({ fila: "F11", respuesta: conchali }) }).catch((er: Error) => ({ error: er.message }));
      if (r9t.error || /Conchalí|9,4/.test(r9t.visible ?? "")) F(`11.2 · la plusvalía de una comuna llega a la pantalla aunque el modelo insista (${r9t.error ?? r9t.visible})`);
      // 11.3 (antes 9.2) · «créditos», nunca «análisis»; la ambigua de «¿Cuánto cuesta?» siempre con «¿Cuánto cobra Franco?».
      const r9b = await TU.ejecutarTurno({ md: leer("src/lib/franco-conversa/criterio-de-franco.md"), partes: { fija: "F", variable: "V" }, pregunta: "¿Cuánto cuesta?", perfil: {}, plazoMs: 5000,
        cliente: falso9({ fila: "ambigua", respuesta: "¿Qué quieres saber?", opciones: ["¿Cuánto cuesta un depto que conviene?", "¿Cuánto cuesta ver un depto?", "¿Con cuánta plata se parte para comprar un depto usado en Santiago?"] }) }).catch(() => null);
      if (!r9b || !r9b.opciones?.includes("¿Cuánto cobra Franco?") || r9b.opciones.some((o: string) => o.length > 40)) F("11.3 · la ambigua de «¿Cuánto cuesta?» no lleva «¿Cuánto cobra Franco?» o trae opciones largas");
    }
    if (/an[aá]lisis/i.test(leer("src/lib/franco-conversa/precios.ts").split("return `")[1] ?? "x análisis") || !TUx.ANALISIS?.test("usa 1 análisis")) F("11.3 · lo que el chat toma de los precios dice «análisis», o el turno no lo caza");
    // 11.4 (antes 9.3) · Lo que ya se sabe no se pregunta.
    const filas9 = CRx.filasDelCriterio?.(leer("src/lib/franco-conversa/criterio-de-franco.md")) ?? [];
    const filaDe9 = (d: RegExp) => filas9.find((x: { devuelve?: string }) => x.devuelve && d.test(x.devuelve));
    const boletas = filaDe9(/^¿Hace cuánto trabajas con boletas/), comparar = filaDe9(/^¿Quieres comparar con otra comuna/), conQuien = filaDe9(/^¿Comprarías con alguien/), plata = filaDe9(/^¿Hasta cuánto puedes poner/);
    if (!boletas || CRx.preguntaDeVuelta(boletas, {}, [], ["Trabajo con boletas hace un año, ¿me dan crédito?"]) !== null || CRx.preguntaDeVuelta(boletas, {}, [], ["Trabajo con boletas, ¿me dan crédito?"]) === null) F("11.4 · Franco pregunta hace cuánto trabaja con boletas a quien ya lo dijo (o ya no lo pregunta nunca)");
    if (!comparar || CRx.preguntaDeVuelta(comparar, {}, []) !== null) F("11.4 · con la plusvalía por comuna apagada, Franco invita a comparar comunas");
    if (!conQuien || CRx.preguntaDeVuelta(conQuien, { compra: "solo" }, []) !== null) F("11.4 · Franco pregunta si compraría con alguien a quien ya lo dijo");
    if (!plata || CRx.preguntaDeVuelta(plata, {}, [], ["¿Está mal poner plata?"], "aporte") !== null) F("11.4 · en la plata al mes, Franco repite la pregunta que hace el chat");
    if (!/dichoPorLaPersona: historialValido\(b\.historial\)\.map\(\(t\) => t\.q\), paso,/.test(leer("src/app/api/asesoria/preguntar/route.ts"))) F("11.4 · la ruta no le pasa al turno lo que la persona ya escribió ni el paso");
    if (!/paso: pasoDe\(e\)/.test(app)) F("11.4 · el chat no le dice a Franco en qué parte va");
    // 11.5 (antes 10.2–10.4) · La frase fija de la plusvalía.
    if (!/^Todavía no tengo un dato firme de cuánto ha subido cada comuna/.test(PRx.PLUSVALIA_SIN_COMUNA ?? "") || !PRx.ESCONDE?.test("Cuál ha subido más de valor no te lo digo por ahora.") || PRx.ESCONDE?.test("No te lo puedo asegurar.")) F("11.5 · la plusvalía suena a que Franco esconde algo");
    if (!/!plusvalia && !analisis && !esconde\) \|\| intentos > REINTENTOS_LARGO\) break;/.test(leer("src/lib/franco-conversa/turno.ts"))) F("11.5 · el turno no pide otra versión cuando suena a que esconde algo");
    if (TUx.sinPlusvaliaComuna?.("Rinde 5,8 %. Cuál ha subido más de precio todavía no tengo un dato firme: la miro depto por depto.") !== `Rinde 5,8 %. ${PRx.PLUSVALIA_SIN_COMUNA}`) F("11.5 · la frase de la plusvalía no queda tal cual cuando el modelo la invierte");
    if (typeof TUx.sinRespuestaFirme !== "function" || TUx.sinRespuestaFirme(PRx.PLUSVALIA_SIN_COMUNA ?? "") || TUx.sinRespuestaFirme("Cuál ha subido más de precio todavía no tengo un dato firme: la miro depto por depto.") || !TUx.sinRespuestaFirme("Para eso no tengo una respuesta firme.") || !/const sinRespuesta = !ambigua && sinRespuestaFirme\(json\.respuesta\);/.test(leer("src/lib/franco-conversa/turno.ts"))) F("11.5 · la frase de la plusvalía saca el botón del equipo y se anota como pregunta sin respuesta");
    // ═══ v2.1 (02-dic-2026, correcciones tras la prueba de Fabrizio en su teléfono). Cada sección se escribió EN ROJO antes de su código. ═══
    // ── 12 · UN SOLO HILO, UN TURNO A LA VEZ (punto 1) ──
    const eT: any = { ...Est.ESTADO_INICIAL, experiencia: "primera", objetivo: "ambas", lupa: "prefiero", numeros: { tipoRenta: "contrato" } };
    // 12.1 · Una duda no trae la pregunta del guion detrás: el hilo termina en lo que dijo Franco de la duda (la vuelta es un mensaje propio).
    const h12 = typeof Rec.armarHilo === "function" ? Rec.armarHilo(eT, [{ id: 1, ancla: 2, pos: "antes" }, { id: 2, ancla: 2, pos: "antes" }]) : [];
    if (h12[h12.length - 1]?.tipo !== "extra" || h12.some((x: any) => x.repetida)) F("12.1 · después de una duda el hilo repite solo la pregunta del guion (aunque Franco siga escribiendo)");
    // 12.2 · Cuándo se cierra una duda: la respuesta llegó entera y no termina preguntándole algo a la persona ni ofrece opciones.
    if (typeof Rec.dudaCerrada !== "function") F("12.2 · no existe dudaCerrada (cuándo se cierra una duda)");
    else {
      if (!Rec.dudaCerrada({ texto: "Sí: el pie puede ser en UF o en pesos.", opciones: [] })) F("12.2 · una respuesta afirmativa no cierra la duda");
      if (Rec.dudaCerrada({ texto: "Depende del banco. ¿Tu renta es con contrato?", opciones: [] }) || Rec.dudaCerrada({ texto: "¿Qué quieres saber?", opciones: ["a", "b"] })) F("12.2 · una respuesta que termina en pregunta (o con opciones) cierra la duda y el guion no espera");
      if (Rec.dudaCerrada({ texto: "Sí. ¿Seguimos?", opciones: [] }) !== false) F("12.2 · «¿Seguimos?» al final no deja la duda abierta");
    }
    // 12.3 · La vuelta: una frase corta que repite la pregunta, sin el acuse anterior («Bien, partimos de cero»).
    if (typeof Rec.reencauce !== "function") F("12.3 · no existe reencauce (la vuelta al guion)");
    else {
      if (Rec.reencauce("pie", eT) !== "Volvamos a lo del pie: ¿cuánto tienes hoy?") F("12.3 · la vuelta al pie no es «Volvamos a lo del pie: ¿cuánto tienes hoy?»");
      if (/partimos de cero/i.test(Rec.reencauce("tipoRenta", eT)) || !/^Volvamos a /.test(Rec.reencauce("tipoRenta", eT))) F("12.3 · la vuelta repite el acuse anterior");
      for (const k of ["experiencia", "tipoRenta", "renta", "compra", "renta2", "tipoRenta2", "edad", "pie", "plataPie", "financiamiento", "deudas", "preaprobado", "donde", "plata"]) if (!/^Volvamos a .+\?$/.test(Rec.reencauce(k, eT) ?? "")) F(`12.3 · «${k}» no tiene su vuelta`);
    }
    // 12.4 · La pantalla: con la duda abierta (o mientras Franco escribe) se va la forma de la pregunta y queda solo el campo neutro; la vuelta
    // se agrega como mensaje cuando la duda se cierra; al subir en el hilo, las opciones no se ven.
    const ap = sinComentarios(app);
    if (!/const enCharla = /.test(ap) || !/enCharla \? <>\{conCharla && <CampoDuda /.test(ap)) F("12.4 · con la duda abierta la pantalla sigue mostrando las opciones o el campo del monto");
    // Acta v2.2 (punto 2): la duda se juzga sobre el texto FINAL del turno (muestraDelTurno), no sobre m.visible leído aparte.
    if (!/dudaCerrada\(\{ texto: final, opciones: m\.opciones \?\? \[\] \}\)/.test(ap) || !/\? reencauce\(kk, ahora\)/.test(ap)) F("12.4 · al cerrarse la duda Franco no vuelve con la pregunta como mensaje nuevo");
    if (!/!alFondo/.test(ap) || !/onScroll=\{alMoverHilo\}/.test(ap)) F("12.4 · al subir en el hilo las opciones de la pregunta pendiente siguen a la vista");
    if (!/key=\{`\$\{pregunta\.clave\}\$\{cambio \? "-c" : ""\}-\$\{vueltas\}`\}/.test(ap)) F("12.4 · al volver a una pregunta de monto el campo no vuelve solo al modo numérico");
    // 12.5 · Un solo Franco: las respuestas de la charla con la misma burbuja que el guion (sin color propio).
    const cssA = leer("src/app/explorar/asesoria/asesoria.css");
    if (/\.as-charla-par[^{]*\.as-bf[^{]*\{[^}]*(background|color|border)/.test(cssA) || /\[data-asesoria="charla-respuesta"\][^{]*\{[^}]*(background|color)/.test(cssA)) F("12.5 · las respuestas de la charla tienen otro color que el guion");

    // ── 13 · EL ACUSE DE RECIBO (punto 2) ──
    const r13 = Rec.aplicarMonto({ ...eT, numeros: { ...eT.numeros, renta: "r3", compra: "solo", edad: "e2", montos: { renta: 2_500_000, edad: 35 } } }, "pie", 33_000_000, "$", 41_454, "$33.000.000");
    if (!r13.ok) F("13 · el pie en pesos no se acepta");
    else {
      if (r13.e.numeros.montos?.pie !== 796) F("13.1 · el pie en pesos no se guarda en UF (33.000.000 / 41.454 = UF 796)");
      if (Rec.textoRespuesta("pie", r13.e) !== "$33.000.000") F("13.1 · el mensaje de la persona no muestra el pie en pesos, como lo escribió");
      if (!/^Perfecto, unas UF 796\. ¿Cuánto te financia el banco\?/.test(Rec.preguntaDe("financiamiento", r13.e).texto)) F("13.2 · Franco no acusa recibo del pie en UF antes de preguntar («Perfecto, unas UF 796.»)");
      if (/Perfecto/.test(Rec.reencauce?.("financiamiento", r13.e) ?? "Perfecto")) F("13.3 · la vuelta repite el acuse");
      const r13b = Rec.aplicarMonto({ ...r13.e, numeros: { ...r13.e.numeros, financiamiento: 80 } }, "deudas", 0, "$", 41_454, "$0");
      if (!r13b.ok || !/^Bien, sin otras deudas\. /.test(Rec.preguntaDe("preaprobado", r13b.e).texto) || Rec.textoRespuesta("deudas", r13b.e) !== "Ninguna") F("13.4 · sin deudas Franco no lo acusa («Bien, sin otras deudas.»)");
      const r13c = Rec.aplicarMonto(eT, "renta", 2_500_000, "$", 41_454, "2,5 millones");
      if (!r13c.ok || Rec.textoRespuesta("renta", r13c.e) !== "2,5 millones" || !/^Anoto \$2\.500\.000\. /.test(Rec.preguntaDe("compra", r13c.e).texto)) F("13.5 · dicho con palabras, la burbuja no dice lo que escribió o Franco no confirma el monto");
      if (/^Perfecto|^Anoto|^Bien/.test(Rec.preguntaDe("compra", Rec.aplicarMonto(eT, "renta", 2_500_000, "$", 41_454, "$2.500.000").e).texto)) F("13.6 · Franco acusa recibo de un monto escrito en cifras, sin que aporte nada");
    }
    if (!/aplicarMonto\(e, k, r\.valor, r\.unidad, agregados\?\.uf \?\? null, r\.texto\)/.test(ap)) F("13 · la pantalla no guarda lo que escribió la persona");

    // ── 14 · EL RITMO (punto 3) ──
    if (typeof Rec.pausaDe !== "function") F("14 · no existe pausaDe (el tiempo de «escribiendo» del guion)");
    else if (!(Rec.pausaDe("Sí.") >= 500 && Rec.pausaDe("x".repeat(140)) > Rec.pausaDe("Sí.") && Rec.pausaDe("x".repeat(2000)) <= 1800)) F("14 · la pausa no crece con el largo o no tiene tope");
    if (!/const escribiendoGuion = /.test(ap) || !/escribiendoGuion \? null : /.test(ap)) F("14 · mientras Franco escribe una pregunta del guion se ve la forma de responder");

    // ── 15 · LA BIENVENIDA, ELEGIR COMUNAS Y LO QUE SIGUE DESPUÉS DEL CIERRE (puntos 4, 5 y 6) ──
    if (!/lista=\{!compartido\}/.test(exp)) F("15.1 · la bienvenida (01) no aparece al entrar al mapa");
    if (!/\{ todas: true, comunas: comunasElegidas, conteos: porComuna \?\? undefined \}/.test(ap)) F("15.2 · eligiendo comunas el número se ve solo en las ya elegidas");
    const mp15 = sinComentarios(leer("src/app/explorar/mapa-explorar.tsx"));
    if (!/cederNombresAlNumero\(dRef, conteosRef\.current/.test(mp15) || !/dRef\.nombres = dRef\.nombres\.filter\(/.test(mp15) || !/lugarNombre\.get\(/.test(mp15)) F("15.2 · el número de la comuna se monta sobre el nombre del mapa en vez de reemplazarlo");
    if (!/elegidas\.has\(c\.n\) \? ESTILO_NUMERADOS\.etiqueta : ESTILO_NUMERADOS\.etiquetaOtra/.test(mp15)) F("15.2 · la comuna elegida no se distingue de las otras");
    if (typeof Rec.opcionesCierre !== "function") F("15.3 · no existe opcionesCierre");
    else {
      const ids = (o: any) => Rec.opcionesCierre(o).map((x: any) => x.id).join();
      if (ids({ hayDeptos: true, tresVistos: false }) !== "tres,cambiar" || ids({ hayDeptos: true, tresVistos: true }) !== "cambiar" || ids({ hayDeptos: false, tresVistos: false }) !== "cambiar") F("15.3 · «Muéstrame los 3 mejores» se vuelve a ofrecer después de mostrarlos");
    }
    if (!/opcionesCierre\(\{ hayDeptos: !!calzan && calzan\.length > 0, tresVistos: tres != null \}\)/.test(ap)) F("15.3 · la pantalla no usa opcionesCierre con los 3 ya vistos");
    if (VP.VISTA_COPY?.tresLinea !== "Estos son tus 3 mejores. Toca uno para verlo, o pregúntame por cualquiera.") F("15.4 · en la 07 Franco no dice «Estos son tus 3 mejores…»");
    const bloqueTres = (ap.split('data-asesoria="tres"')[1] ?? "").split("abajoPieza = (")[0];
    // Acta v2.2 (punto 3): el asa sola no se veía ni se entendía; en la 07 vuelve al chat el botón «Volver al chat» de la cabecera plegada.
    // ⚠ ACTA (09-dic-2026, pasada sobre a1815666, punto 3): la cabecera plegada lleva además «Volver al de X» mientras elige.
    // ⚠ ACTA (09-dic-2026, corrección de la tanda 1 a mediodía, lámina 14: Franco es el círculo). La franja de la conversación salió; en la
    // 07 vuelve al chat el círculo de Franco, encima de la fila de los 3, con su frase «Estos son tus 3 mejores…» (verTres ⇒ tresLinea).
    if (!/<div className="as-circulo-fila">\{burbujaEl\}\{fab\}<\/div>/.test(bloqueTres) || !/: verTres \? VISTA_COPY\.tresLinea\r?\n/.test(ap)) F("15.4 · en la 07 no hay forma de volver al chat (sin el círculo de Franco ni su línea)");
    // Salvo que Franco haya mostrado el mapa sin ellos («Verlos todos en el mapa», 05-dic-2026: fueraTres, guarda 18w de FRANCO-BASE).
    // ⚠ ACTA (09-dic-2026, lámina 14): en el teléfono; en el computador los 3 viven en el panel y plegar deja el círculo.
    if (!/const plegar = \(\) => cambiar\(\(x\) => \(\{ \.\.\.x, vista: !esPC && tres && !fueraTres \? "tres" : "mapa" \}\)\);/.test(ap)) F("15.4 · desde el chat, «Ver el mapa» no vuelve a los 3 mejores");
    // ⚠ ACTA (09-dic-2026, lámina 14): la oferta ya no es un botón en la franja (salió): es la frase del círculo, que abre el chat, donde
    // «Muéstrame los 3 mejores» sigue en las opciones del cierre (15.3).
    if (VP.VISTA_COPY?.ofrecerTres == null || !/const ofrecerB = enCierre && modoB !== "fuera" && !!calzan && calzan\.length > 0 && tres == null;/.test(ap) || !/ofrecerB \? VISTA_COPY\.ofrecerTres/.test(ap)) F("15.5 · al llegar al mapa con sus deptos Franco no ofrece de inmediato los 3 mejores");

    // ── 16 · EL PANEL DE FILTROS PARTE DEL ESTADO REAL (punto 9) ──
    if (typeof VP.contarPanel !== "function") F("16.1 · no existe contarPanel");
    else {
      const g = VP.BASE_ASESORIA;
      const c16 = (f: any) => VP.contarPanel(f, { comunasPerfil: ["Ñuñoa"], nPerfil: 63, contarTodos: () => 18_904, contarDentro: () => 18 });
      if (c16(g) !== 63) F("16.1 · con sus deptos en pantalla el panel cuenta todo el mapa (18.904) en vez de sus 63");
      if (c16({ ...g, tipologias: ["2"] }) !== 18) F("16.1 · un filtro dentro del perfil no cuenta sobre sus deptos");
      if (c16({ ...g, comunas: ["Macul"] }) !== 18_904) F("16.1 · fuera del perfil el panel no cuenta el mapa de siempre");
    }
    if (!/contarTodos=\{contarPanel\}/.test(exp)) F("16.2 · el panel de filtros no cuenta con el estado del perfil");

    // ── 17 · CÓMO LO CALCULÉ, LOS TEXTOS Y LO QUE SABE EL CHAT (puntos 8, 10 y 11) ──
    const nota = Rec.CHAT_COPY?.calculo?.nota;
    if (typeof nota !== "function") F("17.1 · no está la nota de «Cómo lo calculé»");
    else {
      const capP: any = { plazo: 30, tasaPct: 4.1, limita: "pie", cargaMaxPct: 40, deudasCLP: 0 };
      const nP = nota(capP, "4,1"), nR = nota({ ...capP, limita: "renta" }, "4,1"), nD = nota({ ...capP, limita: "deudas", deudasCLP: 200_000 }, "4,1");
      if (!/manda tu pie/i.test(nP) || !/manda tu renta/i.test(nR) || !/mandan tus deudas/i.test(nD)) F("17.1 · la nota no dice qué límite manda (la renta o el pie)");
      if ([nP, nR, nD].some((t: string) => !/25 %/.test(t) || !/40 %/.test(t))) F("17.1 · la nota no dice el mismo criterio que el chat (dividendo hasta 25 %, todas las deudas hasta 40 %)");
      if (/dividendo[^.]*de hasta 40 %/.test(nP + nR + nD)) F("17.1 · la nota sigue diciendo dividendo de hasta 40 %");
    }
    if (!/limita === "pie" \? Q\.conPie\(cap\.financiamiento\) : Q\.conRenta\(cap\.rentaCLP\)/.test(ap)) F("17.1 · con el pie mandando, la fila del banco dice «Con tu renta»");
    const cop = JSON.stringify(Rec.CHAT_COPY ?? {}) + JSON.stringify(Rec.preguntaDe?.("compra", Est.ESTADO_INICIAL) ?? {}) + JSON.stringify(Rec.ETIQUETA_CAMBIO ?? {}) + JSON.stringify(Rec.preguntaDe?.("renta2", Est.ESTADO_INICIAL) ?? {});
    if (/[Ss]um(o|ar|a) (una |la |su )?renta/.test(cop) || !/[Cc]omplement/.test(cop)) F("17.2 · se sigue diciendo «sumar renta» en vez de «complementar renta»");
    const datosC = leer("src/lib/franco-conversa/datos-servidor.ts") + Prompt.textoPaso("numeros");
    if (/Tus números/.test(datosC) || !/al terminar las preguntas/.test(datosC)) F("17.3 · el chat todavía nombra «Tus números» (o no dice que lo calcula al terminar las preguntas)");
    if (/manda lo que te apruebe tu banco/i.test(leer("src/lib/franco-conversa/criterio-de-franco.md")) || !/lo que vale es lo que te apruebe tu banco/i.test(leer("src/lib/franco-conversa/criterio-de-franco.md"))) F("17.4 · el criterio dice «manda lo que te apruebe tu banco» (se lee como una orden)");
    if (!/solos != null && solos !== n \? Q\.solos\(solos\) : null/.test(ap)) F("17.5 · «N se pagan solos» se muestra igual al total");
    if (/<HojaRegistro pedido=\{registro\.pedido\}/.test(exp) && !/if \(motivo === "analizar" && pin && cuentaDeChat\)/.test(exp)) F("17.6 · la tarjeta del mapa abre la hoja de registro de antes y no la hoja 08");
    // 17.8 · «Arriendo y flujo al mes» no se parte en tres líneas en el panel del PC: el rótulo no se corta y el valor baja entero.
    const css178 = leer("src/app/explorar/asesoria/asesoria.css");
    if (!/\.as-tres-flujo span \{ white-space: nowrap; \}/.test(css178) || !/\.as-tres-flujo \{ display: flex; flex-wrap: wrap;/.test(css178)) F("17.8 · el rótulo del flujo se parte en el panel del PC");
    // 17.9 · La barra de los 3 mejores (07) va en columna: el asa, la línea de Franco y el campo, uno bajo otro. En fila, la línea se
    // apretaba en una columna de una palabra por renglón (revisión en el navegador, 02-dic-2026).
    if (/\.as-barra-tres \{[^}]*flex-direction: row/.test(css178) || !/\.as-barra-tres \{ position: static; \}/.test(css178)) F("17.9 · la barra de los 3 mejores va en fila y aprieta la línea de Franco");
    // 17.10 · El «%» no queda solo al inicio de una línea: en el guion y en las respuestas de Franco, espacio que no se corta.
    // Acta v2.2 (punto 1): el texto pasa por sinCortePct dentro de escrito(), mientras se escribe y ya escrito.
    if (!/const sinCortePct = \(t: string\) => sinCortarCodigo\(t\)\.replace\(\/\(\\d\) %\/g, "\$1 %"\);/.test(ap) || !/const escrito = \(key: string, t: string\) => \(tipeando\?\.key === key \? <Tipeo texto=\{sinCortePct\(t\)\}[^;]*: sinCortePct\(t\)\);/.test(ap)) F("17.10 · el «%» se corta de su número en el chat");
    // El identificador (11-dic-2026): sinCortePct pasa además por sinCortarCodigo, y el guion de «F-48213» tampoco se corta en el chat.
    // Acta (12-dic-2026): el mismo import trae además textoBurbujaFranco (la frase junto al círculo); se exige sinCortarCodigo en él.
    if (!/import \{ sinCortarCodigo, textoBurbujaFranco \} from "@\/lib\/explorar\/codigo";/.test(ap) || sinCortarCodigo("el de La Moneda (F-48213)") !== "el de La Moneda (F\u201148213)" || sinCortarCodigo("UF 48.213") !== "UF 48.213") F("17.10b · el código se puede partir en su guion en el chat");
    // Y en la burbuja de la persona (revisión del paso 3 en el preview: «F-» y «74054» en dos renglones), también escrito en minúscula.
    const cvs = leer("src/app/explorar/asesoria/conversacion.tsx");
    if (!/data-asesoria="conversa-yo">\{sinCortarCodigo\(x\.texto\)\}/.test(cvs) || !/<p className="as-bu">\{sinCortarCodigo\(x\.texto\)\}<\/p>/.test(ap) || sinCortarCodigo("muéstrame el f-74054") !== "muéstrame el f\u201174054") F("17.10c · el código se parte en su guion en la burbuja de la persona");
    // ── 18 · PREGUNTAS QUE PIDEN CAMBIAR LA BÚSQUEDA (punto 12) ──
    const Est18 = await import("../../../src/lib/franco-conversa/estaciones") as unknown as Record<string, any>;
    const m18 = Est18.estacionesNombradas?.("mejor muéstrame deptos cercanos a estación Matta línea 3") ?? [];
    if (m18.length !== 1 || m18[0].nombre !== "Matta" || !m18[0].operando || m18[0].comuna !== "Santiago") F("18.1 · el chat no sabe que Matta (Línea 3) está operando y en Santiago");
    else if (!/en operación \(Línea 3\), en la comuna de Santiago, fuera de las comunas que eligió \(Ñuñoa\)\.$/.test(Est18.lineaEstacion(m18[0], ["Ñuñoa"]))) F("18.1 · el chat no dice que la estación queda fuera de la comuna elegida");
    if ((Est18.estacionesNombradas?.("¿conviene un depto con buena luz?") ?? [1]).length !== 0) F("18.1 · una pregunta sin estación trae estaciones");
    const ds18 = leer("src/lib/franco-conversa/datos-servidor.ts");
    if (!/deptos_de_su_tarjeta: /.test(ds18) || !/const tarjeta = enCierre && calzan \? \{ n: calzan\.length, lugar: lugarDelPerfil\(e\.donde\) \} : null;\s+const r = await fetch\("\/api\/asesoria\/preguntar"[^;]*vistas: charla\.length, tarjeta \}\) \}\);/.test(ap) || !/convienen en total, sin mirar su tope/.test(ds18)) F("18.2 · las cifras del chat no son las de la tarjeta (o la de la comuna no dice qué cuenta)");
    if (/cap rate mediano/.test(ds18) || !/SIN JERGA: no digas «cap rate»/.test(PRx.REGLAS_FRANCO ?? "")) F("18.3 · el chat dice «cap rate»");
    if (!/OTRA BÚSQUEDA: .*nunca lo dejes sin salida.*«Cerca del metro».*«Dónde busco»/.test(PRx.REGLAS_FRANCO ?? "")) F("18.4 · si pide otra búsqueda, Franco no ofrece una salida");
    // ── 19 · UNA SOLA RESPUESTA EN UNA DUDA (v2.2, punto 2) ──
    // Causa (reproducida a 390 × 844): la ruta transmite la PRIMERA versión mientras llega y, si pasa de 80 palabras (o un control la
    // cambia), pide otra y la manda al final como «fin»: la persona leía una respuesta y después la veía reemplazada por otra. Ahora la
    // pantalla no muestra nada de lo transmitido: «Franco está escribiendo» hasta el texto final, y se escribe solo ése.
    if (typeof Rec.muestraDelTurno !== "function") F("19.1 · no existe muestraDelTurno (qué se muestra de un turno de Franco)");
    else {
      const vistas19 = [{ t: "delta", texto: "Primera versión larga" }, { t: "delta", texto: "Primera versión larga, sigue" }, { t: "fin", visible: "La versión corta." }].map((m) => Rec.muestraDelTurno(m)).filter((x: unknown) => x != null);
      if (vistas19.length !== 1 || vistas19[0] !== "La versión corta.") F("19.1 · en una duda se muestra la versión transmitida y después la final");
    }
    if (/poner\(m\.texto/.test(ap) || !/const final = muestraDelTurno\(m\);/.test(ap)) F("19.2 · la pantalla muestra lo que llega antes del texto final");
    // ── 20 · VOLVER AL CHAT DESDE EL CHAT PLEGADO (v2.2, punto 3): un botón con texto en 04, 06, 06b y 07; la barra y el campo también ──
    // ⚠ ACTA (03-dic-2026, base de la conversación parte 2): una cuarta pieza, la barra de la conversación (lámina 10 de la e1), entre la de
    // los 3 mejores y la del cierre. Lleva lo mismo que las otras —«Volver al chat» y tocar la barra lo abre— y su campo es CampoConversa,
    // no CampoDuda: la duda de esa barra la contesta la conversación. Las otras dos con campo (3 mejores y cierre) siguen exigiendo CampoDuda.
    // ⚠ ACTA (09-dic-2026, corrección de la tanda 1 a mediodía, lámina 14: Franco es el círculo). La franja fija salió (tapaba la tira de
    // comparar y un cuarto del mapa en el teléfono de Fabrizio). Quedan dos piezas abajo: la barra de elegir comunas (04, con su «Volver al
    // chat» y tocar la barra lo abre) y la fila de los 3 (07, con el círculo encima). En las demás, el círculo y su frase; los dos abren el
    // chat con abrirCirculo. Los campos de la barra (CampoDuda, CampoConversa) salieron con ella: se escribe en el chat abierto.
    const piezas20 = ap.split("abajoPieza = (").slice(1);
    if (piezas20.length !== 2 || !/<CabPlegada alAbrir=\{abrirChat\} \/>/.test(piezas20[0].split("abajoPieza")[0]) || !/onClick=\{tocarBarra\}/.test(piezas20[0].split("abajoPieza")[0]) || !/\{burbujaEl\}\{fab\}/.test(piezas20[1].split("abajoPieza")[0])) F("20.1 · en alguna pantalla con el chat plegado (04 o 07) no está «Volver al chat» o el círculo");
    if (!/\} else \{\r?\n\s*abajoPieza = <>\{fab\}\{burbujaEl\}<\/>;/.test(ap)) F("20.1 · plegado fuera de la 04 y la 07, no queda el círculo de Franco");
    if (!/const tocarBarra = \(ev: React\.MouseEvent\) => \{ if \(!\(ev\.target as HTMLElement\)\.closest\("button, input, a, form"\)\) abrirChat\(\); \};/.test(ap)) F("20.1 · tocar la barra plegada no abre el chat");
// ⚠ ACTA (18-dic-2026, paso 6 parte D): el círculo y su frase salieron a CirculoFranco (src/components/chrome) sin cambiar el marcado
    // (MI-PERFIL §15.1 compara el de ahora con el de antes): el mapa los dibuja con <BotonCirculo clase=…>/<BurbujaCirculo clase=…>.
    if (!/<BotonCirculo clase="as-raiz as-fab ph-no-capture" etiqueta=\{MI_PERFIL_COPY\.abrirChat\} onClick=\{abrirCirculo\}/.test(ap) || !/<BurbujaCirculo clase="as-raiz as-burbuja ph-no-capture" onClick=\{abrirCirculo\}/.test(ap) || !/const abrirCirculo = \(\) => \{ setBurbuja\(null\); if \(!e\) partir\(\); else if \(visible === "chica"\) retomar\(\); else abrirChat\(\); \};/.test(ap)) F("20.1 · tocar el círculo o su frase no abre el chat");
    // ⚠ ACTA (04-dic-2026, prueba del teléfono, punto 2): el campo de la barra de la conversación es `campoVisible` (cv.campo cuando terminó
    // el texto de Franco): el campo del monto aparece con las opciones, no antes. Lo fija FRANCO-BASE §9.
    const cab20 = ap.split("function CabPlegada(")[1]?.split(/\r?\nfunction /)[0] ?? "";
    if (!/className="as-ver-mapa"[^>]*onClick=\{alAbrir\}[^>]*data-asesoria="volver-chat-boton"/.test(cab20) || !/\{K\.volverChat\}/.test(cab20) || Rec.CHAT_COPY?.volverChat !== "Volver al chat") F("20.2 · «Volver al chat» no es un botón con texto del estilo de «Ver el mapa»");
    if (!/\.as-ver-mapa \{[^}]*min-height: 44px/.test(leer("src/app/explorar/asesoria/asesoria.css"))) F("20.2 · «Volver al chat» mide menos de 44 px");
    // ── 21 · EL GUION SE ESCRIBE COMO LA IA (v2.2, punto 1): mismo efecto y mismo ritmo para el guion, los acuses, los «Volvamos a» y las
    // respuestas de Franco ──
    if (typeof Rec.duracionTipeo !== "function" || typeof Rec.tramoTipeo !== "function") F("21.1 · no existe el ritmo de escritura (duracionTipeo, tramoTipeo)");
    else {
      const t21 = "¿Cuánto ganas al mes, en total? Si es variable, el promedio de los últimos meses.";
      const d21 = Rec.duracionTipeo(t21);
      const pasos21 = [0, d21 / 4, d21 / 2, (3 * d21) / 4, d21].map((ms) => Rec.tramoTipeo(t21, ms));
      // A la mitad del tiempo se ve una parte, no nada ni todo (un texto que sale entero de una vez pasaba los otros chequeos: mutación).
      if (pasos21[0] !== 0 || pasos21[4] !== t21.length || pasos21.some((x: number, i: number) => i > 0 && x < pasos21[i - 1]) || !(pasos21[2] > t21.length * 0.3 && pasos21[2] < t21.length * 0.7)) F("21.1 · el texto no se escribe de a poco hasta completarse");
      if (!(Rec.duracionTipeo("x".repeat(400)) > Rec.duracionTipeo("Sí.") && Rec.duracionTipeo("x".repeat(5000)) <= 2500)) F("21.1 · la escritura no crece con el largo o no tiene tope");
    }
    if (!/const escrito = \(key: string, t: string\) => \(tipeando\?\.key === key \? <Tipeo texto=\{sinCortePct\(t\)\}/.test(ap)) F("21.2 · la pantalla no escribe de a poco el mensaje en curso");
    if (!/data-asesoria=\{`q-\$\{it\.clave\}`\}>\{escrito\(it\.key, it\.texto\)\}/.test(ap) || !/<MensajeSuelto key=\{it\.key\} x=\{x\} cuerpo=\{escrito\(it\.key, x\.texto\)\}/.test(ap)) F("21.2 · el guion o las respuestas de Franco no usan la misma escritura");
    if (!/const escribible = \(it: ItemHilo\): string \| null => \{/.test(ap) || !/x && x\.quien === "franco" && x\.estado !== "escribiendo" \? x\.texto : null/.test(ap)) F("21.2 · los acuses, los «Volvamos a» o las respuestas de Franco salen de golpe");
    // ── 22 · LOS 3 MEJORES Y LAS DUDAS SE CONSERVAN AL RECARGAR (v2.2, parte C) ──
    if (typeof Est.guardarHilo !== "function" || typeof Est.leerHilo !== "function") F("22.1 · no existe guardarHilo / leerHilo");
    else {
      const mem = new Map<string, string>();
      const a22 = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
      Est.guardarHilo(a22, { cuenta: "c-una", tres: ["a1", "a2", "a3"], extras: [
        { id: 1, quien: "yo", texto: "¿y el metro?", charla: true }, { id: 2, quien: "franco", texto: "Sí, a dos cuadras.", estado: "listo", charla: true },
        { id: 3, quien: "yo", texto: "otra", charla: true }, { id: 4, quien: "franco", texto: "", estado: "escribiendo", charla: true },
        { id: 5, quien: "yo", texto: "Cambiar algo", cambio: true }] });
      const h22 = Est.leerHilo(a22, "c-una");
      if (!h22 || (h22.tres ?? []).join() !== "a1,a2,a3") F("22.1 · los 3 mejores no se conservan al recargar");
      else if (h22.extras.map((x: any) => x.id).join() !== "1,2") F("22.1 · el historial de dudas no se conserva (o guarda una respuesta a medias o un cambio sin terminar)");
      if (Est.leerHilo(a22, "c-otra") !== null) F("22.1 · el historial de una persona lo hereda otra cuenta");
    }
    if (!/guardarHilo\(almacen\(\), \{ cuenta: e\.cuenta \?\? null, extras, tres \}\)/.test(ap) || !/const h = x && !ajustar \? leerHilo\(almacen\(\), x\.cuenta \?\? null\) : null;/.test(ap)) F("22.2 · la pantalla no guarda o no recupera los 3 mejores y las dudas");
    // ── 23 · EL TOPE DE RENTABILIDAD DE LOS 3 MEJORES (v2.2 bis, decisión de Fabrizio del 02-dic-2026) ──
    // Solo la selección de los 3 mejores: el universo (mapa, conteos, palanca, tarjetas) no cambia. El valor viene de config
    // (asesoria_tres_rinde_max_pct, en %), con 7 % si falta o es raro.
    {
      const T23 = await import("../../../src/lib/asesoria/tres") as unknown as Record<string, any>;
      if (T23.RINDE_MAX_TRES_POR_DEFECTO !== 0.07 || T23.CLAVE_RINDE_MAX_TRES !== "asesoria_tres_rinde_max_pct" || typeof T23.rindeMaxTresDe !== "function") F("23.1 · no existe el tope de 7 % de los 3 mejores ni su clave en config");
      else {
        if (T23.rindeMaxTresDe(undefined) !== 0.07 || T23.rindeMaxTresDe("x") !== 0.07 || T23.rindeMaxTresDe(0) !== 0.07 || T23.rindeMaxTresDe(-3) !== 0.07 || T23.rindeMaxTresDe(40) !== 0.07) F("23.1 · un valor ausente o raro en config no cae al 7 %");
        if (Math.abs(T23.rindeMaxTresDe(8) - 0.08) > 1e-9 || Math.abs(T23.rindeMaxTresDe("7.5") - 0.075) > 1e-9) F("23.1 · el valor de config (en %) no se lee como tope");
        const UF23 = 40_000;
        // cap rate = arriendo × 12 ÷ (UF × precio): 3.000 UF = 120 M; 900.000 → 9 %; 680.000 → 6,8 %; 600.000 → 6 %.
        const c23 = (id: string, arriendo: number, comuna: string, dormitorios: number, score: number) => ({ id, comuna, lat: -33.4 - Number(id.slice(1)) / 100, lng: -70.6, dormitorios, precioUF: 3000, m2: 60, n: 20, score, arriendo,
          flujo: { 30: -10_000, 25: -10_000, 20: -10_000, 15: -10_000 }, comprar: { 30: true, 25: true, 20: true, 15: true } });
        const u23 = [c23("x1", 900_000, "Maipú", 2, 50), c23("x2", 680_000, "Ñuñoa", 1, 60), c23("x3", 600_000, "Santiago", 3, 80), c23("x4", 600_000, "La Florida", 2, 70)];
        const p23 = { plazo: 30, aporte: 100_000, topeUF: 5000, comunas: [], uf: UF23 };
        const sin = T23.elegirTres(u23, p23).map((e: any) => e.c.id);
        if (sin.includes("x1")) F("23.2 · un depto que rinde 9 % entra a los 3 mejores con el tope de 7 %");
        const rinde = T23.elegirTres(u23, p23).find((e: any) => e.porQue === "rinde");
        if (!rinde || rinde.c.id !== "x2") F("23.2 · «el que mejor rinde» no es el mejor bajo el tope");
        const con10 = T23.elegirTres(u23, { ...p23, rindeMaxTres: 0.1 }).find((e: any) => e.porQue === "rinde");
        if (!con10 || con10.c.id !== "x1") F("23.2 · el tope de config no gobierna la selección");
        if (T23.universoDe(u23, p23).length !== 4) F("23.3 · el tope se aplica al universo (mapa, conteos, palanca) y no solo a los 3 mejores");
        const fijo = T23.elegirTres(u23, p23, [u23[0]]).map((e: any) => e.c.id);
        if (fijo.includes("x1")) F("23.2 · al ajustar, un elegido de antes sobre el tope se queda");
      }
      const srv23 = sinComentarios(leer("src/lib/asesoria/servidor.ts"));
      if (!/export async function leerRindeMaxTres\(admin: SupabaseClient\): Promise<number>/.test(srv23) || !/\.eq\("key", CLAVE_RINDE_MAX_TRES\)/.test(srv23) || !/rindeMaxTresDe\(/.test(srv23)) F("23.4 · el servidor no lee el tope desde config");
      const ruta23 = sinComentarios(leer("src/app/api/asesoria/tres/route.ts")), guar23 = sinComentarios(leer("src/lib/asesoria/guardar-perfil-servidor.ts"));
      if (!/rindeMaxTres: await leerRindeMaxTres\(admin\)/.test(ruta23) || !/rindeMaxTres: await leerRindeMaxTres\(admin\)/.test(guar23)) F("23.4 · la ruta de los 3 mejores o el perfil guardado no usan el tope de config");
    }
    // 17.7 · Privacidad de la hoja de la cuenta: a Meta solo el Lead del correo (como la hoja de registro), nunca las respuestas del chat.
    const leads = cuentaTsx.match(/avisarLead\([^)]*\)/g) ?? [];
    if (leads.length !== 1 || leads[0] !== 'avisarLead(c, "explorar", "E")' || /metaTrack|fbq|espejarMeta/.test(cuentaTsx)) F("17.7 · la hoja de la cuenta manda a Meta algo más que el Lead del correo");
  } catch (e) {
    F(`excepción: ${(e as Error).message}`);
  }
  for (const f of fallas) console.log(`  ✗ ${f}`);
  if (!fallas.length) console.log("  ✓ FRANCO-CELULAR verde");
  return { hard: fallas.length };
}

if (require.main === module) void runFrancoCelular().then((r) => process.exit(r.hard ? 1 : 0));
