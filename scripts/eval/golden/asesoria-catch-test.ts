// ============================================================================
// TIER ASESORIA — la asesoría en el mapa, entrega 1 (27-nov-2026, encargo y decisiones de Fabrizio). Rojo con:
//   1 · LA CAPACIDAD (capacidad.ts): la renta computable (contrato 100 %, boletas 70 %, las dos 85 %), la carga (40 % o 35 % con
//       boletas), el dividendo ≤ 25 %, el plazo por la edad (edad + plazo ≤ 75 con la más alta del rango, tope 30: 30/30/25/20/15),
//       el valor más bajo de cada chip y el MÁS ALTO de las deudas, el pie «menos de UF 300» solo por la renta con el pie que hace
//       falta, el tope redondeado hacia abajo a 10, y cero cuando las deudas no dejan cuota. Contra una cuenta hecha aparte.
//   2 · EL ESTRÉS y EL TIPO DE PERFIL: +1 punto de tasa y un mes vacío; primer paso / rentista / patrimonial / equilibrado; los avisos.
//   3 · EL APORTE (aporte.ts): cada alto del slider es un corte de `cortes_flujo` (leído de la migración de los tramos); la máscara de
//       los cuatro plazos usa el veredicto Y el flujo de ESE plazo; la respuesta al anónimo lleva solo id y máscara.
//   4 · LOS 3 DEPTOS (tres.ts): el que mejor rinde, el que pide menos al mes, el distinto; nunca dos a menos de 40 m en la misma
//       comuna; si uno gana dos lugares el otro pasa al siguiente; menos de 3 cuando no hay.
//   5 · EL INTERRUPTOR (acceso.ts): un modo raro que no cuente como apagada; «lista» que deje pasar a alguien fuera de la lista;
//       «todos» que no deje pasar; la marca de prueba.
//   6 · LAS RUTAS: /api/asesoria/aporte sin el 404 del interruptor, sin validar el alto, sin el tope, o devolviendo algo más que
//       id y máscara; /api/asesoria/agregados y /perfil sin el interruptor; /perfil sin sesión.
//   7 · LA PRIVACIDAD: un evento con un monto o el id de un chip de «Tus números»; la burbuja o la hoja sin `ph-no-capture`; Sentry
//       sin la limpieza en las tres configuraciones, o una limpieza que deje pasar la renta; nada a Meta desde la asesoría.
//   8 · LOS TEXTOS: el de boletas que no es el aprobado; voseo.
//   9 · /deptos: que redirija sin mirar el interruptor, o que deje de existir deptos-cliente / la API.
//  10 · LA BURBUJA reemplaza a la bienvenida solo con la asesoría habilitada, y no aparece al cargar.
//  15–20 · LA SEGUNDA VUELTA (27-nov-2026, decisiones de Fabrizio): la regla única del tope con los gastos (y la misma en Invierte), las
//       medianas por comuna, las tarjetas por flujo con sus dos etiquetas y la prueba de tasa, «X de cada 10 se pagan solos», el
//       destino a Invierte (botón, adopción del perfil, acceso de prueba) y lo que cambió en pantalla (sin la pega, la lupa, la
//       preaprobación, la cuenta, la hoja de registro, el filtro cerrado, la lámina «Con punch, sin abusar» y la foto de la calle).
// Verificado EN ROJO por mutación (acta al pie). Corre dentro del QUICK. Sin red ni base: 0 tokens.
// Solo:  node --env-file=.env.local --import tsx scripts/eval/golden/asesoria-catch-test.ts
// ============================================================================
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import {
  capacidad, edadDeChip, pruebaTasa, topeConMasPie, tipoPerfil, avisosDelPerfil, objetivoDePerfil, cuota, creditoDeCuota, plazoDeEdad,
  RENTA_COMPUTABLE_PCT, CARGA_MAX_PCT, DEUDA_SIN_TECHO, RENTA_SIN_PISO, type Numeros,
  CHIPS_RENTA, CHIPS_PIE, CHIP_PIE_CUOTAS, CHIPS_CUOTA, CHIPS_DEUDAS, ABIERTOS, numerosValidos, pieListo,
} from "../../../src/lib/asesoria/capacidad";
import { APORTES, mascara, respuestaAporte, idsDelPlazo, distribucion, esAporte, sePaganSolos, UMBRAL_SOLOS, candidatoDeFila, type Candidato, type FilaCandidato } from "../../../src/lib/asesoria/aporte";
import { elegirTres, mismoEdificio, CAP_RATE_MAX_PERFIL, CAP_RATE_MAX_MEDIANAS, MIN_COMPARABLES_ARRIENDO, PERCENTIL_ARRIENDO_M2, MIN_GRUPO_PERCENTIL, universoDe, rindePorComuna, MIN_DEPTOS_COMUNA_RINDE } from "../../../src/lib/asesoria/tres";
import { tarjetasDelPerfil } from "../../../src/lib/asesoria/tarjetas";
import { topesDeCompra, pieMasGastosPct, GASTOS_COMPRA } from "../../../src/lib/tope/regla";
import { hastaCuanto } from "../../../src/lib/invierte-v2/perfil";
import { textosHoja } from "../../../src/lib/explorar/abierto";
import { idsDeLaAsesoria, contactoDeAsesoria, lineaDeptoAsesoria } from "../../../src/lib/invierte-v2/asesoria";
import { FLUJO_COPY, validarContacto } from "../../../src/lib/invierte-v2/flujo";
import { TARJETA_COPY } from "../../../src/lib/explorar/mapa-todos";
import { leerModoAsesoria, accesoAsesoria } from "../../../src/lib/asesoria/acceso";
import { propsPaso } from "../../../src/lib/asesoria/eventos";
import { limpiarEventoSentry } from "../../../src/lib/asesoria/sentry-limpieza";
import { ASESORIA_COPY } from "../../../src/lib/asesoria/copy";
import { validarPedidoPerfil, filaPerfil, calcularPerfil, perfilTresDe } from "../../../src/lib/asesoria/perfil";
import { CAMINOS, CAMINO_DE_HOY } from "../../../src/lib/asesoria/capacidad";
import { pedidoPerfil, ESTADO_INICIAL, estadoParaCuenta, huellaCuenta, CLAVE_ESTADO, listoParaPerfil } from "../../../src/lib/asesoria/estado";
import { purgarBorradoresYPestana } from "../../../src/lib/draft-keys";
import { comunaEn, comunasQueMasRinden } from "../../../src/lib/asesoria/lugar";
import { conveniencia, palanca, palancaFormula } from "../../../src/lib/asesoria/palanca";
import { INSTRUCCION_LECTURA_FRANCO, VERSION_LECTURA, reglaDescarte } from "../../../src/lib/invierte-v2/lectura-franco";
import { CHAT_COPY, ALTO_MAXIMO as ALTO_MAXIMO_CHAT } from "../../../src/lib/asesoria/recorrido";
import { etapaDe, textoEtapa, fraseSolos, textoBuenaNoticia, textoPocosSolos, topeOtraRenta, documentosBanco, elegidosAjustados, chipsDePerfil, MI_PERFIL_COPY, URL_CMF_DEUDAS, pasosLupa, lugarPalanca, trasLaLupa, urlVerEnMapa, PASO_LUPA_PAGINA } from "../../../src/lib/asesoria/mi-perfil";

/** «Seguir con estos deptos» (D14): la misma cuenta de la URL que el componente (asesoria.tsx › urlSeguirDeptos; el componente es
 *  "use client" y no se importa acá: el tier comprueba que su código diga exactamente esto). */
const urlEsperada = (ids: string[]) => `/invierte/${ids[0]}?${new URLSearchParams({ desde: "explorar", ...(ids.length > 1 ? { mas: ids.slice(1).join(",") } : {}) })}`;

const RAIZ = join(__dirname, "..", "..", "..");
const leer = (p: string) => readFileSync(join(RAIZ, p), "utf8").replace(/\r\n/g, "\n");
/** El código sin comentarios: un acta que nombra lo que el predicado busca no lo satisface. */
const codigo = (p: string) => leer(p).replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1").replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
const cerca = (a: number, b: number, tol = 1) => Math.abs(a - b) <= tol;

const CFG = { tasaPct: 4.1, uf: 39_500 };
const base: Numeros = { renta: "r3", tipoRenta: "contrato", edad: "e2", pie: "p3", deudas: "d0", preaprobado: "no" };

function cand(id: string, o: Partial<Candidato> & { f?: Partial<Record<30 | 25 | 20 | 15, number | null>>; c?: Partial<Record<25 | 20 | 15, boolean>> } = {}): Candidato {
  return {
    id, comuna: o.comuna ?? "Ñuñoa", lat: o.lat ?? -33.45, lng: o.lng ?? -70.6, dormitorios: o.dormitorios ?? 2, precioUF: o.precioUF ?? 3000, m2: o.m2 === undefined ? 60 : o.m2, n: o.n === undefined ? 20 : o.n,
    score: o.score ?? 70, arriendo: o.arriendo === undefined ? 600_000 : o.arriendo,
    flujo: { 30: -50_000, 25: -80_000, 20: -120_000, 15: -200_000, ...(o.f ?? {}) },
    comprar: { 30: true, 25: true, 20: true, 15: true, ...(o.c ?? {}) },
  };
}

export async function runAsesoria(): Promise<{ hard: number }> {
  console.log("\n─── TIER ASESORIA (la asesoría en el mapa · entrega 1 — capacidad, aporte, 3 deptos, interruptor, privacidad · 0 tokens) ───");
  const fallas: string[] = [];
  const F = (m: string) => fallas.push(m);
  try {
    // ── 1 · LA CAPACIDAD ──
    {
      if (RENTA_COMPUTABLE_PCT.contrato !== 100 || RENTA_COMPUTABLE_PCT.boletas !== 70 || RENTA_COMPUTABLE_PCT.ambas !== 85) F("1 · la renta computable no es 100/70/85");
      if (CARGA_MAX_PCT.contrato !== 40 || CARGA_MAX_PCT.boletas !== 35) F("1 · la carga no es 40 % (35 % con boletas)");
      const plazos = ["e1", "e2", "e3", "e4", "e5"].map((e) => edadDeChip(e as Numeros["edad"]).plazo).join();
      if (plazos !== "30,30,25,20,15") F(`1 · el plazo por edad da ${plazos}, no 30,30,25,20,15`);
      if (plazoDeEdad(39) !== 30 || plazoDeEdad(49) !== 25 || plazoDeEdad(54) !== 20) F("1 · edad + plazo ≤ 75 no se cumple con la edad más alta del rango");
      // La cuenta hecha aparte: renta 2,5M (lo más bajo de 2,5–3,5M), contrato, 30 años, pie 600, sin deudas.
      const c = capacidad(base, CFG);
      const cuotaMax = 2_500_000 * 0.25;
      const credito = creditoDeCuota(cuotaMax, CFG.tasaPct, 30) / CFG.uf;
      // ⚠ ACTA (30-nov-2026, decisión de Fabrizio): trámites de un usado de 2 % a 1,5 % → gastos 3,88 %: pie ÷ 23,88 % y (pie + crédito) ÷ 1,0388.
      // ⚠ ACTA (27-nov-2026, regla única): con los gastos de la compra, por pie 600 ÷ 24,4 % y por renta (600 + crédito) ÷ 1,044,
      // cada uno redondeado hacia abajo a 10 (las mismas cifras de la fórmula).
      const esperado = Math.min(Math.floor(600 / 0.2388 / 10) * 10, Math.floor((600 + credito) / 1.0388 / 10) * 10);
      if (c.topeUF !== esperado) F(`1 · el tope da ${c.topeUF}, la cuenta aparte ${esperado}`);
      if (c.limita !== (600 / 0.2388 <= (600 + credito) / 1.0388 ? "pie" : "renta")) F("1 · lo que limita no es el menor");
      if (c.topeUF % 10 !== 0) F("1 · el tope no está redondeado a 10");
      // Boletas: 70 % de la renta y carga 35 %.
      const b = capacidad({ ...base, tipoRenta: "boletas", pie: "p4", deudas: "d1" }, CFG);
      const rc = 2_500_000 * 0.7;
      const cuotaB = Math.min(rc * 0.25, rc * 0.35 - 200_000);
      if (!cerca(b.cuotaMaxCLP, cuotaB) || b.rentaComputableCLP !== Math.round(rc)) F("1 · con boletas no cuenta el 70 % o la carga no es 35 %");
      // Las deudas van con el MÁS ALTO del rango: «$200–500 mil» = 500 mil, «+$500 mil» = DEUDA_SIN_TECHO.
      if (capacidad({ ...base, deudas: "d2" }, CFG).deudasCLP !== 500_000 || capacidad({ ...base, deudas: "d3" }, CFG).deudasCLP !== DEUDA_SIN_TECHO) F("1 · las deudas no van con el valor más alto del rango");
      // La renta con lo más bajo: «$1,5–2,5M» = 1,5M; sin piso, RENTA_SIN_PISO.
      if (capacidad({ ...base, renta: "r2" }, CFG).rentaCLP !== 1_500_000 || capacidad({ ...base, renta: "r1" }, CFG).rentaCLP !== RENTA_SIN_PISO) F("1 · la renta no va con el valor más bajo del rango");
      // Edad 50–54: el crédito a 20 años.
      const v = capacidad({ ...base, edad: "e4", pie: "p4" }, CFG);
      // ⚠ ACTA (27-nov-2026, B4: una cifra, un redondeo): el crédito que muestra la fórmula va redondeado hacia abajo a 10.
      if (v.plazo !== 20 || v.creditoUF !== Math.floor(creditoDeCuota(cuotaMax, CFG.tasaPct, 20) / CFG.uf / 10) * 10) F("1 · con 50–54 años el crédito no es a 20");
      // ⚠ ACTA (01-dic-2026, decisión de Fabrizio, parte C): «< UF 300» ya no calcula solo por la renta (daba un tope mayor que
      // «+UF 900»): se calcula por pie como los demás, con 0 si no escribe su monto. Lo fija el §31.3; aquí, que sin pie no hay tope.
      const s = capacidad({ ...base, pie: "p1" }, CFG);
      if (s.pieUF !== 0 || s.topeUF !== 0) F(`1 · «< UF 300» sin monto todavía calcula un tope por la renta (${s.topeUF})`);
      if ("sinPieTope" in ASESORIA_COPY.formula) F("1 · sigue el texto «Por tu renta llegas hasta… necesitas un pie de…»");
      // Deudas que se comen la carga: cero.
      const z = capacidad({ ...base, renta: "r1", tipoRenta: "boletas", deudas: "d3" }, CFG);
      if (z.topeUF !== 0) F("1 · con deudas que no dejan cuota el tope no es cero");
      // La carga que muestra la fórmula: (dividendo + deudas) / renta computable, y nunca sobre el máximo.
      if (c.cargaPct > c.cargaMaxPct) F("1 · la carga mostrada pasa el máximo");
    }

    // ── 2 · LA PRUEBA DE TASA Y EL TIPO ──
    // ⚠ ACTA (27-nov-2026, C8): «Si algo se mueve» (el estrés del perfil) se retiró; cada depto lleva su prueba de tasa.
    {
      const cred = 3000 * 0.8 * CFG.uf;
      const sube = cuota(cred, CFG.tasaPct + 1, 30) - cuota(cred, CFG.tasaPct, 30);
      const no = pruebaTasa({ precioUF: 3000, flujoCLP: 50_000, plazo: 30, tasaPct: CFG.tasaPct, uf: CFG.uf });
      if (no.aguanta || !cerca(no.poneCLP, sube - 50_000)) F(`2 · la prueba de tasa no es «pones la diferencia» cuando el flujo no la cubre (${JSON.stringify(no)})`);
      const si = pruebaTasa({ precioUF: 3000, flujoCLP: 100_000, plazo: 30, tasaPct: CFG.tasaPct, uf: CFG.uf });
      if (!si.aguanta || si.poneCLP !== 0) F("2 · un flujo que cubre el punto de tasa no «aguanta»");
      // Con flujo 0 pone exactamente lo que sube el dividendo, que a 20 años (~51 mil) no es lo de 30 (~57 mil): mide el plazo.
      const corto = pruebaTasa({ precioUF: 3000, flujoCLP: 0, plazo: 20, tasaPct: CFG.tasaPct, uf: CFG.uf });
      const sube20 = cuota(cred, CFG.tasaPct + 1, 20) - cuota(cred, CFG.tasaPct, 20);
      if (Math.abs(sube20 - sube) < 1000) F("2 · el fixture del plazo no distingue 20 de 30 años");
      if (!cerca(corto.poneCLP, sube20)) F("2 · la prueba de tasa no usa el plazo de la persona");
      if (tipoPerfil("primera", "arriendo") !== "primer_paso" || tipoPerfil("uno", "arriendo") !== "rentista" || tipoPerfil("varios", "plusvalia") !== "patrimonial" || tipoPerfil("uno", "ambas") !== "equilibrado" || tipoPerfil("uno", "no_se") !== "equilibrado") F("2 · el tipo de perfil no sigue la regla");
      if (objetivoDePerfil("no_se") !== "ambas") F("2 · «No sé» no se guarda como «ambas»");
      // ⚠ ACTA (27-nov-2026, tercera vuelta, punto 9): «Estimación, sujeta a evaluación del banco» sale del perfil (ya lo dice la tarjeta del tope).
      if (avisosDelPerfil({ tipoRenta: "contrato", experiencia: "primera" }).join() !== "") F("2 · sin boletas ni deptos, el perfil lleva un aviso");
      if (avisosDelPerfil({ tipoRenta: "boletas", experiencia: "uno" }).join() !== "boletas,segunda") F("2 · con boletas y otro depto faltan avisos (o vuelve la estimación)");
      const A = ASESORIA_COPY.perfil.avisos;
      if (!/2 años de actividad/.test(A.boletas) || !/2 últimas declaraciones de renta/.test(A.boletas) || !/30 % de pie en la segunda vivienda/.test(A.segunda) ) F("2 · los avisos no dicen lo aprobado");
    }

    // ── 3 · EL APORTE ──
    {
      const mig = leer("supabase/migrations/20261125_explorar_mapa_todos_tramos.sql");
      const m = mig.match(/cortes_flujo constant numeric\[\] := array\[([^\]]+)\]/);
      if (!m) F("3 · no se encontraron los cortes de flujo en la migración");
      else {
        const cortes = new Set(m[1].split(",").map((x) => Number(x.trim())));
        for (const a of APORTES) if (!cortes.has(-a) && !(a === 0 && cortes.has(0))) F(`3 · el alto ${a} no es un corte de cortes_flujo`);
      }
      if (APORTES.join() !== "0,25000,50000,75000,100000,150000,200000,300000") F("3 · los altos del slider no son los aprobados");
      if (esAporte(110_000) || esAporte("100000") || !esAporte(100_000)) F("3 · esAporte acepta un valor libre");
      const x = cand("a", { f: { 30: -40_000, 25: -60_000, 20: -90_000, 15: -150_000 }, c: { 20: false } });
      // aporte 100 mil: pasa a 30 y 25; a 20 el flujo pasaría pero NO es Comprar; a 15 el flujo no pasa.
      if (mascara(x, 100_000) !== 0b0011) F(`3 · la máscara da ${mascara(x, 100_000).toString(2)}, no 0011 (veredicto y flujo del plazo)`);
      if (mascara(cand("n", { f: { 30: null } }), 300_000) & 1) F("3 · un flujo nulo calza");
      const r = respuestaAporte([x, cand("b", { f: { 30: -500_000, 25: -500_000, 20: -500_000, 15: -500_000 } })], 100_000);
      if (JSON.stringify(Object.keys(r)) !== '["i","m"]' || r.i.join() !== "a") F("3 · la respuesta al anónimo lleva algo más que id y máscara, o incluye uno que no calza");
      if (!idsDelPlazo(r, 25).has("a") || idsDelPlazo(r, 20).has("a")) F("3 · idsDelPlazo no lee el bit de su plazo");
      const d = distribucion([cand("z", { f: { 30: 10_000 } }), cand("y", { f: { 30: -30_000 } })]);
      if (d[30][0] !== 1 || d[30][2] !== 1) F("3 · la distribución no cuenta por tramos de 25 mil");
    }

    // ── 4 · LOS 3 DEPTOS ──
    {
      // ⚠ ACTA (02-dic-2026, Franco en celular v2.2 bis): los 3 mejores llevan un tope de rentabilidad (7 %, de config), y estos fixtures
      // rinden sobre eso. Acá se prueba la LÓGICA de la selección con el tope del perfil (12 %) explícito; el tope de 7 % lo prueba
      // FRANCO-CELULAR §23 (en rojo por mutación).
      const P = { plazo: 30 as const, aporte: 100_000, topeUF: 3500, comunas: [] as string[], uf: CFG.uf, rindeMaxTres: CAP_RATE_MAX_PERFIL };
      // A rinde más (arriendo alto), B pide menos (flujo mayor), C distinto (otra comuna), D en el mismo edificio que A.
      const A = cand("A", { arriendo: 900_000, f: { 30: -90_000 }, score: 60 });
      const B = cand("B", { arriendo: 500_000, f: { 30: 20_000 }, lat: -33.40, score: 65 });
      const Cc = cand("C", { comuna: "Santiago", arriendo: 550_000, f: { 30: -10_000 }, lat: -33.44, score: 90 });
      const D = cand("D", { arriendo: 950_000, lat: -33.45 + 0.0002, f: { 30: 30_000 }, score: 99 });
      const t = elegirTres([A, B, Cc, D], P);
      // D rinde más que A y está a ~22 m de A: gana «rinde» D; A queda fuera por mismo edificio.
      const ids = t.map((e) => `${e.porQue}:${e.c.id}`).join();
      if (!mismoEdificio(A, D)) F("4 · dos pines a 22 m en la misma comuna no son el mismo edificio");
      if (t.some((e) => e.c.id === "A") && t.some((e) => e.c.id === "D")) F("4 · salieron dos del mismo edificio");
      // ⚠ ACTA (30-nov-2026, arreglos antes del merge, 10a): con la variedad, B (Ñuñoa 2D, como D) cede el segundo lugar a C, el de más
      // flujo que no repite comuna y dormitorios; B entra tercero porque no queda otro (sin alternativas, los que hay).
      if (ids !== "rinde:D,pide_menos:C,otro:B") F(`4 · la elección dio ${ids}, no rinde:D,pide_menos:C,otro:B`);
      // Si el que más rinde también es el que pide menos, el segundo lugar pasa al siguiente.
      const t2 = elegirTres([cand("X", { arriendo: 900_000, f: { 30: 50_000 } }), cand("Y", { arriendo: 400_000, f: { 30: 0 }, lat: -33.3 })], P);
      if (t2.length !== 2 || t2[0].c.id !== "X" || t2[1].c.id !== "Y") F("4 · un depto ocupó dos lugares");
      // Fuera del tope, del aporte o del plazo, no.
      const fuera = elegirTres([cand("caro", { precioUF: 4000 }), cand("pide", { f: { 25: -200_000 } }), cand("no25", { c: { 25: false } })], { ...P, plazo: 25 });
      if (fuera.length) F("4 · eligió uno fuera del tope, del aporte o que no es Comprar a su plazo");
      // La variedad es preferencia (27-nov-2026): sin uno distinto, el tercero es el de mejor puntaje («otro»), nunca «encontré 2».
      const t3 = elegirTres([cand("p", { arriendo: 900_000 }), cand("q", { f: { 30: 40_000 }, lat: -33.3 }), cand("s", { lat: -33.1, score: 50 }), cand("r", { lat: -33.2, score: 99 })], P);
      if (t3.length !== 3 || t3[2].porQue !== "otro" || t3[2].c.id !== "r") F(`4 · sin uno distinto, el tercero no es el de mejor puntaje (${t3.map((e) => e.porQue + ":" + e.c.id).join()})`);
      // Con uno distinto disponible, gana el distinto aunque otro tenga más puntaje.
      const t4 = elegirTres([cand("p", { arriendo: 900_000 }), cand("q", { f: { 30: 40_000 }, lat: -33.3 }), cand("r", { lat: -33.2, score: 99 }), cand("o", { comuna: "Santiago", lat: -33.1, score: 10 })], P);
      // ⚠ ACTA (30-nov-2026, 10a): el distinto entra antes —en el segundo lugar, porque q repite a p— y el tercero es el de mejor puntaje.
      if (!t4.some((e) => e.c.id === "o") || t4.length !== 3) F("4 · con uno distinto disponible, no entra el distinto");
      // Dos que existen pero son del mismo edificio que los elegidos: no hay tercero, y eso sí es «encontré 2».
      const t5 = elegirTres([cand("p", { arriendo: 900_000 }), cand("q", { f: { 30: 40_000 }, lat: -33.3 }), cand("p2", { lat: -33.45 + 0.0001 })], P);
      if (t5.length !== 2) F("4 · el tercero salió del mismo edificio que uno elegido");
      // El cap rate fuera de rango (27-nov-2026): sobre 12 % no entra a «tus deptos», ni siquiera como «el que mejor rinde».
      // ⚠ ACTA (27-nov-2026, cuarta vuelta): el corte del perfil vuelve a 12 %, como última red (las reglas de confianza del arriendo, §26).
      if (CAP_RATE_MAX_PERFIL !== 0.12 || CAP_RATE_MAX_MEDIANAS !== 0.12) F("4 · el corte del cap rate no es 12 % en el perfil y en las medianas");
      const raro = cand("raro", { precioUF: 1256, arriendo: 1_030_000, f: { 30: 700_000 }, lat: -33.5, score: 99 }); // ~24,9 % como el del paseo
      const justo = cand("justo", { precioUF: 3000, arriendo: Math.floor((0.12 * 3000 * CFG.uf) / 12), lat: -33.6 });
      const tc = elegirTres([raro, justo, cand("n1", { lat: -33.7 }), cand("n2", { comuna: "Santiago", lat: -33.8 })], P);
      if (tc.some((e) => e.c.id === "raro")) F("4 · un depto con cap rate sobre 12 % entró a «tus deptos»");
      if (!tc.some((e) => e.c.id === "justo")) F("4 · un depto con cap rate de 12 % justo quedó fuera (el corte es «sobre»)");
    }

    // ── 5 · EL INTERRUPTOR ──
    {
      for (const raro of [null, undefined, "", "Lista", "TODOS", "encendida", 1]) if (leerModoAsesoria(raro) !== "apagada") F(`5 · el modo ${JSON.stringify(raro)} no cuenta como apagada`);
      if (leerModoAsesoria('"lista"') !== "lista" || leerModoAsesoria(" todos ") !== "todos") F("5 · el modo válido no se lee");
      const a = (modo: "apagada" | "lista" | "todos", d: boolean, c = false) => accesoAsesoria({ modo, dispositivoEnLista: d, cuentaDePrueba: c });
      if (a("apagada", true).habilitada) F("5 · apagada deja pasar a la lista");
      if (a("lista", false).habilitada) F("5 · lista deja pasar a un dispositivo fuera de la lista");
      if (!a("lista", true).habilitada || !a("lista", false, true).habilitada) F("5 · lista no deja pasar al dispositivo habilitado o a la cuenta de prueba");
      if (!a("todos", false).habilitada || a("todos", false).prueba || !a("todos", true).prueba) F("5 · todos no deja pasar a todos, o la marca de prueba no sale de la lista");
    }

    // ── 6 · LAS RUTAS ──
    {
      const ap = codigo("src/app/api/asesoria/aporte/route.ts");
      if (!/if \(!acceso\.habilitada\) return NextResponse\.json\(\{ error: "no-existe" \}, \{ status: 404 \}\);/.test(ap)) F("6 · /aporte sin el 404 del interruptor");
      if (!/if \(!esAporte\(b\.aporte\)\) return NextResponse\.json\(\{ error: "aporte" \}, \{ status: 400 \}\);/.test(ap)) F("6 · /aporte no valida el alto del slider");
      if (!/const pasa = await topeAporte\(/.test(ap) || !/if \(!pasa\) return NextResponse\.json\(\{ error: "tope" \}, \{ status: 429 \}\);/.test(ap)) F("6 · /aporte sin el tope");
      if (!/return NextResponse\.json\(\{ i: r\.i, m: r\.m \}/.test(ap)) F("6 · /aporte devuelve algo más que id y máscara");
      for (const r of ["src/app/api/asesoria/agregados/route.ts", "src/app/api/asesoria/perfil/route.ts"]) if (!/if \(!acceso\.habilitada\) return NextResponse\.json\(\{ error: "no-existe" \}, \{ status: 404 \}\);/.test(codigo(r))) F(`6 · ${r} sin el 404 del interruptor`);
      if (!/if \(!user\) return NextResponse\.json\(\{ error: "sin-sesion" \}, \{ status: 401 \}\);/.test(codigo("src/app/api/asesoria/perfil/route.ts"))) F("6 · /perfil sin sesión");
      const srv = codigo("src/lib/asesoria/servidor.ts");
      if (/unstable_cache\([^)]*accesoAsesoria/.test(srv) || /accesoAsesoriaDe/.test(srv)) F("6 · el interruptor se lee dentro de una caché compartida");
      // El perfil: validación y la fila sin orden.
      const ok = validarPedidoPerfil({ experiencia: "uno", objetivo: "no_se", numeros: base, aporte: 100_000, donde: { modo: "comunas", comunas: ["Ñuñoa"] }, lupa: "prefiero" });
      if (!ok.ok) F("6 · un pedido válido no pasa");
      else {
        const fila = filaPerfil("u", ok.pedido, calcularPerfil(ok.pedido, CFG), { esPrueba: true, existe: false, elegidos: [] });
        if (fila.objetivo !== "ambas" || fila.tipo_perfil !== "equilibrado" || fila.lupa !== null || fila.origen !== "asesoria" || fila.es_prueba !== true || fila.plazo_anios !== 30) F("6 · la fila del perfil no guarda lo aprobado (objetivo, tipo, lupa nula, origen, prueba, plazo)");
        if ("orden_id" in fila) F("6 · la fila del perfil pide una orden");
      }
      if (validarPedidoPerfil({ experiencia: "uno", objetivo: "arriendo", numeros: base, aporte: 110_000, donde: { modo: "metro", comunas: [] }, lupa: "no" }).ok) F("6 · el perfil acepta un aporte libre");
    }

    // ── 7 · LA PRIVACIDAD ──
    {
      const p = propsPaso("numeros", "r3", false);
      if ("respuesta" in p) F("7 · un evento lleva el id de un chip de «Tus números»");
      if (propsPaso("aporte", "100000", true).respuesta) F("7 · un evento lleva el aporte");
      if (propsPaso("gancho", "primera", true).respuesta !== "primera" || propsPaso("gancho", "primera", true).es_prueba !== true) F("7 · el evento del paso no lleva la respuesta libre o es_prueba");
      const comp = codigo("src/app/explorar/asesoria/asesoria.tsx");
      // ⚠ ACTA (30-nov-2026, asesoría e2): «Retomar» (as-chica) pasó a ser el botón de Franco (as-fab).
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): la burbuja y la pastilla «as-cuenta» salieron con la lámina; las raíces visibles de hoy son
      // la entrada (as-entrada-velo), la hoja, el botón de Franco, las barras plegadas (as-barra), los 3 mejores (as-tres-abajo), la pastilla
      // de la vista (as-arriba) y la hoja de la cuenta (as-cuenta-velo, hoja-cuenta.tsx). Todas con ph-no-capture, y ninguna raíz sin él.
      for (const clase of ["as-entrada-velo", "as-hoja", "as-fab", "as-barra", "as-tres-abajo", "as-arriba"]) if (!new RegExp(`className="as-raiz ${clase} ph-no-capture"`).test(comp)) F(`7 · ${clase} sin ph-no-capture`);
      for (const m of comp.match(/className="as-raiz [^"]*"/g) ?? []) if (!/ ph-no-capture"$/.test(m)) F(`7 · una raíz de la asesoría sin ph-no-capture: ${m}`);
      const hojaCuenta = codigo("src/app/explorar/asesoria/hoja-cuenta.tsx");
      if (!/className="as-raiz as-cuenta-velo ph-no-capture"/.test(hojaCuenta)) F("7 · as-cuenta-velo sin ph-no-capture");
      for (const m of hojaCuenta.match(/className="as-raiz [^"]*"/g) ?? []) if (!/ ph-no-capture"$/.test(m)) F(`7 · una raíz de la hoja de la cuenta sin ph-no-capture: ${m}`);
      const capturas = comp.match(/capture\(EVENTOS_ASESORIA\.[a-zA-Z]+, [^;]+;/g) ?? [];
      if (capturas.length < 8) F("7 · los eventos de la asesoría no pasan por EVENTOS_ASESORIA");
      for (const c of capturas) if (/topeUF|renta|aporte:|cap\.|deudas|pieUF/.test(c)) F(`7 · un evento lleva un monto: ${c.slice(0, 80)}`);
      if (/posthog\?\.capture\(/.test(comp.replace(/const capture = useCallback\(\(ev: string, props: Record<string, string \| number \| boolean>\) => \{ posthog\?\.capture\(ev, props\); \}, \[posthog\]\);/, ""))) F("7 · un posthog.capture directo, fuera de los eventos");
      if (/metaTrack|avisarLead|fbq/.test(comp)) F("7 · la asesoría manda algo a Meta");
      // 7 · La hoja de la cuenta (lámina 08, v2.1): a Meta solo el Lead del correo, igual que la hoja de registro; nunca las respuestas
      // del chat, el resumen del perfil ni el depto. Un solo avisarLead, con el correo, «explorar» y la puerta E; sin metaTrack ni fbq.
      const leadsCuenta = hojaCuenta.match(/avisarLead\([^)]*\)/g) ?? [];
      if (leadsCuenta.length !== 1 || leadsCuenta[0] !== 'avisarLead(c, "explorar", "E")' || /metaTrack|fbq|espejarMeta/.test(hojaCuenta)) F("7 · la hoja de la cuenta manda a Meta algo más que el Lead del correo");
      for (const s of ["sentry.client.config.ts", "sentry.server.config.ts", "sentry.edge.config.ts"]) if (!/limpiarEventoSentry\(event\)/.test(codigo(s))) F(`7 · ${s} sin la limpieza de la asesoría`);
      const ev = limpiarEventoSentry({ extra: { renta: 2_500_000, ok: 1, anidado: { aporte_clp: 1 } }, breadcrumbs: [{ data: { pie_uf: 600 }, message: "sessionStorage franco_asesoria" }] });
      if ((ev.extra as Record<string, unknown>).renta !== "[borrado]" || ((ev.extra as unknown as Record<string, Record<string, unknown>>).anidado.aporte_clp) !== "[borrado]" || (ev.extra as Record<string, unknown>).ok !== 1) F("7 · la limpieza de Sentry deja pasar la renta o el aporte (o borra de más)");
      if ((ev.breadcrumbs[0].data as Record<string, unknown>).pie_uf !== "[borrado]" || ev.breadcrumbs[0].message !== "[borrado]") F("7 · la limpieza no toca los breadcrumbs");
      // La capacidad corre en el navegador: la ruta del aporte no recibe la renta, el pie, las deudas ni la edad.
      if (/(renta|rentaCLP|pie|pieUF|deudas?|edad|numeros|topeUF)/i.test(codigo("src/app/api/asesoria/aporte/route.ts"))) F("7 · la ruta del aporte lee algo de «Tus números»");
    }

    // ── 8 · LOS TEXTOS ──
    {
      if (ASESORIA_COPY.boletas !== "Con boletas, los bancos suelen contar solo una parte de tu renta. Uso el 70 % para no prometerte de más.") F("8 · el texto de boletas no es el aprobado");
      const todo = JSON.stringify(ASESORIA_COPY);
      const voseo = todo.match(/\b(tenés|querés|podés|sabés|mirá|tocá|elegí|escribí|comprá|revisá|seguí|contá|decí|ponés|sos)\b/i);
      if (voseo) F(`8 · voseo en los textos: «${voseo[0]}»`);
      if (/no soy corredor|anti-?corredor/i.test(todo)) F("8 · copy anti-corredor");
      if (/asesor[ií]a de inversi[oó]n|con IA/i.test(todo)) F("8 · un texto visible dice «asesoría de inversión» o «con IA»");
      // ⚠ ACTA (01-dic-2026, cierre de Franco en celular): sin la tarjeta del cap rate, la reacción al objetivo es una línea corta que pasa
      // a Tus números (decisión de Fabrizio); «Partimos por lo que se puede medir» quedaba suelta.
      if (ASESORIA_COPY.reaccionObjetivo.plusvalia !== "Entonces pesa la zona, y cuido que no te pida mucho al mes. Vamos con tus números." || ASESORIA_COPY.reaccionObjetivo.ambas !== "Se pueden buscar las dos cosas. Vamos con tus números.") F("8 · los textos de «Que gane valor» o «Las dos» no son los aprobados");
      if (Object.values(ASESORIA_COPY.reaccionObjetivo).some((t) => /Partimos por lo que se puede medir|cap rate/.test(t) || !t.endsWith("Vamos con tus números."))) F("8 · la reacción al objetivo no pasa directo a Tus números (o vuelve «Partimos por lo que se puede medir»)");
      // ⚠ ACTA (30-nov-2026, asesoría e2, lámina MovilLimpio): el encabezado dice «Franco» y «2 de 5» (§28); «tu perfil de inversión» pasó
      // a ser la entrada «Mi perfil de inversión». Sigue sin «asesoría de inversión» ni «con IA» (lo de abajo).
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): el encabezado de la hoja dice CHAT_COPY.franco (recorrido.ts), sin negrita aparte.
      if (!/<p className="as-quien-n" data-asesoria="encabezado">\{K\.franco\}<\/p>/.test(codigo("src/app/explorar/asesoria/asesoria.tsx")) || !/CHAT_COPY as K\b/.test(codigo("src/app/explorar/asesoria/asesoria.tsx")) || CHAT_COPY.franco !== "Franco") F("8 · el encabezado no dice «Franco»");
    }

    // ── 9 · /deptos ──
    {
      const d = codigo("src/app/deptos/page.tsx");
      if (!/if \(!user && \(await accesoAsesoriaDe\(\{ dispositivoHash: huellaDeCabeceras\(headers\(\)\)\.dispositivo, userId: null \}\)\)\.habilitada\) redirect\(DESTINO_DEPTOS_CON_ASESORIA\);/.test(d)) F("9 · /deptos redirige sin mirar el interruptor (o no redirige)");
      for (const f of ["src/app/deptos/deptos-cliente.tsx", "src/app/api/deptos/correo/route.ts", "src/app/api/deptos/conteo/route.ts"]) if (!existsSync(join(RAIZ, f)) && f !== "src/app/api/deptos/conteo/route.ts") F(`9 · ${f} dejó de existir`);
    }

    // ── 10 · LA BURBUJA ──
    {
      const cli = codigo("src/app/explorar/explorar-cliente.tsx");
      if (!/if \(!sinCuenta \|\| inicial\.n == null \|\| compartido\) return;\s*if \(asesoria\.habilitada\) return;/.test(cli)) F("10 · la bienvenida no cede ante la asesoría");
      if (!/asesoria = SIN_ASESORIA/.test(cli)) F("10 · el mapa no arranca sin asesoría");
      if (!/\{asesoria\.habilitada && vista === "mapa" && \(\s*<Asesoria/.test(cli)) F("10 · la asesoría se monta sin el interruptor");
      // ⚠ ACTA (02-dic-2026, Franco en celular v2.1, punto 4, decisión de Fabrizio): el pop-up 01 aparece AL ENTRAR al mapa, como
      // bienvenida; ya no espera a que haya mirado deptos. Sigue sin aparecer por un depto compartido (vino a ver ESE depto).
      if (!/lista=\{!compartido\}/.test(cli)) F("10 · la bienvenida no aparece al entrar al mapa (o aparece por un depto compartido)");
      const comp = codigo("src/app/explorar/asesoria/asesoria.tsx");
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): la burbuja pasó a ser el pop-up de entrada 01 («Empezar / Ver el mapa»); la regla es la misma.
      if (!/const visible: "nada" \| "entrada" \| "chica" \| "abierta" = e \? \(e\.cerrada \? "chica" : "abierta"\) : p\.lista && p\.sinCuenta \? "entrada" : "nada";/.test(comp) || !/if \(visible === "entrada"\) \{\s*const E = K\.entrada;/.test(comp)) F("10 · la entrada aparece sin haber mirado deptos o con cuenta");
      // «Dónde»: la comuna que se toca sale de los límites de la capa.
      const datos = { fuente: "", comunas: [{ n: "Cuadrado", e: [0, 0] as [number, number], a: [[0, 0, 0, 1, 1, 1, 1, 0]] }] };
      if (comunaEn(0.5, 0.5, datos) !== "Cuadrado" || comunaEn(2, 2, datos) !== null) F("10 · el toque no encuentra la comuna");
      if (comunasQueMasRinden([{ comuna: "A", cap: 0.06 }, { comuna: "B", cap: 0.05 }, { comuna: "C", cap: 0.07 }], new Map([["A", 5], ["B", 5], ["C", 1]])).join() !== "A,B") F("10 · «donde más rinde» no exige deptos que calcen");
    }

    // ── 11 · EL PLAZO CORTO Y LA PALANCA (punto 5, 27-nov-2026) ──
    {
      const cs = [cand("a"), cand("b", { c: { 20: false } }), cand("c", { f: { 20: null } })];
      const cv = conveniencia(cs, 20);
      if (cv.x !== 1 || cv.y !== 3) F(`11 · «convienen X de los Y» a 20 años da ${cv.x} de ${cv.y}, no 1 de 3`);
      if (ASESORIA_COPY.formula.plazoCorto(20, 1596, 4814) !== "Con tu plazo de 20 años, convienen 1.596 de los 4.814.") F("11 · el texto del plazo corto no es el aprobado");
      // Limita la renta: más pie también sube el tope (pie + crédito), pero acá no deja más deptos (todos ya alcanzan); gana el aporte.
      const P0 = { plazo: 30 as const, aporte: 50_000, topeUF: 99_999, comunas: [] as string[], uf: CFG.uf };
      const pide = (id: string, f: number) => cand(id, { precioUF: 1000, arriendo: 250_000, f: { 30: f }, lat: -33.4 - Number(id.slice(1)) * 0.01 });
      const pool = [pide("x1", -40_000), pide("x2", -60_000), pide("x3", -70_000), pide("x4", -70_000)];
      const nRenta = { ...base, renta: "r1" as const, pie: "p3" as const };
      const capR = capacidad(nRenta, CFG);
      const pa = palanca(pool, { ...P0, topeUF: capR.topeUF }, nRenta, CFG);
      if (capR.limita === "pie") F("11 · el caso de prueba de renta quedó limitado por el pie");
      if (capacidad({ ...nRenta, pie: "p4" }, CFG).topeUF <= capR.topeUF) F("11 · con la renta limitando, más pie no sube el tope");
      if (!pa || pa.tipo !== "aporte" || pa.aporte !== 75_000 || pa.n !== 4) F(`11 · con la renta limitando, la palanca no es «hasta $75.000 → 4» (${JSON.stringify(pa)})`);
      // Limita el pie (300): el chip siguiente (600) sube el tope y deja más que el aporte siguiente.
      const nPie = { ...base, pie: "p2" as const };
      const capP = capacidad(nPie, CFG);
      // y4 entra con el aporte siguiente (+1); y2 e y3 entran con el pie siguiente (+2): gana el que más mueve, el pie.
      const caros = [cand("y1", { precioUF: capP.topeUF - 10, arriendo: 300_000, f: { 30: -40_000 } }), cand("y2", { precioUF: capP.topeUF + 500, arriendo: 300_000, lat: -33.3, f: { 30: -40_000 } }), cand("y3", { precioUF: capP.topeUF + 600, arriendo: 300_000, lat: -33.2, f: { 30: -40_000 } }), cand("y4", { precioUF: capP.topeUF - 20, arriendo: 300_000, lat: -33.1, f: { 30: -70_000 } })];
      const pp = palanca(caros, { ...P0, topeUF: capP.topeUF }, nPie, CFG);
      if (!pp || pp.tipo !== "pie" || pp.pieUF !== 600 || pp.n !== 3) F(`11 · con el pie limitando, la palanca no es «pie UF 600 → 3» (${JSON.stringify(pp)})`);
      // Ninguna mueve: null (no se ofrece nada que no suma).
      if (palanca([pide("z1", -400_000)], { ...P0, aporte: 300_000, topeUF: capR.topeUF }, nRenta, CFG) !== null) F("11 · se ofrece una palanca que no deja más deptos");
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): el guardado del perfil es uno solo para la ruta y para el alta desde «Ver este depto»
      // (guardar-perfil-servidor.ts › guardarPerfilAsesoria); la palanca y la conveniencia se calculan ahí, con la misma regla.
      const ruta = codigo("src/app/api/asesoria/perfil/route.ts");
      const guardar = codigo("src/lib/asesoria/guardar-perfil-servidor.ts");
      if (!/const laPalanca = tres\.length < 3 && calc\.cap\.topeUF > 0 \? palanca\(universo, perfilTres, p\.numeros,/.test(guardar) || !/const conv = perfilTres\.plazo < 30 \? conveniencia\(universo, perfilTres\.plazo\) : null;/.test(guardar)
        || !/const g = await guardarPerfilAsesoria\(admin, user\.id, p, \{ esPrueba: acceso\.prueba \}\);/.test(ruta) || !/const conv = g\.conveniencia, laPalanca = g\.palanca;/.test(ruta)) F("11 · /perfil no calcula la palanca con menos de 3 o la conveniencia con plazo corto");
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): RETIRADA — «11 · la fórmula no dice el plazo corto (o lo dice a 30 años)». La pantalla de la
      // fórmula salió con la lámina; con plazo corto, la tarjeta del resultado ya cuenta solo los Comprar a SU plazo (lo vigila §12, «con plazo
      // corto, te alcanzan cuenta el plazo»), y la frase del plazo corto la dice Mi perfil de inversión (abajo).
      // ⚠ ACTA (30-nov-2026, un solo perfil, §29.1): el perfil vive en Mi perfil de inversión; el plazo corto lo dice la página, y la palanca
      // va en «Lo que mejora tu resultado» con de cuánto a cuánto (§29.2), siempre que mueva (no solo con menos de 3).
      const vistaP = existsSync(join(RAIZ, "src/app/explorar/perfil/vista.tsx")) ? codigo("src/app/explorar/perfil/vista.tsx") : "";
      if (!/\{m\.conveniencia && <p className="mp-nota" data-mi-perfil="plazo-corto">\{ASESORIA_COPY\.formula\.plazoCorto\(m\.plazo, m\.conveniencia\.x, m\.conveniencia\.y\)\}/.test(vistaP) || !/conveniencia: plazo < 30 \? conveniencia\(universo, plazo\) : null/.test(codigo("src/lib/asesoria/mi-perfil-servidor.ts"))) F("11 · el perfil no dice el plazo corto");
      if (!/M\.masPie\.c\(m\.mejora\.pie\.desde, m\.mejora\.pie\.n, m\.mejora\.lugar\)/.test(vistaP) || !/M\.masAporte\.c\(m\.mejora\.aporte\.desde, m\.mejora\.aporte\.n, m\.mejora\.lugar\)/.test(vistaP)) F("11 · el perfil no ofrece la palanca con su cifra");
      if (/aporte|zonas/.test(ASESORIA_COPY.perfil.menos(2))) F("11 · «encontré N» repite la palanca (redundancia)");
    }

    // ── 12 · LO QUE ENCONTRÓ EL PASEO (27-nov-2026) ──
    {
      const t = ASESORIA_COPY.cierre;
      if (/3/.test(t.titulo(2)) || /3/.test(t.titulo(0)) || !/3 deptos/.test(t.titulo(3))) F("12 · el cierre promete 3 deptos cuando calzan menos");
      // ⚠ ACTA (30-nov-2026, un solo perfil): «Tus 3 deptos» salió con el perfil de la hoja; la página dice «Tus deptos» (M.tusDeptos).
      if (/3/.test(MI_PERFIL_COPY.tusDeptos)) F("12 · el perfil titula «Tus 3 deptos» aunque haya menos");
      if (/bajo el 35/.test(ASESORIA_COPY.formula.deudas(35, 35)) || !/bajo el 40/.test(ASESORIA_COPY.formula.deudas(19, 40))) F("12 · la fórmula dice «bajo» el máximo cuando está justo en él");
      const comp = codigo("src/app/explorar/asesoria/asesoria.tsx");
      const css = leer("src/app/explorar/asesoria/asesoria.css");
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): sin burbuja; lo fijo abajo es la hoja, el botón de Franco, las barras plegadas y los 3 mejores.
      // Cada aparición (as-barra está dos veces) pasa la altura del aviso.
      for (const clase of ["as-hoja", "as-fab", "as-barra", "as-tres-abajo"]) {
        const trozos = comp.split(`className="as-raiz ${clase} ph-no-capture"`).slice(1);
        if (!trozos.length) F(`12 · ${clase} no está`);
        for (const t of trozos) if (!t.split(">")[0].includes('style={{ ["--as-abajo" as string]: `${abajo}px` }}')) F(`12 · ${clase} no sube sobre el aviso de cookies`);
      }
      if (!/const el = document\.querySelector<HTMLElement>\('\[data-cookies="aviso"\]'\);\s*setAbajo\(el \? Math\.round\(el\.getBoundingClientRect\(\)\.height\) : 0\);/.test(comp)) F("12 · la altura del aviso de cookies no se mide");
      // E18 (27-nov-2026): medir en cada mutación del body forzaba un layout por nodo del mapa; se mira una vez por frame y se mide solo
      // si el aviso aparece o desaparece.
      if (!/const mo = new MutationObserver\(revisar\);/.test(comp) || !/const ahora = document\.querySelector\('\[data-cookies="aviso"\]'\);\s*if \(ahora === previo\) return;/.test(comp)) F("12 · el aviso de cookies se mide en cada mutación del body (layout forzado con cada nodo del mapa)");
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): la hoja tiene alto FIJO (top 76 px, bottom 0: FRANCO-CELULAR §10) y no se mueve con el aviso:
      // deja su lugar abajo, en el relleno de `.as-abajo` (donde va el campo). Las barras, los 3 mejores y el botón de Franco suben con `bottom`.
      if (!/\.as-abajo \{[^}]*padding: 8px 16px calc\(12px \+ env\(safe-area-inset-bottom\) \+ var\(--as-abajo, 0px\)\);/.test(css) || !/<div className="as-abajo">\{compositor\}<\/div>/.test(comp)
        || !/\.as-barra \{[^}]*bottom: var\(--as-abajo, 0px\);/.test(css) || !/\.as-tres-abajo \{[^}]*bottom: var\(--as-abajo, 0px\);/.test(css)
        || !/\.as-fab \{[^}]*bottom: calc\(16px \+ env\(safe-area-inset-bottom\) \+ var\(--as-abajo, 0px\)\);/.test(css) || !/@media \(min-width: 768px\) \{ \.as-fab \{[^}]*bottom: calc\(16px \+ var\(--as-abajo, 0px\)\); \} \}/.test(css)) F("12 · el CSS no usa la altura del aviso");
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): RETIRADAS — «12 · la hoja no abre cada pantalla con su primer mensaje nuevo arriba (E15)»,
      // «12 · el scroll no va al último mensaje nuevo marcado» y «12 · la pantalla <paso> no marca su primer mensaje nuevo» (las ocho pantallas).
      // Vigilaban el scroll al primer mensaje nuevo de cada pantalla y sus marcas `data-inicio`. Con la lámina el hilo es un chat que parte desde
      // abajo y baja al último mensaje (decisión de Fabrizio): ya no hay pantallas ni marcas. Lo que lo sostiene (el hilo es lo único que se
      // achica, `.as-hilo > :first-child { margin-top: auto; }`, y con el teclado baja al final) lo fija FRANCO-CELULAR §10.
      const mapa = codigo("src/app/explorar/mapa-explorar.tsx");
      // ⚠ ACTA (27-nov-2026, E16): el margen con la hoja se achicó (52 arriba, 12 a los lados, 8 sobre la hoja): con 64 y 24 la franja
      // del teléfono dejaba ~60 px para los pines.
      if (!/a \? \{ top: 52, left: 12, right: 12 \+ a\.derecha, bottom: 8 \+ a\.abajo \} : 24;/.test(mapa) || !/margenDeEncuadre\(aireRef\.current\)\);/.test(mapa)) F("12 · el encuadre no deja los pines en lo que se ve de la hoja");
      const cli = codigo("src/app/explorar/explorar-cliente.tsx");
      // ⚠ ACTA (01-dic-2026, Franco en celular): en «Dónde» la clave quieta lleva lo que tapa la hoja —al llegar desde la hoja alta se
      // encuadra una vez con la media altura—; tocar comunas no la cambia (la hoja no cambia de alto), así que el mapa sigue quieto.
      if (!/const claveEncuadreAsesoria = !filtroAsesoria \? "" : filtroAsesoria\.quieto \? `\|as:quieto:\$\{aireAsesoria\?\.abajo \?\? 0\}:\$\{aireAsesoria\?\.derecha \?\? 0\}` : "\|as:" \+ \(filtroAsesoria\.ids\?\.size \?\? "todos"\)/.test(cli) || !/\$\{claveEncuadreAsesoria\}`\}/.test(cli)) F("12 · el mapa no se reencuadra con los que calzan (o se mueve mientras se tocan comunas)");
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): sin el paso «Dónde» como pantalla; el mapa queda quieto mientras se eligen comunas tocándolo.
      if (!/marcas, quieto: e\?\.eligiendo === "comunas", cerrada:/.test(comp)) F("12 · eligiendo comunas el mapa no queda quieto");
      // Con plazo corto, la fórmula ya cuenta los Comprar a SU plazo (pide el alto más alto del slider, no una cifra de la persona).
      // ⚠ ACTA (27-nov-2026, tercera vuelta): antes del caso de siempre va el del aporte libre («Seguir» en la buena noticia, §24).
      // ⚠ ACTA (01-dic-2026, Franco en celular): la misma regla en la forma nueva — en el tope, con plazo corto, el alto más alto (altoAlcanzan); el
      // filtro del aporte ahora sale de alcanzanBase.
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): la misma regla en la forma nueva — con plazo corto, la tarjeta del resultado pide el alto más
      // alto (ALTO_MAXIMO de recorrido.ts, el último del slider) y cuenta solo los Comprar a SU plazo.
      if (ALTO_MAXIMO_CHAT !== Math.max(...APORTES) || !/ALTO_MAXIMO, ANCLA_CAMBIO, CHAT_COPY as K,/.test(comp)
        || !/const altoBase: Aporte \| null = conResultado && plazo < 30 \? ALTO_MAXIMO : null;/.test(comp)
        || !/const base = altoBase != null \? idsDelPlazo\(respuestas\[altoBase\], plazo\) : null;\s*return p\.comprar\.filter\(\(x\) => alcanzaDepto\(x\.precioUF, cap, marcaDe\(x\.avisoId\)\) && \(!base \|\| base\.has\(x\.avisoId\)\)\);/.test(comp)) F("12 · con plazo corto, «te alcanzan» de la tarjeta del resultado no cuenta el plazo");
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): sin la fórmula; la tarjeta del resultado dice «…» hasta que llega el plazo (alcanzan es null).
      if (!/if \(altoBase != null && !respuestas\[altoBase\]\) return null;/.test(comp) || !/<TarjetaResultado key=\{it\.key\} cap=\{cap\} n=\{alcanzan\?\.length \?\? null\}/.test(comp)
        || !/<p className="as-resultado-n">\{d \? <><b>\{d\.fuerte\}<\/b>\{d\.resto\}<\/> : "…"\}<\/p>/.test(comp) || !/const d = n != null \? K\.resultado\.deptos\(n\) : null;/.test(comp)) F("12 · la tarjeta del resultado dice «te alcanzan» antes de que llegue el plazo");
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): la pastilla «as-cuenta» salió; la pastilla de la vista (lámina 06/07) solo aparece con la
      // cifra de los que calzan ya llegada (nCalzan sale de calzan, que es null mientras falta la respuesta del aporte: lo vigila la de abajo).
      // El caso «sin pie vuelve a convienen» (§33.3b) salió con la pastilla vieja.
      if (!/const nCalzan = calzan\?\.length \?\? null;/.test(comp) || !/const pastilla = enCierre && nCalzan != null && \(vista === "mapa" \|\| vista === "tres"\) && \(/.test(comp)) F("12 · la pastilla del mapa muestra la cifra anterior mientras llega el aporte");
      // El mismo universo que el mapa: las comunas disponibles y la ventana semanal.
      const srvA = codigo("src/lib/asesoria/servidor.ts");
      // ⚠ ACTA 12-dic-2026 (la lectura de avisos se cae, ventana-lectura.ts): antes exigía los 7 días fijos (VENTANA_SEMANAL_DIAS * 864e5);
      // ahora la ventana es la vigente del mapa, que se ancla en la última lectura si pasan 48 horas sin leer. La regla —el mismo universo que el mapa— no cambia.
      // ⚠ ACTA 13-dic-2026 (regla de Comprar, tanda 2): la llamada suma `p_regla` solo si es true (apagada, el pedido de antes). La regla —el mismo universo que el mapa— no cambia.
      if (!/admin\.rpc\("asesoria_candidatos", \{ p_comunas: comunas, p_desde: desde, p_tope: null, \.\.\.\(regla === true \? \{ p_regla: true \} : \{\}\) \}\)/.test(srvA) || !/const comunas = \[\.\.\.\(COMUNAS_DISPONIBLES as readonly string\[\]\)\]\.map\(comunaDeAviso\);/.test(srvA) || !/const desde = await desdeVigente\(admin\);/.test(srvA)) F("12 · el universo de la asesoría no es el del mapa (comunas o ventana)");
      // ⚠ ACTA (01-dic-2026, Franco en celular): en la plata al mes cada monto dice «…» hasta que llega su respuesta (respuestas[m] ? … : null).
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): sin la bandeja; `calzan` es null hasta que llega la respuesta de SU aporte, y el cierre dice «…».
      if (!/const r = respuestas\[aporteElegido\];\s*return r \? enSuLugar\.filter\(\(x\) => idsDelPlazo\(r, plazo\)\.has\(x\.avisoId\)\) : null;/.test(comp)
        || !/<Cierre key=\{it\.key\} n=\{nCalzan\}/.test(comp) || !/<b data-asesoria="cierre-n">\{n == null \? "…" : miles\(n\)\}<\/b>/.test(comp)) F("12 · mientras llega el aporte, «Calzan» muestra la cifra anterior");
    }

    // ── 13 · CON 0 EN LA FÓRMULA, LA PALANCA AHÍ MISMO (decisión de Fabrizio, 27-nov-2026) ──
    {
      const F2 = ASESORIA_COPY.formula;
      if (F2.ceroDeptos !== "Con estos números, hoy no te alcanza ningún usado de los que convienen." || F2.ajustar !== "Ajustar mis números" || F2.seguirIgual !== "Seguir igual") F("13 · los textos del caso con 0 no son los aprobados");
      // Pie UF 300 con renta de 1M por boletas: tope bajo. El chip de pie más bajo con el que aparece alguno, con su cifra.
      const n0 = { ...base, renta: "r1" as const, tipoRenta: "boletas" as const, pie: "p2" as const, deudas: "d1" as const };
      const t0 = capacidad(n0, CFG).topeUF, t600 = capacidad({ ...n0, pie: "p3" }, CFG).topeUF, t900 = capacidad({ ...n0, pie: "p4" }, CFG).topeUF;
      if (!(t600 > t0 && t900 > t600)) F("13 · el caso de prueba no sube el tope con más pie");
      const precios = [{ avisoId: "a", precioUF: t0 + 5 }, { avisoId: "b", precioUF: t600 - 5 }, { avisoId: "c", precioUF: t600 - 1 }, { avisoId: "d", precioUF: t900 - 5 }];
      const pf = palancaFormula(precios, n0, CFG, null);
      if (!pf || pf.pieUF !== 600 || pf.n !== 3) F(`13 · la palanca de la fórmula no es «pie UF 600 → 3» (${JSON.stringify(pf)})`);
      const pfPlazo = palancaFormula(precios, n0, CFG, new Set(["d"]));
      if (!pfPlazo || pfPlazo.pieUF !== 900 || pfPlazo.n !== 1) F("13 · la palanca de la fórmula no respeta los Comprar a su plazo");
      if (palancaFormula([{ avisoId: "x", precioUF: 99_999 }], n0, CFG, null) !== null) F("13 · se ofrece una palanca de pie que no hace aparecer ninguno");
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): RETIRADAS — «13 · con 0, la fórmula no dice el texto y la palanca con su cifra», «13 · con 0,
      // las dos salidas no son «Ajustar mis números» (principal) y «Seguir igual» (secundaria)», «13 · con 1 o más, la fórmula no sigue como
      // antes», «13 · «Ajustar mis números» no vuelve a la tarjeta con lo ya contestado» y «13 · la palanca de la fórmula no usa los Comprar del
      // mapa con el plazo». Vigilaban la pantalla de la fórmula con 0 deptos (su texto, la palanca del pie ahí mismo y sus dos botones). Esa
      // pantalla y la palanca con 0 salieron con la lámina (decisión de Fabrizio): el resultado es la tarjeta 03 del hilo y, para cambiar algo,
      // «Cambiar algo» del cierre (FRANCO-CELULAR §5.11). palancaFormula sigue en la biblioteca y lo de arriba la sigue midiendo.
    }

    // ── 14 · LOS NUEVOS NO QUEDAN AFUERA (ajuste de Fabrizio, 27-nov-2026) ──
    {
      // a · la regla del pie por camino y los dos topes por separado.
      if (JSON.stringify(Object.keys(CAMINOS)) !== '["usado"]' || CAMINOS.usado.piePct !== 20 || CAMINOS.usado.forma !== "contado" || CAMINO_DE_HOY !== "usado") F("14 · el camino de hoy no es «usado, 20 % al contado»");
      const c = capacidad(base, CFG);
      const credito = creditoDeCuota(2_500_000 * 0.25, CFG.tasaPct, 30) / CFG.uf;
      // ⚠ ACTA (27-nov-2026, regla única): los dos topes con los gastos de la compra (600 ÷ 24,4 % = 2.450; (600 + crédito) ÷ 1,044).
      // ⚠ ACTA (30-nov-2026, decisión de Fabrizio): trámites de un usado de 2 % a 1,5 % → gastos 3,88 %: pie ÷ 23,88 % y (pie + crédito) ÷ 1,0388 (2.510).
      if (c.camino !== "usado" || c.topePieUF !== 2510 || c.topeRentaUF !== Math.floor((600 + credito) / 1.0388 / 10) * 10 || c.topeUF !== Math.min(c.topePieUF, c.topeRentaUF)) F(`14 · los dos topes no son los esperados (renta ${c.topeRentaUF}, pie ${c.topePieUF}, tope ${c.topeUF})`);
      // ⚠ ACTA (01-dic-2026, parte C): «< UF 300» se calcula por pie como los demás; sin monto, el tope por pie es 0 (antes, nulo).
      if (capacidad({ ...base, pie: "p1" }, CFG).topePieUF !== 0) F("14 · sin pie, el tope por pie no es 0");
      // b · la cifra de usados lo dice.
      if (ASESORIA_COPY.formula.filtre(1240) !== "De los usados que convienen, hoy te alcanzan 1.240.") F("14 · la cifra no dice que es de usados");
      // c · los dos límites. ⚠ ACTA (27-nov-2026, G24): el texto «Por tu renta llegas hasta… Con tu pie…» pasó a ser la tarjeta del tope
      // con los dos límites dibujados como barras («Por tu renta UF X» · «Con tu pie de UF 600, contando gastos UF Y»), siempre.
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): RETIRADAS — «14 · la fórmula no muestra la tarjeta del tope con los dos límites», «14 · la
      // tarjeta del tope no dibuja los dos límites» y «14 · la tarjeta del tope no marca el límite que manda». La pantalla de la fórmula con la
      // tarjeta del tope y sus dos barras salió con la lámina (decisión de Fabrizio): el tope es la tarjeta 03 con una cifra y «Cómo lo calculé»
      // (03b) dice banco + pie = total. Los dos topes se siguen calculando y guardando (capacidad.ts, filaPerfil: lo de abajo).
      if (ASESORIA_COPY.formula.barraPie(600) !== "Con tu pie de UF 600, contando gastos" || ASESORIA_COPY.formula.barraRenta.renta !== "Por tu renta" || ASESORIA_COPY.formula.puedes !== "Puedes comprar hasta aprox.") F("14 · los rótulos de la tarjeta del tope no son los de la lámina");
      // d · la salida «Avísame»: cuando limita el pie o con 0, 1 o 2; en el perfil con menos de 3, después de la palanca.
      const N = ASESORIA_COPY.nuevos;
      if (N.oferta !== "En deptos nuevos el pie se paga en cuotas. Pronto los sumo: ¿te aviso?" || N.boton !== "Avísame") F("14 · los textos de la salida de nuevos no son los aprobados");
      // ⚠ ACTA (27-nov-2026, C11): «Avísame» solo cuando calzan menos de 3 (ya no «cuando limita el pie»).
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): RETIRADAS — «14 · la fórmula ofrece «Avísame» con 3 o más (C11)», «14 · «Avísame» no es un
      // botón secundario» y «14 · «Avísame» no se mide (o se mide con un monto)». «Avísame» salió del chat con la lámina (decisión de Fabrizio);
      // sigue en Mi perfil de inversión con menos de 3 (la de abajo) y con la misma ruta, que se sigue vigilando.
      // ⚠ ACTA (30-nov-2026, un solo perfil): «Avísame» con menos de 3 va en la página, al pie de «Tus deptos»; se guarda con la misma ruta.
      const vistaN = existsSync(join(RAIZ, "src/app/explorar/perfil/vista.tsx")) ? codigo("src/app/explorar/perfil/vista.tsx") : "";
      // ⚠ ACTA (01-dic-2026, parte C): sin pie, el botón va sin la oferta de texto (el mensaje de los nuevos ya está arriba, §31.9).
      if (!/\{m\.deptos\.length < 3 && <Nuevos dicho=\{m\.interesNuevos\} sinTexto=\{!!m\.soloNuevos\} \/>\}/.test(vistaN) || !/fetch\("\/api\/asesoria\/interes-nuevos", \{ method: "POST" \}\)/.test(vistaN)) F("14 · el perfil no ofrece «Avísame» con menos de 3");
      // Se guarda: en el estado sin cuenta, en el perfil al crearlo, y al momento si el perfil ya existe. Nunca un correo.
      if (pedidoPerfil({ ...ESTADO_INICIAL, interesNuevos: true }).interesNuevos !== true || pedidoPerfil(ESTADO_INICIAL).interesNuevos !== false) F("14 · «Avísame» no viaja al crear el perfil");
      const ok = validarPedidoPerfil({ experiencia: "uno", objetivo: "arriendo", numeros: base, aporte: 100_000, donde: { modo: "metro", comunas: [] }, lupa: "no", interesNuevos: true });
      const okNo = validarPedidoPerfil({ experiencia: "uno", objetivo: "arriendo", numeros: base, aporte: 100_000, donde: { modo: "metro", comunas: [] }, lupa: "no" });
      if (!ok.ok || !okNo.ok) F("14 · un pedido válido con o sin «Avísame» no pasa");
      else {
        const fila = filaPerfil("u", ok.pedido, calcularPerfil(ok.pedido, CFG), { esPrueba: true, existe: false, elegidos: [] });
        if (fila.camino !== "usado" || fila.tope_renta_uf !== c.topeRentaUF || fila.tope_pie_uf !== c.topePieUF || fila.tope_uf !== c.topeUF) F("14 · el perfil no guarda los dos topes y el camino");
        if (fila.interes_nuevos !== true || typeof fila.interes_nuevos_at !== "string") F("14 · el perfil no guarda «Avísame»");
        const filaNo = filaPerfil("u", okNo.pedido, calcularPerfil(okNo.pedido, CFG), { esPrueba: true, existe: true, elegidos: [] });
        if ("interes_nuevos" in filaNo) F("14 · un perfil rehecho sin «Avísame» borra un sí anterior");
      }
      const ruta = codigo("src/app/api/asesoria/interes-nuevos/route.ts");
      if (!/if \(!user\) return NextResponse\.json\(\{ error: "sin-sesion" \}, \{ status: 401 \}\);/.test(ruta) || !/if \(!acceso\.habilitada\) return NextResponse\.json\(\{ error: "no-existe" \}, \{ status: 404 \}\);/.test(ruta)) F("14 · la ruta de «Avísame» sin sesión o sin el interruptor");
      if (!/\.update\(\{ interes_nuevos: true, interes_nuevos_at: new Date\(\)\.toISOString\(\), updated_at: new Date\(\)\.toISOString\(\) \}\)\s*\.eq\("user_id", user\.id\)/.test(ruta)) F("14 · la ruta de «Avísame» escribe algo más que su respuesta, o de otra cuenta");
      if (/email|resend|enviarCorreo|sendEmail|capturarServidor/i.test(ruta) || /email|resend|enviarCorreo|sendEmail/i.test(codigo("src/lib/asesoria/perfil.ts"))) F("14 · «Avísame» manda un correo (todavía solo se guarda)");
      // e · ninguna pregunta nueva: los pasos son los mismos.
      if (Object.keys(ESTADO_INICIAL).filter((k) => !["v", "paso", "cerrada"].includes(k)).join() !== "experiencia,objetivo,numeros,aporte,donde,lupa,interesNuevos") F("14 · el recorrido ganó una pregunta");
      const sql = leer("supabase/migrations/20261127_asesoria_dos_topes.sql");
      for (const col of ["camino text not null default 'usado'", "tope_renta_uf numeric", "tope_pie_uf numeric", "interes_nuevos boolean", "interes_nuevos_at timestamptz"]) if (!sql.includes(col)) F(`14 · la migración no trae ${col}`);
    }

    // ── 15 · LA REGLA ÚNICA DEL TOPE (tope/regla.ts, decisión de Fabrizio del 27-nov-2026) ──
    {
      // ⚠ ACTA (30-nov-2026, decisión de Fabrizio): trámites de un usado de 2 % a 1,5 % → gastos 3,88 %: pie ÷ 23,88 % y (pie + crédito) ÷ 1,0388.
      if (pieMasGastosPct("usado") !== 23.88 || GASTOS_COMPRA.usado.tramitesPct !== 1.5 || GASTOS_COMPRA.usado.comisionPct !== 2.38 || CAMINOS.usado.gastosPct !== 3.88) F("15 · el pie más los gastos de un usado no es 20 % + 1,5 % de trámites + 2,38 % de comisión = 23,88 %");
      if (GASTOS_COMPRA.nuevo.tramitesPct !== 1 || GASTOS_COMPRA.nuevo.comisionPct !== 0) F("15 · los gastos de un nuevo no son 1 % de trámites sin comisión");
      const t = topesDeCompra({ pieUF: 600, creditoUF: 3000 });
      if (!cerca(t.topePieUF ?? 0, 600 / 0.2388, 0.01) || !cerca(t.topeRentaUF ?? 0, 3600 / 1.0388, 0.01) || t.limita !== "pie") F(`15 · los topes no son pie ÷ 23,88 % y (pie + crédito) ÷ 1,0388 (${JSON.stringify(t)})`);
      const sinPie = topesDeCompra({ pieUF: null, creditoUF: 3000 });
      if (!cerca(sinPie.topeUF, 3000 / 0.8, 0.01) || sinPie.topePieUF !== null) F("15 · sin pie, el tope no es el crédito ÷ 80 % (los gastos los paga el pie que hace falta)");
      // La misma cuenta en Invierte: con el plazo por edad y la forma de la renta, la cifra antes de redondear es la de la asesoría.
      for (const n of [base, { ...base, tipoRenta: "boletas" as const, edad: "e4" as const, deudas: "d1" as const }, { ...base, pie: "p4" as const, edad: "e3" as const }]) {
        const a = capacidad(n, CFG);
        const renta = n.renta === "r3" ? 2_500_000 : 0;
        const deudas = n.deudas === "d1" ? 200_000 : 0;
        const pie = n.pie === "p4" ? 900 : 600;
        const i = hastaCuanto({ preaprobado: "no", pieUF: pie, rentaCLP: renta, otrasCuotasCLP: deudas, tasaPct: CFG.tasaPct, uf: CFG.uf, plazoAnios: a.plazo, tipoRenta: n.tipoRenta });
        if (Math.floor(i.topeUF / 10) * 10 !== a.topeUF) F(`15 · Invierte y la asesoría no dan el mismo tope (${i.topeUF} contra ${a.topeUF}, ${n.tipoRenta}, ${a.plazo} años)`);
      }
      const ps = codigo("src/lib/invierte-v2/perfil-servidor.ts");
      if (!/plazoAnios: previo\?\.plazoAnios \?\? null, tipoRenta: previo\?\.tipoRenta \?\? null \}\);/.test(ps)) F("15 · confirmarPerfil no usa el plazo y la renta del perfil de la asesoría");
      const pv = codigo("src/lib/invierte-v2/perfil.ts");
      if (!/creditoPorRentaRegla\(\{ rentaCLP, otrasCuotasCLP, tasaPct, uf, plazoAnios: o\.plazoAnios \?\? PLAZO_MAX, tipoRenta: o\.tipoRenta \?\? "contrato" \}\)/.test(pv) || /Math\.pow|\*\* -/.test(pv)) F("15 · Invierte tiene su propia cuenta del crédito (no la de la regla)");
      // B4: una cifra, un redondeo. La fórmula y la tarjeta muestran las mismas.
      const c = capacidad(base, CFG);
      if (c.porRentaUF !== c.topeRentaUF || c.porPieUF !== c.topePieUF) F("15 · la fórmula y la tarjeta del tope no usan la misma cifra");
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): RETIRADA — «15 · la fórmula no muestra las cifras redondeadas de la capacidad». Vigilaba que
      // «Así lo calculo» mostrara las dos cuentas (÷ 23,88 % y ÷ 1,0388) con las cifras redondeadas de capacidad.ts. Esa cuenta salió con la
      // lámina: «Cómo lo calculé» (03b) dice lo que presta el banco, el pie y el total. La regla de la cifra única sigue arriba (porRentaUF/porPieUF).
      const Fo = ASESORIA_COPY.formula;
      if (Fo.porPieCifra(600, 2510) !== "UF 600 ÷ 23,88 % = UF 2.510" || !/÷ 1,0388 =/.test(Fo.porRentaCifra(3270, 600, 3700)) || !/gastos de la compra \(3,88 %\)/.test(Fo.porPie)) F("15 · la fórmula no cuenta los gastos en su texto");
      // La lámina 3: solo cuando limita el pie, «Con UF 100 más llegas a UF X» con la misma regla.
      const mas = topeConMasPie(c);
      if (c.limita !== "pie" || mas !== Math.min(c.topeRentaUF, Math.floor(700 / 0.2388 / 10) * 10)) F(`15 · «con UF 100 más» no es el tope con 100 de pie más (${mas})`);
      if (topeConMasPie(capacidad({ ...base, renta: "r1", pie: "p4" }, CFG)) !== null) F("15 · «lo que te frena es el pie» aparece cuando limita la renta");
      if (Fo.frenaPie(2860) !== "Lo que te frena es el pie, no la renta. Con UF 100 más llegas a UF 2.860.") F("15 · el texto de la lámina 3 no es el aprobado");
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): RETIRADA — «15 · la fórmula no dice qué la frena». «Lo que te frena es el pie… Con UF 100 más»
      // vivía en la pantalla de la fórmula, que salió con la lámina. topeConMasPie y su texto siguen en la biblioteca (lo de arriba).
    }

    // ── 16 · LO QUE RINDE CADA COMUNA: la mediana (decisión de Fabrizio, 27-nov-2026) ──
    {
      if (MIN_DEPTOS_COMUNA_RINDE !== 15) F("16 · el mínimo por comuna no es 15");
      // A: 15 deptos con cap 4 % + k² · 0,02 % (asimétrica: mediana 4,98 %, media 5,35 %) y uno de 20 % que no cuenta; B: 14 (no entra).
      const arr = (cap: number, precio = 3000) => Math.round((cap * precio * CFG.uf) / 12);
      const capA = (k: number) => 0.04 + k * k * 0.0002;
      const A = Array.from({ length: 15 }, (_, k) => cand(`a${k}`, { comuna: "A", arriendo: arr(capA(k)) }));
      const raro = cand("araro", { comuna: "A", arriendo: arr(0.2) });
      const B = Array.from({ length: 14 }, (_, k) => cand(`b${k}`, { comuna: "B", arriendo: arr(0.09) }));
      const r = rindePorComuna([...A, raro, ...B], CFG.uf);
      if (r.rinde.length !== 1 || r.rinde[0].comuna !== "A" || !cerca(r.rinde[0].cap, capA(7), 0.0002) || r.rinde[0].n !== 15) F(`16 · lo que rinde la comuna no es la mediana sin los de más de 12 % y sin comunas chicas (${JSON.stringify(r.rinde)})`);
      const todos = [...A.map((_, k) => capA(k)), ...B.map(() => 0.09)].sort((x, y) => x - y);
      if (!cerca(r.santiago ?? 0, todos[Math.floor(todos.length / 2)], 0.0002)) F("16 · «Todo Santiago» no es la mediana de todos (sin los de más de 12 %)");
      // ⚠ ACTA (01-dic-2026, cuarta vuelta de Franco en celular): RETIRADAS — «16 · la fila gris no dice «Todo Santiago»» y «16 · la fila gris
      // no es todo Santiago». La tarjeta del cap rate por comuna salió del recorrido por decisión de Fabrizio (recomendaba solo por arriendo y
      // eso cambia con la regla nueva). La mediana de Santiago sigue calculándose (rindePorComuna, arriba) y /agregados la sigue devolviendo.
      if (!/santiago: a\?\.santiago \?\? null/.test(codigo("src/app/api/asesoria/agregados/route.ts"))) F("16 · /agregados no devuelve la mediana de Santiago");
    }

    // ── 17 · LAS TARJETAS DE TUS DEPTOS (tarjetas.ts) ──
    {
      const cfg = { plazo: 30, tasaPct: CFG.tasaPct, uf: CFG.uf };
      const d = (id: string, o: { precioUF?: number; flujo?: number | null; lat?: number; lng?: number }) => ({ id, comuna: "Santiago", dormitorios: 2, precioUF: o.precioUF ?? 3000, flujo: o.flujo === undefined ? 0 : o.flujo, cap: 0.06, lat: o.lat ?? -33.40, lng: o.lng ?? -70.52 });
      const t = tarjetasDelPerfil([d("a", { flujo: 10_000, precioUF: 2500 }), d("b", { flujo: 90_000, lat: -33.4374154, lng: -70.6512777 }), d("c", { flujo: 40_000, precioUF: 2600 })], cfg);
      if (t.map((x) => x.id).join() !== "b,c,a") F(`17 · las tarjetas no van ordenadas por lo que dejan al mes (${t.map((x) => x.id).join()})`);
      if (t.filter((x) => x.masBarato).map((x) => x.id).join() !== "a") F("17 · «El más barato» no cae en el de menor precio");
      if (!t[0].metro || t[0].metro.m > 1000 || t.find((x) => x.id === "a")!.metro !== null) F("17 · «A X m del metro» no sale solo con una estación a 1 km o menos");
      if (tarjetasDelPerfil([d("x", { precioUF: 2000 })], cfg)[0].masBarato) F("17 · con un solo depto dice «El más barato»");
      if (tarjetasDelPerfil([d("x", { precioUF: 2000 }), d("y", { precioUF: 2000 })], cfg).some((x) => x.masBarato)) F("17 · con un empate dice «El más barato»");
      const tasa = t[0].tasa;
      const pt = pruebaTasa({ precioUF: 3000, flujoCLP: 90_000, plazo: 30, tasaPct: CFG.tasaPct, uf: CFG.uf });
      if (!tasa || tasa.aguanta !== pt.aguanta || tasa.poneCLP !== pt.poneCLP) F("17 · la línea de tasa no es la prueba de tasa del depto");
      if (tarjetasDelPerfil([d("n", { flujo: null })], cfg)[0].tasa !== null) F("17 · sin flujo se inventa una prueba de tasa");
      const P = ASESORIA_COPY.perfil;
      if (P.masBarato !== "El más barato" || P.metro("Santa Isabel", 437) !== "A 440 m del metro Santa Isabel" || P.aguanta !== "Aguanta si la tasa sube 1 punto" || P.conPunto(8000) !== "Con un punto más de tasa, pones $8.000 al mes") F("17 · los textos de las tarjetas no son los aprobados");
      const comp = codigo("src/app/explorar/asesoria/asesoria.tsx");
      if (/porQue/.test(comp) || "porQue" in P) F("17 · quedan las etiquetas viejas («El que mejor rinde», «El que pide menos»)");
      // ⚠ ACTA (30-nov-2026, un solo perfil, §29.1): las tarjetas de los deptos viven en la página.
      const vistaT = existsSync(join(RAIZ, "src/app/explorar/perfil/vista.tsx")) ? codigo("src/app/explorar/perfil/vista.tsx") : "";
      if (!/\{d\.masBarato && <span data-mi-perfil="etq-barato">\{P\.masBarato\}<\/span>\}/.test(vistaT) || !/\{d\.metro && <span data-mi-perfil="etq-metro">\{P\.metro\(d\.metro\.nombre, d\.metro\.m\)\}<\/span>\}/.test(vistaT)) F("17 · las etiquetas no salen solo cuando son verdad");
      if (!/\{d\.tasa && <span className="mp-depto-tasa" data-mi-perfil="tasa">\{d\.tasa\.aguanta \? P\.aguanta : P\.conPunto\(d\.tasa\.poneCLP\)\}<\/span>\}/.test(vistaT)) F("17 · la tarjeta no lleva su prueba de tasa");
      if (!/tres: tarjetasDelPerfil\(tres\.map\(/.test(codigo("src/app/api/asesoria/perfil/route.ts"))) F("17 · /perfil no arma las tarjetas con tarjetasDelPerfil");
      if (/estres|estresTitulo|subeTasa|mesVacio/.test(comp + JSON.stringify(Object.keys(P)))) F("17 · queda «Si algo se mueve» (C8)");
    }

    // ── 18 · «X DE CADA 10 SE PAGAN SOLOS» (C7) ──
    {
      if (UMBRAL_SOLOS !== 0.8) F("18 · el umbral no es 8 de cada 10");
      const a = sePaganSolos(10, 8), b = sePaganSolos(10, 7), c = sePaganSolos(2130, 1930), z = sePaganSolos(0, 0), h = sePaganSolos(100, 88);
      if (!a.mostrar || a.k !== 8 || b.mostrar || !c.mostrar || c.k !== 9 || z.mostrar || h.k !== 8) F(`18 · la regla de la buena noticia no es «al menos 80 %, hacia abajo» (${JSON.stringify([a, b, c, z])})`);
      const A = ASESORIA_COPY.alMes;
      // ⚠ ACTA (30-nov-2026, asesoría e2): la buena noticia es una frase con las cifras de la persona y sin «Puedo poner algo al mes» (§28).
      if ("puedoPoner" in A || "noPones" in A) F("18 · vuelven «Puedo poner algo al mes» o «No tienes que poner plata cada mes»");
      if (A.solosLinea(1930, 2130) !== "1.930 de los 2.130 que te alcanzan te dejan plata cada mes, después del dividendo y los gastos.") F("18 · la línea de la buena noticia no es la de la lámina");
      if (A.izq !== "Nada" || /casi todo depto/i.test(A.pregunta)) F("18 · el slider dice algo falso o su izquierda no es «Nada»");
      const comp = codigo("src/app/explorar/asesoria/asesoria.tsx");
      // ⚠ ACTA (30-nov-2026, asesoría e2): con el slider cerrado `calzan` SON los que le alcanzan (el contador no se mueve) y el aporte 0 se
      // cuenta aparte (respuestas[0]).
      // ⚠ ACTA (01-dic-2026, Franco en celular, lámina lamina-chat-celular-01dic): RETIRADA — «18 · la buena noticia no se decide con 0 al mes contra los que te alcanzan». El aporte ya no es la buena noticia ni el slider: es la pregunta de plata al mes, un filtro con cuántos deptos quedan por monto (FRANCO-CELULAR §4.6 y §5).
      // ⚠ ACTA (30-nov-2026, asesoría e2): «los que te alcanzan» en el aporte salen del mismo alto que la fórmula (ALTO_MAXIMO con plazo corto).
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): sin fórmula ni slider, la regla es que haya UN solo «te alcanzan»: la tarjeta del resultado y
      // los que calzan (el cierre y el mapa) salen del mismo `alcanzan`.
      if ((comp.match(/const alcanzan = useMemo/g) ?? []).length !== 1 || !/const enSuLugar = enLugar \? alcanzan\.filter\(enLugar\) : alcanzan;/.test(comp) || !/n=\{alcanzan\?\.length \?\? null\}/.test(comp)) F("18 · «los que te alcanzan» de los que calzan no son los de la tarjeta del resultado");
      // ⚠ ACTA (01-dic-2026, Franco en celular, lámina lamina-chat-celular-01dic): RETIRADA — «18 · el aporte no parte en 0». El aporte ya no es la buena noticia ni el slider: es la pregunta de plata al mes, un filtro con cuántos deptos quedan por monto (FRANCO-CELULAR §4.6 y §5).
      // ⚠ ACTA (01-dic-2026, Franco en celular, lámina lamina-chat-celular-01dic): RETIRADA — «18 · en la buena noticia «Seguir» no es el único botón, el principal». El aporte ya no es la buena noticia ni el slider: es la pregunta de plata al mes, un filtro con cuántos deptos quedan por monto (FRANCO-CELULAR §4.6 y §5).
      // ⚠ ACTA (01-dic-2026, Franco en celular, lámina lamina-chat-celular-01dic): RETIRADA — «18 · sin la buena noticia, el slider no queda abierto». El aporte ya no es la buena noticia ni el slider: es la pregunta de plata al mes, un filtro con cuántos deptos quedan por monto (FRANCO-CELULAR §4.6 y §5).
    }

    // ── 19 · EL DESTINO: Invierte con los tres (D14 y punto 2 de Fabrizio) ──
    {
      const comp = codigo("src/app/explorar/asesoria/asesoria.tsx");
      const def = comp.match(/export const urlSeguirDeptos = \(ids: readonly string\[\]\): string =>\s*`([^`]+)`;/);
      if (!def || def[1] !== '/invierte/${ids[0]}?${new URLSearchParams({ desde: "explorar", ...(ids.length > 1 ? { mas: ids.slice(1).join(",") } : {}) })}') F("19 · el botón no lleva al primer depto con los otros en la dirección");
      if (urlEsperada(["a", "b", "c"]) !== "/invierte/a?desde=explorar&mas=b%2Cc") F("19 · la dirección del botón no es la esperada");
      // ⚠ ACTA (30-nov-2026, un solo perfil): «Seguir con estos deptos» va en la página (el rojo de la hoja queda solo en «Partir»).
      const vistaS = existsSync(join(RAIZ, "src/app/explorar/perfil/vista.tsx")) ? codigo("src/app/explorar/perfil/vista.tsx") : "";
      if (!/<a className="as-principal" data-rojo="1" href=\{urlSeguirDeptos\(ids\)\} data-mi-perfil="seguir">\{M\.seguir\(m\.deptos\.length\)\}<\/a>/.test(vistaS) || MI_PERFIL_COPY.seguir(3) !== "Seguir con estos deptos" || MI_PERFIL_COPY.seguir(1) !== "Seguir con este depto") F("19 · el perfil no lleva el botón rojo «Seguir con estos deptos»");
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): «Partir» (rojo) pasó a «Empezar» en negro, según la lámina: el chat ya no tiene ningún botón
      // rojo, y Mi perfil sigue con uno solo («Seguir con estos deptos»).
      if (/data-rojo/.test(comp) || /data-rojo/.test(codigo("src/app/explorar/asesoria/tres.tsx")) || /data-rojo/.test(codigo("src/app/explorar/asesoria/hoja-cuenta.tsx")) || (vistaS.match(/data-rojo="1"/g) ?? []).length !== 1) F("19 · el rojo aparece en otro botón que «Seguir con estos deptos»");
      const ad = codigo("src/lib/invierte-v2/asesoria-servidor.ts");
      if (!/if \(!orden \|\| !perfil \|\| perfil\.origen !== "asesoria" \|\| perfil\.topeSupuestos\?\.adoptadoInvierte\) return \{ adoptado: false \};/.test(ad)) F("19 · la adopción del perfil no exige orden, perfil de la asesoría y una sola vez");
      if (!/for \(const avisoId of perfil\.elegidos\) \{\s*const s = await sumarDepto\(admin, user, avisoId, null, "mapa", null\)/.test(ad)) F("19 · al firmar no se suman los deptos elegidos");
      if (/hastaCuanto\(/.test(ad)) F("19 · la adopción recalcula el tope (manda el de la asesoría)");
      const pg = codigo("src/app/invierte/perfil/page.tsx");
      if (!/if \(\(await adoptarPerfilAsesoria\(admin, \{ id: user\.id, email: user\.email \?\? null \}\)\)\.adoptado\) redirect\(URL_BASE\);/.test(pg)) F("19 · Invierte vuelve a preguntar el perfil a quien viene de la asesoría (o no lo lleva a sus deptos)");
      const ct = codigo("src/app/invierte/[avisoId]/page.tsx");
      if (!/if \(perfil\?\.origen === "asesoria" && perfil\.topePieUF != null && depto\.precioUF != null && depto\.precioUF <= perfil\.topePieUF && !inicial\?\.pie\)/.test(ct) || !/\{!inicial\?\.pieConocido && !asesoria && <fieldset className="inv-pregunta">/.test(codigo("src/components/invierte-v2/ContactoForm.tsx"))) F("19 · el contacto vuelve a preguntar el pie que ya dijo en la asesoría");
      const ac = codigo("src/lib/invierte-v2/acceso-servidor.ts");
      if (!/if \(modo !== "lista"\) return false;\s*return accesoPorAsesoria\(user\?\.id \?\? null\);/.test(ac) || !/const \{ modo \} = await estadoAsesoria\(\);\s*if \(modo !== "lista"\) return false;/.test(ac) || !/return a\.habilitada && a\.prueba;/.test(ac)) F("19 · el acceso de prueba abre Invierte fuera de «lista» o a alguien que no está en la lista de la asesoría");
    }

    // ── 20 · LA SEGUNDA VUELTA EN PANTALLA ──
    {
      const comp = codigo("src/app/explorar/asesoria/asesoria.tsx");
      const css = leer("src/app/explorar/asesoria/asesoria.css");
      // C6: sin «Cerca de mi pega».
      for (const f of ["src/app/explorar/asesoria/asesoria.tsx", "src/lib/asesoria/lugar.ts", "src/lib/asesoria/estado.ts", "src/lib/asesoria/perfil.ts", "src/lib/asesoria/eventos.ts", "src/lib/asesoria/estilo-marcas.ts", "src/app/explorar/mapa-explorar.tsx"]) if (/pega\b|RADIO_PEGA|cercaDe\(/i.test(codigo(f))) F(`20 · queda «Cerca de mi pega» en ${f}`);
      if ("pega" in ASESORIA_COPY.donde || "tocaPega" in ASESORIA_COPY.donde) F("20 · quedan los textos de la pega");
      if (validarPedidoPerfil({ experiencia: "uno", objetivo: "arriendo", numeros: base, aporte: 0, donde: { modo: "pega", comunas: [] }, lupa: "no" }).ok) F("20 · el perfil todavía acepta «pega»");
      // C10: la lupa.
      const L = ASESORIA_COPY.lupa;
      // ⚠ ACTA (30-nov-2026, arreglos antes del merge): los pasos dependen del tipo de renta (mi-perfil.ts › pasosLupa, §29.4); el último,
      // siempre el de la CMF.
      if (!/CMF/.test(pasosLupa("contrato").at(-1) ?? "") || !/CMF/.test(pasosLupa("boletas").at(-1) ?? "")) F("20 · los pasos de la lupa no terminan con el de la CMF");
      if (!L.pregunta.endsWith("Queda en tu perfil, para orientarte mejor.") || /nadie más/.test(L.pregunta)) F("20 · la lupa todavía dice «Esto no lo ve nadie más»");
      // C12: la preaprobación.
      // ⚠ ACTA (30-nov-2026, un solo perfil): la preaprobación la dice la página —la línea de la tarjeta del tope y, sin ella, la fila de
      // «Lo que mejora tu resultado»—; las tres líneas de la hoja salieron con ella.
      const vistaPr = existsSync(join(RAIZ, "src/app/explorar/perfil/vista.tsx")) ? codigo("src/app/explorar/perfil/vista.tsx") : "";
      if (!/M\.linea\(m\.plazo, m\.preaprobado\)/.test(vistaPr) || !/m\.mejora\.preaprobacion \? \{ k: "preaprobacion"/.test(vistaPr)) F("20 · el perfil no dice la línea de la preaprobación");
      // F19 y F20.
      // ⚠ ACTA (30-nov-2026, asesoría e2, lámina MovilLimpio): «1.622 de los 4.507 te calzan».
      if (ASESORIA_COPY.calzanDe(3624, 4512) !== "3.624 de los 4.512 te calzan") F("20 · la cuenta del mapa no dice «X de los Y te calzan»");
      // ⚠ ACTA (27-nov-2026, tercera vuelta, punto 5): el paso 0 ya no repite el universo de la burbuja; parte con la pregunta (§24).
      // F21: la hoja de registro con el número real, y el chat de atrás no la repite.
      const h3 = textosHoja({ motivo: "asesoria", pin: null, deptosAsesoria: 3 }), h2 = textosHoja({ motivo: "asesoria", pin: null, deptosAsesoria: 2 }), h0 = textosHoja({ motivo: "asesoria", pin: null, deptosAsesoria: 0 });
      if (h3.titulo !== "Tu perfil y tus 3 deptos están listos." || h3.cuerpo !== "Crea tu cuenta gratis y te los muestro. Trae un crédito de regalo." || h2.titulo !== "Tu perfil y tus 2 deptos están listos." || /\d/.test(h0.titulo)) F(`20 · la hoja de registro no dice el número real de deptos (${h3.titulo} / ${h2.titulo} / ${h0.titulo})`);
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): RETIRADAS — «20 · el chat repite el texto de la hoja de registro, o la hoja no recibe cuántos
      // deptos» y «20 · el mapa no pasa cuántos deptos a la hoja de registro». «Ver lo que encontré» → hoja de registro con «tus N deptos» salió
      // con la lámina: ahora es «Ver este depto» → la hoja de la cuenta 08, con el resumen del perfil (FRANCO-CELULAR §9.4 y §9.6). textosHoja
      // sigue en la biblioteca y lo de arriba lo sigue midiendo.
      const cli = codigo("src/app/explorar/explorar-cliente.tsx");
      // F22: con la hoja cerrada, el filtro se ve en la barra y se quita.
      if (!/\{filtroAsesoria\?\.cerrada && \(\s*<button type="button" className="ex-boton" data-activo="1" data-explorar="filtro-perfil" aria-label=\{FILTRO_PERFIL_COPY\.quitar\} onClick=\{\(\) => setQuitarAsesoria\(\(n\) => n \+ 1\)\}>/.test(cli) || !/quitarFiltro=\{quitarAsesoria\}/.test(cli)) F("20 · con la hoja cerrada, el filtro del perfil no se ve ni se quita desde la barra (F22)");
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): la misma regla; el filtro quitado deja la clave en «nada» y el mapa recibe null.
      if (!/cerrada: visible === "chica",/.test(comp) || !/cambiar\(\(x\) => \(\{ \.\.\.x, sinFiltro: true \}\)\);/.test(comp) || !/const filtroQuitado = e\?\.sinFiltro === true && visible === "chica";/.test(comp)
        || !/: filtroQuitado \|\| !conResultado \|\| \(visible === "chica" && !enCierre\) \? "nada"/.test(comp) || !/if \(claveFiltro === "nada"\) \{ p\.alFiltrar\(null\); return; \}/.test(comp)) F("20 · quitar el filtro no lo apaga hasta «Retomar»");
      if (!/const retomar = \(\) => \{ cambiar\(\(x\) => \(\{ \.\.\.x, cerrada: false, sinFiltro: false, vista: "chat" \}\)\);/.test(comp)) F("20 · «Retomar» no vuelve a poner el filtro");
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): RETIRADA — «20 · desde el perfil se montan dos contadores (F23)». Vigilaba que la pastilla
      // «as-cuenta» no se montara junto al perfil de la hoja; las dos salieron con la lámina. La pastilla de la vista (06/07) solo existe con el
      // chat abierto en el cierre, y el contador del mapa se esconde mientras haya filtro de la asesoría (§24, reescrita).
      // ⚠ ACTA (30-nov-2026, asesoría e2): «Retomar» pasó a ser el botón de Franco; la regla F23 sigue igual.
      if (!/const fab = !p\.tapado && \(\s*<button type="button" className="as-raiz as-fab ph-no-capture"/.test(comp) || !/tapado=\{!!tarjeta\}/.test(cli)) F("20 · el botón de Franco tapa los botones de la tarjeta del depto (F23)");
      // E17: la pastilla en dos líneas como mucho.
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): RETIRADA — «20 · la pastilla del mapa puede pasar de dos líneas (E17)». Era el tope de líneas
      // de la pastilla «as-cuenta», que salió con la lámina. La pastilla nueva (as-pastilla, láminas 06/06b/07) no tiene tope de líneas ni
      // lo vigila ningún tier (la sonda de FRANCO-CELULAR mide la hoja, no la pastilla): queda anotado como hueco, no como cubierto.
      // G24: la burbuja con el número, el ícono de Franco, el degradado solo en la burbuja y el tope.
      const B = ASESORIA_COPY.burbuja;
      if (B.titulo !== "¿Cuáles te alcanzan a ti?" || B.revisados !== "Revisados anoche, uno por uno" || B.numero(4512, 19037).n !== "4.512" || B.numero(4512, 19037).de !== "de 19.037 convienen") F("20 · la burbuja no dice lo de la lámina");
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): RETIRADA — «20 · la burbuja no parte con el número». La burbuja con el número salió con la
      // lámina: la entrada 01 es un pop-up con título y cuerpo, sin cifra (decisión de Fabrizio). Los textos de la burbuja siguen en ASESORIA_COPY.
      // ⚠ ACTA (30-nov-2026, asesoría e2, pedido de Fabrizio: «el wordmark "F." sin fondo negro»): el ícono cuadrado pasó a la marca «f.»
      // sin fondo (MarcaF), también en la barra del mapa en el teléfono y en Mi perfil de inversión.
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): la marca va en el botón de Franco (28, blanca sobre negro) y en el encabezado de la hoja (22).
      // ⚠ ACTA (09-dic-2026, pasada sobre a1815666, punto 3): mientras elige, junto a la marca va «Volver al de X» en vez de «Franco».
      // ⚠ ACTA (09-dic-2026, el recorrido de la página, tanda 0): el modo de elegir otro en el mapa salió (lo reemplazan los tres parecidos de la lámina 15b); junto a la marca vuelve a ir solo «Franco».
      if (!/<button type="button" className="as-raiz as-fab ph-no-capture"[^>]*>\s*<MarcaF tamano=\{28\} color="#FFFFFF" \/>/.test(comp) || !/<span className="as-f" aria-hidden="true"><MarcaF tamano=\{22\} color="currentColor" \/><\/span>\s*<p className="as-quien-n" data-asesoria="encabezado">/.test(comp)
        || /src="\/icon\.png"/.test(comp) || />F<\/span>/.test(comp)) F("20 · la marca de Franco no es «f.» sin fondo");
      if (/icon\.png/.test(codigo("src/app/explorar/explorar-cliente.tsx")) || /icon\.png/.test(codigo("src/app/explorar/perfil/vista.tsx"))) F("20 · la barra del mapa o Mi perfil de inversión siguen con el ícono de fondo negro");
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): según la lámina, el degradado azul-ciruela va en la tarjeta del resultado (03) y la del cierre
      // (05), una sola regla en el CSS (.as-degradado); la entrada (01) y la cuenta (08) llevan su banda con el rojo al final.
      if ((comp.match(/className="as-degradado /g) ?? []).length !== 2 || !/className="as-degradado as-resultado"/.test(comp) || !/className="as-degradado as-cierre"/.test(comp)
        || (css.match(/var\(--as-degradado\)/g) ?? []).length !== 1 || !/\.as-degradado \{[^}]*background: var\(--as-degradado\);/.test(css)) F("20 · el degradado aparece fuera del resultado y del cierre");
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): el rojo, solo en sus usos según la lámina — la definición del token, las bandas de la entrada
      // y de la cuenta, y el error de formulario de la cuenta. Ningún rojo en línea en los componentes.
      {
        const reglasRojas = Array.from(css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)).filter((m) => /#C8323C|--as-rojo|signal-red/i.test(m[2])).map((m) => m[1].trim());
        // ⚠ ACTA (04-dic-2026, prueba del teléfono, punto 8): la tarjeta compacta de los 3 dice el flujo negativo en rojo —«montos
        // negativos» es uno de los cuatro usos del rojo (CLAUDE.md)—, solo con el atributo data-neg, nunca en el positivo.
        // ⚠ ACTA (04-dic-2026, las dos puertas de un depto, lámina B): la hoja de la firma marca en rojo el campo con error y su mensaje —el
        // cuarto uso del rojo, «los errores de formulario» (CLAUDE.md › Regla del rojo)—. La marca de Franco de la hoja es la compartida
        // (MarcaF), sin punto rojo a mano.
        const permitidas = [".as-raiz", ".as-entrada-banda", '.as-tc-l3 b[data-neg="1"]', ".as-cuenta-banda", ".as-cuenta-error", '.as-firma-campo input[aria-invalid="true"]', ".as-firma-error"];
        if (reglasRojas.join("|") !== permitidas.join("|")) F(`20 · el rojo se usa fuera de sus usos (${reglasRojas.join(", ")})`);
        if (!/\.as-cuenta-error \{[^}]*color: var\(--as-rojo\);/.test(css)) F("20 · el error de la cuenta no va en rojo");
        for (const f of ["src/app/explorar/asesoria/asesoria.tsx", "src/app/explorar/asesoria/tres.tsx", "src/app/explorar/asesoria/hoja-cuenta.tsx"]) if (/#C8323C|signal-red|as-rojo/i.test(codigo(f))) F(`20 · rojo en línea en ${f}`);
      }
      // La foto de la calle: la de siempre, solo con la tarjeta en pantalla.
      // ⚠ ACTA (30-nov-2026, un solo perfil): la foto va en la página; los 3 están en la primera pantalla, así que la calle se pide para los
      // tres al cargar, con la imagen diferida (la de siempre: ImagenDepto).
      const vistaF = existsSync(join(RAIZ, "src/app/explorar/perfil/vista.tsx")) ? codigo("src/app/explorar/perfil/vista.tsx") : "";
      if (!/const tipos = useCalle\(ids\);/.test(vistaF) || !/<ImagenDepto avisoId=\{d\.id\} tipo=\{tipos\[d\.id\]\} clase="mp-foto-img" carga="lazy" \/>/.test(vistaF)) F("20 · la foto del depto no es la vista de la calle");
    }

    // ── 21 · LOS DATOS MALOS FUERA DEL PERFIL (tercera vuelta, 27-nov-2026) ──
    {
      // ⚠ ACTA (30-nov-2026, decisión de Fabrizio): sale la regla de los 3D chicos —el diagnóstico del motor mostró que la tipología es real
      // y su arriendo está bien estimado—; se mantienen los comparables, el p90 del arriendo por m² y el cap rate sobre 12 %.
      const P = { plazo: 30 as const, aporte: 100_000, topeUF: 5000, comunas: [] as string[], uf: CFG.uf };
      const arr = (cap: number) => Math.round((cap * 3000 * CFG.uf) / 12);
      const u = universoDe([
        cand("cap125", { arriendo: arr(0.125) }), cand("cap95", { arriendo: arr(0.095), lat: -33.3 }),
        cand("3d44", { dormitorios: 3, m2: 44, lat: -33.2 }), cand("2d44", { dormitorios: 2, m2: 44, lat: -33.1 }),
        cand("3dnull", { dormitorios: 3, m2: null, lat: -33.0 }), cand("3d50", { dormitorios: 3, m2: 50, lat: -33.5 }), cand("4d48", { dormitorios: 4, m2: 48, lat: -33.6 }),
      ], P).map((c) => c.id).sort().join();
      // ⚠ ACTA (27-nov-2026, cuarta vuelta): el corte volvió a 12 % (cap125 sale, el de 11-12 % ya no).
      if (u !== "2d44,3d44,3d50,3dnull,4d48,cap95") F(`21 · el universo del perfil no saca el cap rate sobre 12 % o sigue sacando los 3D o más de menos de 50 m² (${u})`);
      // La palanca usa el mismo universo (palanca.ts › universoDe): un 3D de 44 m² también hace aparecer deptos.
      const conPie600 = palanca([cand("grande", { dormitorios: 3, m2: 70, precioUF: 2400, f: { 30: -40_000 } })], { ...P, topeUF: 1220 }, { ...base, pie: "p2" }, CFG);
      if (!conPie600 || conPie600.n !== 1) F("21 · el fixture de la palanca no la ejercita (un 3D de 70 m² con pie UF 600 debía aparecer)");
      const pP = palanca([cand("chico", { dormitorios: 3, m2: 44, precioUF: 2400, f: { 30: -40_000 } })], { ...P, topeUF: 1220 }, { ...base, pie: "p2" }, CFG);
      if (!pP || pP.n !== 1) F("21 · la palanca no cuenta un 3D de menos de 50 m²");
      // Las medianas siguen con el corte de 12 % (lo aprobado para «Todo Santiago»).
      const once = Array.from({ length: 15 }, (_, k) => cand(`m${k}`, { comuna: "M", arriendo: arr(0.11) }));
      if (rindePorComuna(once, CFG.uf).rinde.length !== 1) F("21 · las medianas por comuna sacan los de 11 % (su corte es 12 %)");
      // Los m² llegan en la fila (posición 15) y, sin ella, quedan nulos.
      const fila = ["x", "Ñuñoa", -33.4, -70.6, 3, 3000, 70, 600_000, -1, -1, -1, -1, true, true, true] as unknown as FilaCandidato;
      if (candidatoDeFila(fila).m2 !== null || candidatoDeFila([...fila, 44] as unknown as FilaCandidato).m2 !== 44) F("21 · candidatoDeFila no lee los m² de la posición 15");
      if (candidatoDeFila(fila).n !== null || candidatoDeFila([...fila, 44, 12] as unknown as FilaCandidato).n !== 12) F("26 · candidatoDeFila no lee los comparables de la posición 16");
      const srv = codigo("src/lib/asesoria/servidor.ts");
      // ⚠ ACTA (27-nov-2026, cuarta vuelta): los m² se completan para TODOS (la regla del p90 de arriendo por m²), y los comparables también.
      if (!/\.select\("id, superficie_m2"\)\.in\("id", tanda\)\.order\("id"\)\.limit\(200\)/.test(srv) || !/TANDA_M2 = 200;/.test(srv)) F("21 · el universo no completa los m² en tandas bajo el corte de 1.000");
      if (!/\.from\("avisos_evaluados"\)\.select\("aviso_id, arriendo"\)\.in\("aviso_id", tanda\)\.order\("aviso_id"\)\.limit\(200\)/.test(srv)) F("26 · el universo no completa los comparables del arriendo");
    }

    // ── 22 · INVIERTE RECIBE LOS 3 (tercera vuelta, 27-nov-2026) ──
    {
      const A = "11111111-1111-4111-8111-111111111111", B = "22222222-2222-4222-8222-222222222222", Cc = "33333333-3333-4333-8333-333333333333", X = "99999999-9999-4999-8999-999999999999";
      const el = [B, A, Cc];
      if ((idsDeLaAsesoria(A, `${B},${Cc}`, el) ?? []).join() !== [A, B, Cc].join()) F("22 · los 3 de la asesoría no llegan en el orden del botón");
      if (idsDeLaAsesoria(A, `${B},${X}`, el) !== null || idsDeLaAsesoria(X, B, el) !== null) F("22 · se aceptan ids que no son de los elegidos de la persona");
      if (idsDeLaAsesoria(A, null, el) !== null || idsDeLaAsesoria(A, `${B},${Cc},${A}`, el)?.length !== 3) F("22 · sin «mas» no es la asesoría, o un id repetido cuenta dos veces");
      if (idsDeLaAsesoria(A, "no-es-uuid", el) !== null) F("22 · se acepta un «mas» que no es una lista de ids");
      // Lo que ya se sabe: la urgencia sale de la preaprobación y el pie de su tope por pie.
      const k = (pre: "tengo" | "tramite" | "no", tope: number | null, pie: "si" | "parte" | "no" | null, precio: number) => contactoDeAsesoria({ preaprobado: pre, topePieUF: tope, pieTiene: pie }, precio);
      // ⚠ ACTA (27-nov-2026, cuarta vuelta): la urgencia NO se deriva de la preaprobación: queda vacía (sin respuesta), §25.
      if ("urgencia" in k("tengo", 2450, "si", 2000)) F("22 · la urgencia se inventa a partir de la preaprobación");
      if (k("no", 2450, "si", 2000).pie !== "si" || k("no", 2450, "si", 2600).pie !== "parte" || k("no", null, "parte", 2600).pie !== "parte" || k("no", null, "no", 2600).pie !== "no") F("22 · el pie no sale de su tope por pie");
      const Fc = FLUJO_COPY.contacto;
      if (Fc.asesoriaTitulo(3) !== "Invierte en tus 3 deptos con Franco" || Fc.asesoriaTitulo(1) !== "Invierte en tu depto con Franco" || Fc.asesoriaParrafo(3) !== "Franco trabaja con tus 3 deptos y te va mostrando más opciones.") F("22 · los textos del contacto desde la asesoría no son los aprobados");
      if (lineaDeptoAsesoria({ lugar: "Av. Pajaritos", precioUF: 2123, flujoCLP: 314_167 }) !== "Av. Pajaritos · UF 2.123 · Te deja $314.167 al mes" || lineaDeptoAsesoria({ lugar: "Maipú", precioUF: 2000, flujoCLP: -12_000 }) !== "Maipú · UF 2.000 · Pones $12.000 al mes") F("22 · la fila de cada depto no dice lugar, precio y lo que deja");
      const form = codigo("src/components/invierte-v2/ContactoForm.tsx");
      if (!/\{!asesoria && <fieldset className="inv-pregunta">\s*<legend>\{H\.cuando\}<\/legend>/.test(form)) F("22 · desde la asesoría todavía se pregunta «¿Cuándo piensas comprar?»");
      if (!/\{!inicial\?\.pieConocido && !asesoria && <fieldset className="inv-pregunta">/.test(form)) F("22 · desde la asesoría todavía se pregunta el pie");
      if (!/<h1 className="inv-titulo" id="iv2-t">\{asesoria \? C\.asesoriaTitulo\(asesoria\.deptos\.length\) : C\.titulo\}<\/h1>/.test(form) || !/\{asesoria \? C\.asesoriaParrafo\(asesoria\.deptos\.length\) : C\.parrafo\}/.test(form)) F("22 · el título o el párrafo del contacto no dicen los deptos de la asesoría");
      if (!/asesoria\.deptos\.map\(\(d\) => <li key=\{d\.avisoId\}[^>]*>\{lineaDeptoAsesoria\(d\)\}<\/li>\)/.test(form)) F("22 · el contacto no muestra la fila de los deptos");
      const pg = codigo("src/app/invierte/[avisoId]/page.tsx");
      if (!/const asesoria = user && perfil\?\.origen === "asesoria" \? await contactoDesdeAsesoria\(admin, perfil, depto, searchParams\.mas\) : null;/.test(pg) || !/<ContactoForm [^>]*asesoria=\{asesoriaContacto\}/.test(pg)) F("22 · la página del contacto no arma los deptos de la asesoría");
    }

    // ── 23 · LA TARJETA DEL MAPA DICE SU PLAZO (tercera vuelta, 27-nov-2026) ──
    {
      if (TARJETA_COPY.aPlazo(15) !== "a 15 años" || TARJETA_COPY.aPlazo(30) !== "a 30 años") F("23 · la tarjeta no dice el plazo del flujo");
      const tj = codigo("src/app/explorar/tarjeta-pin.tsx");
      // ⚠ ACTA 16-dic-2026 (regla de Comprar, tanda 9): la tarjeta pide el flujo al plazo del perfil también con la tasa elegida
      // (useFlujoPlazo con `tasa`; sin ella el pedido es el de antes, lo prueba REGLA-COMPRAR §22 con la llamada exacta).
      if (!/const flujos = useFlujoPlazo\(pines\.map\(\(p\) => p\.avisoId\), plazo, tasa\);/.test(tj) || !/const flujoVisto = plazo != null && plazo < 30 \? flujos\[p\.avisoId\] : p\.flujo;/.test(tj)) F("23 · la tarjeta no usa el flujo al plazo del perfil");
      if (!/<span className="ex-cifra-plazo" data-explorar="flujo-plazo">\{TARJETA_COPY\.aPlazo\(plazo != null && plazo < 30 \? plazo : plazoMapa\)\}<\/span>/.test(tj)) F("23 · la tarjeta no dice «a N años» (con perfil su plazo; sin perfil, el del mapa, 30 por defecto)");
      const rt = codigo("src/app/api/explorar/flujo-plazo/route.ts");
      if (!/if \(!user\) return NextResponse\.json\(\{ error: "sin-sesion" \}, \{ status: 401 \}\);/.test(rt) || !/\.from\("inv_perfiles"\)\.select\("plazo_anios"\)\.eq\("user_id", user\.id\)/.test(rt) || /b\.plazo|body\.plazo/.test(rt)) F("23 · la ruta del flujo por plazo no exige sesión o no lee el plazo de SU perfil");
      if (!/const plazoPerfil = user \? await plazoDelPerfil\(admin, user\.id\) : null;/.test(codigo("src/app/explorar/page.tsx")) || !/plazo=\{plazoVivo != null && plazoVivo < PLAZO_POR_DEFECTO && filtros\.plazo === PLAZO_POR_DEFECTO \? plazoVivo : null\}\s*plazoMapa=\{filtros\.plazo\}/.test(codigo("src/app/explorar/explorar-cliente.tsx"))) F("23 · el mapa no pasa el plazo del perfil a la tarjeta");
      // El perfil se crea en el navegador DESPUÉS de cargar la página (paseo del 27-nov-2026: con perfil a 15 años la tarjeta decía «a 30
      // años»): la asesoría avisa el plazo apenas lo guarda.
      if (!/p\.alPlazoPerfil\?\.\(d\.plazo\);/.test(codigo("src/app/explorar/asesoria/asesoria.tsx")) || !/alPlazoPerfil=\{setPlazoVivo\}/.test(codigo("src/app/explorar/explorar-cliente.tsx")) || !/const \[plazoVivo, setPlazoVivo\] = useState<number \| null>\(plazoPerfil\);/.test(codigo("src/app/explorar/explorar-cliente.tsx"))) F("23 · el plazo del perfil recién creado no llega a la tarjeta");
    }

    // ── 24 · LA PANTALLA, TERCERA VUELTA (27-nov-2026) ──
    {
      const comp = codigo("src/app/explorar/asesoria/asesoria.tsx");
      const css = leer("src/app/explorar/asesoria/asesoria.css");
      const cssEx = leer("src/app/explorar/explorar.css");
      const cli = codigo("src/app/explorar/explorar-cliente.tsx");
      // 4 · el tope primero; «Así lo calculo» plegado bajo «Ver la cuenta».
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): RETIRADAS — «24 · la tarjeta del tope no va antes de «Así lo calculo»» y «24 · «Así lo calculo»
      // no va plegado con «¿Cómo lo calculé?»». Vigilaban el orden y el plegado de la cuenta dentro de la pantalla de la fórmula, que salió con la
      // lámina: el tope es la tarjeta 03 del hilo y «Cómo lo calculé» abre la hoja 03b encima («Entendido» deja todo como estaba). El texto
      // «¿Cómo lo calculé?» de ASESORIA_COPY se sigue midiendo en §28.
      // 5 · el paso 0 parte con la pregunta y, con la burbuja, el contador del mapa se esconde.
      if (ASESORIA_COPY.gancho.pregunta !== "Para partir: ¿es tu primera inversión?") F("24 · el paso 0 no parte con «Para partir: ¿es tu primera inversión?»");
      const gancho = (comp.split("function Gancho(")[1] ?? "").split("\nfunction ")[0];
      if (/as-tarjeta|gancho\.revise|gancho\.tarjeta/.test(gancho) || "revise" in ASESORIA_COPY.gancho) F("24 · el paso 0 repite el universo de la burbuja");
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): la burbuja pasó a ser la entrada 01; con ella a la vista el contador del mapa se esconde igual
      // (el mapa además lo esconde con la hoja abierta: !hojaAsesoria).
      if (!/useEffect\(\(\) => \{ p\.alBurbuja\?\.\(visible === "entrada"\); \}, \[visible\]\);/.test(comp) || !/\{vista === "mapa" && !filtroAsesoria && !burbujaAsesoria && !hojaAsesoria && \(/.test(cli) || !/alBurbuja=\{setBurbujaAsesoria\}/.test(cli)) F("24 · con la entrada abierta el contador del mapa repite el número");
      // 6 · «Seguir» de la buena noticia no filtra por aporte: quedan todos los que le alcanzan.
      // ⚠ ACTA (01-dic-2026, Franco en celular, lámina lamina-chat-celular-01dic): RETIRADA — «24 · «Seguir» en la buena noticia filtra por aporte». El aporte ya no es la buena noticia ni el slider: es la pregunta de plata al mes, un filtro con cuántos deptos quedan por monto (FRANCO-CELULAR §4.6 y §5).
      // ⚠ ACTA (30-nov-2026, asesoría e2): antes va la rama del aporte con el slider cerrado (§28 h); la del aporte libre sigue igual.
      // ⚠ ACTA (01-dic-2026, parte C): «libre» incluye el último alto del slider ($300.000+), que cuenta como sin tope (§31.6).
      // ⚠ ACTA (01-dic-2026, Franco en celular, lámina lamina-chat-celular-01dic): RETIRADA — «24 · con el aporte libre, el mapa no cuenta los mismos que «te alcanzan»». El aporte ya no es la buena noticia ni el slider: es la pregunta de plata al mes, un filtro con cuántos deptos quedan por monto (FRANCO-CELULAR §4.6 y §5).
      // ⚠ ACTA (01-dic-2026, Franco en celular, lámina lamina-chat-celular-01dic): RETIRADA — «24 · mover el slider no deja de ser «libre»». El aporte ya no es la buena noticia ni el slider: es la pregunta de plata al mes, un filtro con cuántos deptos quedan por monto (FRANCO-CELULAR §4.6 y §5).
      if (pedidoPerfil({ ...ESTADO_INICIAL, aporteLibre: true }).aporteLibre !== true) F("24 · el aporte libre no viaja al crear el perfil");
      const libre = validarPedidoPerfil({ experiencia: "uno", objetivo: "arriendo", numeros: base, aporte: 300_000, aporteLibre: true, donde: { modo: "metro", comunas: [] }, lupa: "no" });
      if (!libre.ok || libre.pedido.aporteLibre !== true || filaPerfil("u", libre.pedido, calcularPerfil(libre.pedido, CFG), { esPrueba: true, existe: false, elegidos: [] }).aporte_mensual_clp !== null) F("24 · el perfil con aporte libre no se guarda sin límite de aporte");
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): el perfil de los 3 se arma en perfil.ts › perfilTresDe, el mismo para la ruta y el alta.
      if (!/aporte: p\.aporteLibre \? Number\.MAX_SAFE_INTEGER : p\.aporte/.test((codigo("src/lib/asesoria/perfil.ts").split("export function perfilTresDe(")[1] ?? "").split("\nexport ")[0])
        // ⚠ ACTA (02-dic-2026, v2.2 bis): el perfil de los 3 suma el tope de rentabilidad de config (leerRindeMaxTres) sobre perfilTresDe.
        || !/const perfilTres: PerfilTres = \{ \.\.\.perfilTresDe\(p, calc\.cap, cfg\.uf\), rindeMaxTres: await leerRindeMaxTres\(admin\) \};/.test(codigo("src/lib/asesoria/guardar-perfil-servidor.ts"))) F("24 · con el aporte libre, los deptos del perfil se filtran por aporte");
      {
        const libreP = validarPedidoPerfil({ experiencia: "uno", objetivo: "arriendo", numeros: base, aporte: 300_000, aporteLibre: true, donde: { modo: "metro", comunas: [] }, lupa: "no" });
        if (!libreP.ok || perfilTresDe(libreP.pedido, calcularPerfil(libreP.pedido, CFG).cap, CFG.uf).aporte !== Number.MAX_SAFE_INTEGER) F("24 · con el aporte libre, perfilTresDe filtra por aporte");
      }
      // 9 · los textos.
      // ⚠ ACTA (01-dic-2026, cuarta vuelta): RETIRADA — «24 · la bajada del cap rate no es la aprobada»: la tarjeta salió del recorrido.
      if ("capRate" in ASESORIA_COPY || "antesDeNumeros" in ASESORIA_COPY) F("24 · vuelve el texto de la tarjeta del cap rate o «Ahora tus números, con rangos»");
      if ("estimacion" in ASESORIA_COPY.perfil.avisos) F("24 · el perfil todavía dice «Estimación, sujeta a evaluación del banco»");
      // ⚠ ACTA (01-dic-2026, Franco en celular, lámina lamina-chat-celular-01dic): RETIRADA — «24 · el slider dice «Nada» dos veces». El aporte ya no es la buena noticia ni el slider: es la pregunta de plata al mes, un filtro con cuántos deptos quedan por monto (FRANCO-CELULAR §4.6 y §5).
      // 10 · el aporte 0 se pide durante la fórmula.
      // ⚠ ACTA (30-nov-2026, asesoría e2): el aporte 0 se pide en la fórmula Y en el aporte (cuenta los que se pagan solos sin filtrar el mapa).
      // ⚠ ACTA (01-dic-2026, Franco en celular, lámina lamina-chat-celular-01dic): RETIRADA — «24 · el aporte 0 no se pide durante la fórmula». El aporte ya no es la buena noticia ni el slider: es la pregunta de plata al mes, un filtro con cuántos deptos quedan por monto (FRANCO-CELULAR §4.6 y §5).
      // 8 · las casillas del contador del mapa en dos líneas como mucho a 375.
      if (!/@media \(max-width: 400px\) \{\s*\.ex-vc \{[^}]*padding: 4px 6px[^}]*\}\s*\.ex-vc-t \{[^}]*white-space: nowrap;[^}]*font-size: 11px;/.test(cssEx)) F("24 · las casillas del contador pueden pasar de dos líneas a 375");
      void css;
    }

    // ── 25 · CUARTA VUELTA (27-nov-2026): la urgencia vacía, la lupa directo a la cuenta y la x de la burbuja ──
    {
      const A = "11111111-1111-4111-8111-111111111111";
      const vac = validarContacto({ avisoId: A, origen: "explorar", urgencia: null, sinUrgencia: true, pie: "si", whatsapp: "+56900000000", permiso: true });
      if (!vac.ok || vac.pedido.urgencia !== null) F("25 · desde la asesoría el contacto no acepta la urgencia vacía");
      // El servidor vuelve a validar el pedido que manda el navegador (paseo del 27-nov-2026: 400 «cuándo» porque el pedido no llevaba la marca).
      if (vac.ok && !validarContacto(vac.pedido as unknown as Record<string, unknown>).ok) F("25 · el servidor rechaza el pedido con la urgencia vacía que validó el navegador");
      if (validarContacto({ avisoId: A, origen: "explorar", urgencia: null, pie: "si", whatsapp: "+56900000000", permiso: true }).ok) F("25 · fuera de la asesoría el contacto acepta la urgencia vacía");
      const form = codigo("src/components/invierte-v2/ContactoForm.tsx");
      if (!/const v = validarContacto\(\{ avisoId: depto\.avisoId, origen, urgencia: asesoria \? null : urgencia, sinUrgencia: !!asesoria, pie, whatsapp, permiso \}\);/.test(form)) F("25 · el contacto desde la asesoría no manda la urgencia vacía");
      if (!/urgencia: pedido\.urgencia,/.test(codigo("src/lib/invierte-v2/servidor.ts"))) F("25 · la persona no guarda la urgencia que llegó (vacía incluida)");
      for (const f of ["src/app/admin/invierte-v2/page.tsx", "src/app/admin/invierte-v2/[userId]/page.tsx"]) if (!/SIN_URGENCIA/.test(codigo(f))) F(`25 · ${f} no dice «Sin respuesta» con la urgencia vacía`);
      const sql = leer("supabase/migrations/20261127_inv_personas_urgencia_vacia.sql");
      if (!/alter table public\.inv_personas alter column urgencia drop not null;/.test(sql)) F("25 · falta la migración que permite la urgencia vacía");
      // 3 · «Ver lo que encontré» abre la hoja de crear cuenta, sin el paso intermedio.
      const comp = codigo("src/app/explorar/asesoria/asesoria.tsx");
      // ⚠ ACTA (30-nov-2026, §29.7): la decisión la toma trasLaLupa (sin cuenta, la hoja; con cuenta, el cierre).
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): RETIRADAS — «25 · «Ver lo que encontré» no abre directo la hoja de crear cuenta» y «25 · al
      // volver con la cuenta, el recorrido no sigue al perfil». «Ver lo que encontré» → hoja de registro → volver al cierre para guardar salió con
      // la lámina: «Ver este depto» abre la hoja de la cuenta 08 y el perfil se guarda EN el alta (FRANCO-CELULAR §9.2 y §9.4); con cuenta, al
      // llegar al cierre (§27 y §29.1, reescritas). La de abajo (sin el paso intermedio) sigue valiendo y sigue en verde.
      if (/C\.cierre\.chat|data-asesoria="crear-cuenta"/.test(comp) || "chat" in ASESORIA_COPY.cierre) F("25 · queda el paso intermedio con su mensaje y el segundo «Crear mi cuenta»");
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): RETIRADA — «25 · la x de la burbuja no tiene fondo y borde visibles o no mide 44 px». La
      // burbuja y su x salieron con la lámina; la entrada 01 se cierra con «Ver el mapa» (as-texto-azul, 44 px de alto).
    }

    // ── 26 · LA CONFIANZA DEL ARRIENDO (cuarta vuelta, 27-nov-2026) ──
    {
      if (MIN_COMPARABLES_ARRIENDO !== 8 || PERCENTIL_ARRIENDO_M2 !== 0.9 || MIN_GRUPO_PERCENTIL !== 10) F("26 · las reglas de confianza no son 8 comparables, p90 y grupos de 10");
      const P = { plazo: 30 as const, aporte: 100_000, topeUF: 5000, comunas: [] as string[], uf: CFG.uf };
      // a · menos de 8 comparables fuera (sin el dato, fuera también: no se sabe en qué se apoya).
      const a = universoDe([cand("n7", { n: 7 }), cand("n8", { n: 8, lat: -33.3 }), cand("nnull", { n: null, lat: -33.2 })], P).map((c) => c.id).join();
      if (a !== "n8") F(`26 · la regla de los comparables no saca los de menos de 8 (${a})`);
      // b · arriendo por m² sobre el p90 de su comuna y tipología, sobre el mismo universo: un grupo de 12 2D en «G» con 10.000 a 12.200
      //     por m² (p90 ≈ 12.000) y uno con 13.000 → fuera; en un grupo de 9 («H») la regla no se aplica.
      const grupo = Array.from({ length: 12 }, (_, k) => cand(`g${k}`, { comuna: "G", m2: 50, arriendo: 50 * (10_000 + k * 200), precioUF: 3000, lat: -33.4 - k * 0.01 }));
      const alto = cand("galto", { comuna: "G", m2: 50, arriendo: 50 * 13_000, lat: -33.9 });
      const chico = Array.from({ length: 8 }, (_, k) => cand(`h${k}`, { comuna: "H", m2: 50, arriendo: 50 * 10_000, lat: -33.4 - k * 0.01 }));
      const hAlto = cand("halto", { comuna: "H", m2: 50, arriendo: 50 * 20_000, lat: -33.9 });
      const ub = universoDe([...grupo, alto, ...chico, hAlto], P).map((c) => c.id);
      if (ub.includes("galto")) F("26 · un arriendo por m² sobre el p90 de su comuna y tipología entra al perfil");
      if (!ub.includes("halto")) F("26 · en un grupo de menos de 10 se aplica la regla del p90 (pocos datos)");
      if (!ub.includes("g0") || ub.filter((x) => x.startsWith("g")).length < 11) F("26 · la regla del p90 saca de más");
      // El mismo depto en otra tipología del grupo no cuenta para el p90: el p90 es por comuna Y dormitorios.
      const otraTip = cand("g3d", { comuna: "G", dormitorios: 3, m2: 70, arriendo: 70 * 13_000, lat: -33.95 });
      if (!universoDe([...grupo, otraTip], P).some((c) => c.id === "g3d")) F("26 · el p90 no se calcula por tipología (un 3D se mide contra los 2D)");
      // La palanca usa el mismo universo: un depto con 5 comparables no la mueve.
      if (palanca([cand("p5", { n: 5, dormitorios: 2, m2: 60, precioUF: 2400, f: { 30: -40_000 } })], { ...P, topeUF: 1220 }, { ...base, pie: "p2" }, CFG) !== null) F("26 · la palanca cuenta un depto de menos de 8 comparables");
      // El mapa y el contador no cambian: la distribución y la respuesta del aporte usan el universo entero.
      const dosCs = [cand("x", { n: 3 }), cand("y", { n: 30, lat: -33.3 })];
      if (respuestaAporte(dosCs, 100_000).i.length !== 2 || distribucion(dosCs)[30].reduce((s2, k) => s2 + k, 0) !== 2) F("26 · las reglas del perfil cambian el mapa o el contador");
    }

    // ── 27 · EL ESTADO NO SOBREVIVE AL CIERRE DE SESIÓN (antes del merge, 27-nov-2026) ──
    {
      const e = { ...ESTADO_INICIAL, paso: "perfil" as const, numeros: { renta: "r3" as const } };
      const A = huellaCuenta("ana@ejemplo.cl"), B = huellaCuenta("beto@ejemplo.cl");
      if (A === B || /@|ana/.test(A)) F("27 · la huella de la cuenta no distingue cuentas o deja ver el correo");
      if (estadoParaCuenta({ ...e, cuenta: A }, null) !== null) F("27 · sin sesión se hereda el estado de la cuenta anterior");
      if (estadoParaCuenta({ ...e, cuenta: A }, B) !== null) F("27 · otra cuenta hereda el estado de la anterior");
      if (estadoParaCuenta({ ...e, cuenta: A }, A)?.paso !== "perfil") F("27 · la misma cuenta pierde su estado");
      if (estadoParaCuenta({ ...e, cuenta: null }, A)?.cuenta !== A) F("27 · el recorrido sin cuenta no queda con la cuenta recién creada");
      if (estadoParaCuenta({ ...e, cuenta: null }, null)?.paso !== "perfil") F("27 · el recorrido sin cuenta se pierde");
      // Los dos botones de salir pasan por purgarBorradoresYPestana: borra el estado de la asesoría.
      const guardado: Record<string, string> = { [CLAVE_ESTADO]: "{}" };
      const g = globalThis as unknown as { sessionStorage?: Storage; localStorage?: Storage };
      const antes = { s: g.sessionStorage, l: g.localStorage };
      const falso = (m: Record<string, string>) => ({ getItem: (k: string) => m[k] ?? null, setItem: (k: string, v: string) => { m[k] = v; }, removeItem: (k: string) => { delete m[k]; }, key: (i: number) => Object.keys(m)[i] ?? null, get length() { return Object.keys(m).length; }, clear: () => { for (const k of Object.keys(m)) delete m[k]; } }) as unknown as Storage;
      g.sessionStorage = falso(guardado); g.localStorage = falso({});
      try { purgarBorradoresYPestana(); } finally { g.sessionStorage = antes.s; g.localStorage = antes.l; }
      if (CLAVE_ESTADO in guardado) F("27 · al cerrar sesión queda el estado de la asesoría (renta, edad, pie, comunas)");
      const comp = codigo("src/app/explorar/asesoria/asesoria.tsx");
      // ⚠ ACTA (30-nov-2026, asesoría e2): entre el descarte y el setE va la lectura de `?asesoria=ajustar|abrir`; el setE sigue usando `x`.
      // ⚠ ACTA (02-dic-2026, celular v2.2, parte C): el descarte borra también el hilo guardado (las dudas y los 3 mejores, CLAVE_HILO).
      if (!/const x = estadoParaCuenta\(leerEstado\(almacen\(\)\), p\.correo \? huellaCuenta\(p\.correo\) : null\);\s*if \(!x\) \{ almacen\(\)\?\.removeItem\(CLAVE_ESTADO\); almacen\(\)\?\.removeItem\(CLAVE_HILO\); \}/.test(comp) || !/setE\(abrir \? \(x \? \{ \.\.\.x, cerrada: false, sinFiltro: false, vista: "chat" \} : \{ \.\.\.ESTADO_INICIAL, vista: "chat" \}\) : x && conDepto \? \{ \.\.\.x, cerrada: true \} : x\);/.test(comp)) F("27 · la asesoría no descarta el estado de otra cuenta al cargar"); // ⚠ ACTA (30-nov-2026): con ?a= parte cerrada (§29.1). ⚠ ACTA (02-dic-2026, Franco en celular v2): abrir abre en la vista del chat.
      if (!/correo=\{correo\}/.test((codigo("src/app/explorar/explorar-cliente.tsx").split("<Asesoria")[1] ?? "").split("/>")[0])) F("27 · el mapa no le pasa la cuenta a la asesoría");
      // b · sin cuenta en el perfil (o el cierre): la hoja de crear cuenta, nunca «Armando tu perfil…» sin fin.
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): RETIRADA — «27 · sin cuenta en el perfil queda «Armando tu perfil…» sin salida». Ya no hay
      // espera del perfil en el chat: sin cuenta, el cierre ofrece «Muéstrame los 3 mejores» y «Ver este depto» abre la hoja de la cuenta 08
      // (FRANCO-CELULAR §9.4), que guarda el perfil en el alta (§9.2).
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): «Ver mi perfil» salió del chat; la regla de fondo sigue — el perfil SOLO se guarda con cuenta.
      if (!/if \(!e \|\| p\.sinCuenta \|\| !enCierre \|\| !listoParaPerfil\(e\)\) return;\s*const pedido = JSON\.stringify\(pedidoPerfil\(e\)\);\s*if \(guardado\.current === pedido\) return;\s*guardado\.current = pedido;\s*void fetch\("\/api\/asesoria\/perfil", \{ method: "POST", headers: \{ "Content-Type": "application\/json" \}, body: pedido \}\)/.test(comp)
        || (comp.match(/fetch\("\/api\/asesoria\/perfil", \{ method: "POST"/g) ?? []).length !== 1) F("27 · el perfil se guarda sin cuenta");
    }

    // ── 28 · ASESORÍA E2: MI PERFIL DE INVERSIÓN Y LAS PIEZAS DEL RECORRIDO (lámina MovilLimpio, 30-nov-2026) ──
    {
      // a · las 5 etapas.
      const etapas = (["gancho", "objetivo", "numeros", "formula", "aporte", "donde", "lupa", "cierre", "perfil"] as const).map((x) => etapaDe(x)).join("");
      if (etapas !== "112234455" || textoEtapa("numeros") !== "2 de 5") F(`28 · las 5 etapas no son las aprobadas (${etapas})`);
      // b · la buena noticia: 90-99 % «9 de cada 10», 100 % «todos», con las cifras de la persona.
      if (textoBuenaNoticia(1460, 1622) !== "De los 1.622 deptos que te alcanzan, 9 de cada 10 se pagan solos con el arriendo.") F("28 · el texto de la buena noticia no es el de la lámina");
      if (fraseSolos(99, 100) !== "9 de cada 10" || fraseSolos(100, 100) !== "todos" || fraseSolos(85, 100) !== "8 de cada 10") F("28 · «X de cada 10» no sigue la regla (90–99: 9; 100: todos)");
      if (textoPocosSolos(700, 1622) !== "Solo 700 de los 1.622 se pagan solos. ¿Cuánto podrías poner al mes para ver más?") F("28 · el texto del slider con pocos que se pagan solos no es el aprobado");
      // c · la segunda renta: solo cuando sube el tope (con la renta limitando sube; con el pie limitando, no).
      const porRenta: Numeros = { ...base, renta: "r1", pie: "p4" }, porPie: Numeros = { ...base, renta: "r4", pie: "p2" };
      if (capacidad(porRenta, CFG).limita === "pie" || capacidad(porPie, CFG).limita !== "pie") F("28 · el fixture de la segunda renta no ejercita las dos ramas");
      const otra = topeOtraRenta(porRenta, CFG);
      if (otra == null || otra <= capacidad(porRenta, CFG).topeUF) F("28 · con la renta limitando, la segunda renta no sube el tope");
      if (topeOtraRenta(porPie, CFG) !== null) F("28 · con el pie limitando se ofrece la segunda renta (no sube el tope)");
      if (MI_PERFIL_COPY.otraRenta.t !== "Comprar con una segunda renta igual a la tuya") F("28 · la fila de la segunda renta no dice «con una segunda renta igual a la tuya»");
      // d · lo que suele pedir el banco (sin la CMF: va aparte).
      const banco = { c: documentosBanco("contrato").join("|"), b: documentosBanco("boletas").join("|"), a: documentosBanco("ambas").join("|") };
      // ⚠ ACTA (30-nov-2026, arreglos antes del merge, 5): las boletas son de 6 meses (§29.5).
      if (banco.c !== "Últimas 3 liquidaciones de sueldo|Certificado de cotizaciones de AFP de 12 meses" || banco.b !== "2 últimas declaraciones de renta|Boletas de los últimos 6 meses" || banco.a !== `${banco.c}|${banco.b}`) F("28 · la lista del banco no es la corregida por Fabrizio");
      if (/CMF/i.test(banco.a) || MI_PERFIL_COPY.banco !== "Lo que suele pedir el banco") F("28 · la lista del banco dice que pide el informe de la CMF, o su encabezado no es el aprobado");
      // ⚠ ACTA (30-nov-2026, arreglos antes del merge, 9): el texto lo fija §29.9; acá, el enlace verificado.
      if (URL_CMF_DEUDAS !== "https://conocetudeuda.cmfchile.cl/") F("28 · «Para afinar tu perfil» no tiene el enlace verificado de la CMF");
      // e · ajustar: se quedan los que siguen calzando y se completa.
      if (elegidosAjustados(["a", "b", "c"], new Set(["a", "c", "x", "y"]), ["x", "a", "y"]).join() !== "a,c,x") F("28 · ajustar no conserva los elegidos que siguen calzando o no completa");
      if (elegidosAjustados(["a"], new Set(), ["x", "y", "z", "w"]).join() !== "x,y,z") F("28 · ajustar sin ninguno que siga calzando no elige los nuevos");
      // f · las respuestas vuelven como chips: guardadas, o desde los valores en un perfil de antes.
      const calc = calcularPerfil({ experiencia: "primera", objetivo: "arriendo", numeros: { ...base, edad: "e1" }, aporte: 0, aporteLibre: true, donde: { modo: "metro", comunas: [] }, lupa: "no", interesNuevos: false, ajuste: false }, CFG);
      const fila = filaPerfil("u", { experiencia: "primera", objetivo: "arriendo", numeros: { ...base, edad: "e1" }, aporte: 0, aporteLibre: true, donde: { modo: "metro", comunas: [] }, lupa: "no", interesNuevos: false, ajuste: false }, calc, { esPrueba: true, existe: false, elegidos: [] });
      if (chipsDePerfil(fila)?.edad !== "e1") F("28 · el perfil no guarda los chips (al ajustar volvería otro rango de edad)");
      const viejo = { ...fila, tope_supuestos: { fuente: "asesoria" } };
      const ch = chipsDePerfil(viejo);
      if (!ch || ch.renta !== base.renta || ch.pie !== base.pie || ch.deudas !== base.deudas || ch.tipoRenta !== base.tipoRenta) F("28 · un perfil de antes no vuelve como chips desde sus valores");
      // g · el recorrido: sin la tarjeta del primer depto; «¿Cómo lo calculé?»; la buena noticia sin «Puedo poner algo al mes»; la lupa.
      const comp = codigo("src/app/explorar/asesoria/asesoria.tsx");
      if (/C\.primerDepto|P\.pieK/.test(comp)) F("28 · sigue la tarjeta «Lo que pide un primer depto»");
      if (ASESORIA_COPY.formula.verCuenta !== "¿Cómo lo calculé?") F("28 · «Ver la cuenta» no pasó a «¿Cómo lo calculé?»");
      // ⚠ ACTA (01-dic-2026, Franco en celular, lámina lamina-chat-celular-01dic): RETIRADA — «28 · la buena noticia sigue con «Puedo poner algo al mes»». El aporte ya no es la buena noticia ni el slider: es la pregunta de plata al mes, un filtro con cuántos deptos quedan por monto (FRANCO-CELULAR §4.6 y §5).
      // ⚠ ACTA (01-dic-2026, Franco en celular, lámina lamina-chat-celular-01dic): RETIRADA — «28 · el slider no dice «Solo X de los Y se pagan solos…»». El aporte ya no es la buena noticia ni el slider: es la pregunta de plata al mes, un filtro con cuántos deptos quedan por monto (FRANCO-CELULAR §4.6 y §5).
      const L = ASESORIA_COPY.lupa;
      // ⚠ ACTA (30-nov-2026, arreglos antes del merge): la pregunta («menos de dos años») y los pasos los fija §29.4.
      if (!L.pregunta.startsWith("¿Hay algo que al banco le podría hacer ruido?")) F("28 · la pregunta de la lupa no es la aprobada");
      if (/cmfchile|URL_CMF/.test(comp)) F("28 · el chat enlaza a la CMF (va en Mi perfil de inversión)");
      // h · el contador no se mueve con la buena noticia: mientras decide, se pide el alto de los que le alcanzan, no el aporte 0.
      // ⚠ ACTA (01-dic-2026, Franco en celular, lámina lamina-chat-celular-01dic): RETIRADA — «28 · con la buena noticia el mapa filtra por aporte 0». El aporte ya no es la buena noticia ni el slider: es la pregunta de plata al mes, un filtro con cuántos deptos quedan por monto (FRANCO-CELULAR §4.6 y §5).
      // ⚠ ACTA (01-dic-2026, Franco en celular, lámina lamina-chat-celular-01dic): RETIRADA — «28 · la buena noticia no cuenta con el aporte 0». El aporte ya no es la buena noticia ni el slider: es la pregunta de plata al mes, un filtro con cuántos deptos quedan por monto (FRANCO-CELULAR §4.6 y §5).
      // i · la hoja: «2 de 5» en vez de las tres etiquetas; el botón de Franco en vez de «Retomar».
      // ⚠ ACTA (01-dic-2026, Franco en celular, lámina lamina-chat-celular-01dic): RETIRADA — «28 · la hoja sigue con las tres etiquetas en vez de «2 de 5»». Las etapas son cinco, con nombre (Objetivo · Tus números · Dónde · Tus deptos · Cuenta): FRANCO-CELULAR §4.1.
      if (/data-asesoria="retomar"/.test(comp) || !/data-asesoria="fab"/.test(comp)) F("28 · sigue «Retomar» en vez del botón de Franco");
      if (!/p\.alHoja\?\.\(/.test(comp)) F("28 · la hoja no le avisa al mapa que está abierta (la barra no se esconde en el teléfono)");
      // j · el mapa en el teléfono: sin el encabezado del sitio, la barra con degradado, el contador plegado de entrada, lista y capas redondos.
      const ecss = leer("src/app/explorar/explorar.css");
      const movil = ecss.split("ASESORÍA E2 · EL MAPA EN EL TELÉFONO")[1] ?? "";
      if (!/\.ex-pagina > header\.hf \{ display: none; \}/.test(movil)) F("28 · en el teléfono el mapa sigue con el encabezado del sitio");
      if (!/\.ex-barra \{[^}]*background: var\(--ex-degradado\)/.test(movil)) F("28 · la barra del mapa en el teléfono no lleva el degradado");
      if (!/\.ex\[data-hoja="1"\] \.ex-barra \{ display: none; \}/.test(movil)) F("28 · con Franco abierto la barra no se esconde en el teléfono");
      if (!/\.ex-ver-lista \{[^}]*width: 48px/.test(movil)) F("28 · «Ver lista» no es un botón redondo en el teléfono");
      // Sin el encabezado, el mapa va explícito en la segunda fila (si no, alto cero) y el mapa quieto empieza bajo la barra (el LCP).
      if (!/\.ex-pagina > \.ex \{ grid-row: 2; \}/.test(movil) || !/\.ex-pagina > \.ex-mapa-quieto \{ top: 52px; \}/.test(movil)) F("28 · en el teléfono el mapa queda con alto cero o el mapa quieto cubre la pantalla entera");
      const cont = codigo("src/app/explorar/contador.tsx");
      if (!/matchMedia\(MEDIA_TELEFONO\)\.matches/.test(cont)) F("28 · el contador no parte plegado en el teléfono");
      const cli = codigo("src/app/explorar/explorar-cliente.tsx");
      if (!/data-hoja=\{hojaAsesoria \? "1" : undefined\}/.test(cli) || !/<MenuCuentaFranco /.test(cli)) F("28 · la barra del mapa no se esconde con la hoja o no lleva la cuenta");
      // k · la página: /explorar/perfil, con su redirección, la lista del banco, la segunda renta y la CMF; el menú la nombra.
      if (!existsSync(join(RAIZ, "src/app/explorar/perfil/page.tsx"))) F("28 · no existe /explorar/perfil");
      else {
        const pag = codigo("src/app/explorar/perfil/page.tsx");
        if (!/redirect\(/.test(pag) || !/miPerfilDe\(/.test(pag)) F("28 · /explorar/perfil no redirige sin perfil o no lee el perfil");
        const srv = codigo("src/lib/asesoria/mi-perfil-servidor.ts");
        if (!/documentosBanco\(/.test(srv) || !/topeOtraRenta\(/.test(srv) || !/accesoAsesoriaDe\(/.test(srv)) F("28 · Mi perfil de inversión no arma la lista del banco, la segunda renta o no mira el interruptor");
        const vista = codigo("src/app/explorar/perfil/vista.tsx");
        if (!/href=\{URL_CMF_DEUDAS\}/.test(vista) || !/href=\{URL_AJUSTAR\}/.test(vista) || !/urlSeguirDeptos\(/.test(vista)) F("28 · la página no enlaza la CMF, «Ajustar mis números» o «Seguir con estos deptos»");
      }
      if (!/MI_PERFIL_COPY\.enMenu/.test(codigo("src/components/chrome/HeaderFranco.tsx")) || MI_PERFIL_COPY.enMenu !== "Mi perfil de inversión") F("28 · el menú de la cuenta no tiene «Mi perfil de inversión»");
      // l · ajustar en el servidor: los elegidos que siguen calzando, y los chips guardados.
      const ruta = codigo("src/app/api/asesoria/perfil/route.ts");
      // ⚠ ACTA (30-nov-2026, arreglos antes del merge, punto 10a): al ajustar, los que siguen calzando entran FIJOS a elegirTres (que
      // completa con variedad), en vez de completarse con los tres nuevos sin mirar comuna ni dormitorios.
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): el ajuste se mudó con el guardado a guardar-perfil-servidor.ts (el mismo para la ruta y el
      // alta); la ruta lo llama y sigue devolviendo las respuestas en el GET.
      const guardarA = codigo("src/lib/asesoria/guardar-perfil-servidor.ts");
      if (!/if \(p\.ajuste && Array\.isArray\(previo\?\.elegidos\) && previo\.elegidos\.length && calc\.cap\.topeUF > 0\) \{\s*const calzanAhora = universoDe\(universo, perfilTres\);\s*const porId = new Map\(calzanAhora\.map\(\(c\) => \[c\.id, c\]\)\);\s*const fijos = elegidosAjustados\(previo\.elegidos as string\[\], new Set\(porId\.keys\(\)\), \[\]\)\.map\(\(id\) => porId\.get\(id\)!\);\s*tres = elegirTres\(universo, perfilTres, fijos\);/.test(guardarA)
        || !/const g = await guardarPerfilAsesoria\(admin, user\.id, p, \{ esPrueba: acceso\.prueba \}\);/.test(ruta) || !/export async function GET/.test(ruta)) F("28 · la ruta del perfil no ajusta los elegidos o no devuelve las respuestas para ajustar");
    }

    // ── 29 · ARREGLOS ANTES DEL MERGE (30-nov-2026, paseo del preview a 375 por Claude) ──
    {
      const comp = codigo("src/app/explorar/asesoria/asesoria.tsx");
      // 1 · UN SOLO PERFIL: la hoja ya no lo dibuja; al guardarlo (al crear la cuenta o al terminar con sesión) va a /explorar/perfil.
      if (/<Perfil /.test(comp) || /function Perfil\(/.test(comp)) F("29.1 · la hoja sigue dibujando el perfil (hay dos perfiles)");
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): RETIRADAS — «29.1 · al guardar el perfil no va siempre a /explorar/perfil» y «29.1 · reabierta
      // en el perfil, la hoja no lleva a Mi perfil de inversión». Con la lámina el perfil se guarda SIN salir del mapa (decisión de Fabrizio): el
      // cierre sigue en el mapa con «Muéstrame los 3 mejores»; Mi perfil de inversión queda en el menú de la cuenta (§28).
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): la regla de fondo sigue — se guarda una vez en el cierre y no otra vez al reabrir, salvo que
      // cambie lo que se guarda (guardado.current compara el pedido).
      if (!/const guardado = useRef<string \| null>\(null\);/.test(comp) || !/const pedido = JSON\.stringify\(pedidoPerfil\(e\)\);\s*if \(guardado\.current === pedido\) return;\s*guardado\.current = pedido;/.test(comp)
        || !/if \(!r\.ok\) \{ guardado\.current = null; return; \}/.test(comp) || /pedirPerfil|URL_MI_PERFIL|location\.assign/.test(comp)) F("29.1 · la hoja vuelve a guardar el perfil al reabrirse (o sale del mapa al guardarlo)");
      // Lo que solo estaba en la hoja y sirve pasa a la página: la prueba de tasa, las etiquetas, «Ver en el mapa», los pasos de la lupa.
      if (existsSync(join(RAIZ, "src/app/explorar/perfil/vista.tsx"))) {
        const vista = codigo("src/app/explorar/perfil/vista.tsx");
        if (!/d\.tasa\.aguanta \? P\.aguanta : P\.conPunto\(d\.tasa\.poneCLP\)/.test(vista)) F("29.1 · la página no tiene la prueba de tasa de cada depto");
        if (!/d\.masBarato &&/.test(vista) || !/P\.metro\(d\.metro\.nombre, d\.metro\.m\)/.test(vista)) F("29.1 · la página no tiene las etiquetas verdaderas («El más barato», el metro)");
        if (!/href=\{urlVerEnMapa\(d\.id\)\}/.test(vista) || !/>\{P\.ver\}</.test(vista)) F("29.1 · la página no tiene «Ver en el mapa»");
        // ⚠ ACTA (30-nov-2026, últimos ajustes): en la página, solo el paso de la deuda (§30.1); boletas y la CMF van en sus bloques.
        if (!/m\.lupa === true &&/.test(vista) || !/\{PASO_LUPA_PAGINA\}/.test(vista)) F("29.1 · la página no tiene los pasos de la lupa (si respondió que sí)");
        if (!/avisosDelPerfil\(/.test(codigo("src/lib/asesoria/mi-perfil-servidor.ts")) || !/m\.avisos\.map/.test(vista)) F("29.1 · la página no dice lo de boletas ni lo de la segunda vivienda");
      }
      if (urlVerEnMapa("abc") !== "/explorar?a=abc") F("29.1 · «Ver en el mapa» no abre el depto en el mapa");
      // Con un depto en la dirección (?a=), la hoja parte cerrada: si no, tapa la tarjeta (paseo del 30-nov-2026).
      if (!/const conDepto = q\.searchParams\.has\("a"\);/.test(comp) || !/x && conDepto \? \{ \.\.\.x, cerrada: true \} : x/.test(comp)) F("29.1 · «Ver en el mapa» llega con la hoja abierta tapando la tarjeta");
      // 7 · con sesión y sin perfil: el botón de Franco parte la asesoría y al final guarda el perfil (sin pedir cuenta).
      if (trasLaLupa(false) !== "cierre" || trasLaLupa(true) !== "registro") F("29.7 · al terminar la lupa con sesión pide crear cuenta, o sin sesión no la pide");
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): la lupa salió del chat (FRANCO-CELULAR §5.1: no se pregunta), así que la mitad de trasLaLupa
      // se retira (la función sigue en la biblioteca y la de arriba la mide); el botón de Franco sigue partiendo la asesoría.
      // ⚠ ACTA (09-dic-2026, lámina 14: Franco es el círculo): el botón y su frase llaman a abrirCirculo, que parte la asesoría sin estado.
      if (!/onClick=\{abrirCirculo\}/.test(comp) || !/const abrirCirculo = \(\) => \{ setBurbuja\(null\); if \(!e\) partir\(\);/.test(comp) || !/const partir = \(\) => \{ cambiar\(\(\) => \(\{ \.\.\.ESTADO_INICIAL, vista: "chat" \}\)\); capture\(EVENTOS_ASESORIA\.abierta, propsBase\(prueba\)\); \};/.test(comp)) F("29.7 · el botón de Franco no parte la asesoría");
      // 2 · la palanca del pie dice de cuánto a cuánto y dónde.
      if (MI_PERFIL_COPY.masPie.c(27, 39, lugarPalanca("comunas", 2)) !== "pasas de 27 a 39 deptos en tus comunas") F("29.2 · la palanca del pie no dice «pasas de 27 a 39 deptos en tus comunas»");
      if (lugarPalanca("comunas", 0) !== "en Santiago" || lugarPalanca(null, 0) !== "en Santiago" || lugarPalanca("metro", 0) !== "cerca del metro") F("29.2 · la palanca no dice «en Santiago» sin comunas (o «cerca del metro»)");
      if (ASESORIA_COPY.perfil.palancaPie(600, 0, 12, "en Santiago") !== "Con un pie de UF 600, pasas de 0 a 12 deptos en Santiago.") F("29.2 · la palanca de la fórmula no dice de cuánto a cuánto");
      const pal = palanca([cand("a", { precioUF: 2000 }), cand("b", { precioUF: 2350 })], { plazo: 30, aporte: Number.MAX_SAFE_INTEGER, topeUF: 2100, comunas: [], uf: CFG.uf }, { ...base, renta: "r4", pie: "p2" }, CFG);
      if (!pal || pal.desde !== 1) F(`29.2 · la palanca no dice desde cuántos parte (${JSON.stringify(pal)})`);
      // 3 · ajustar: el aporte va dentro de la tarjeta de los números y «Listo» guarda y vuelve a la página (sin la fórmula ni el slider).
      // ⚠ ACTA (01-dic-2026, Franco en celular, lámina lamina-chat-celular-01dic): RETIRADA — «29.3 · al ajustar, el aporte no va en la tarjeta de los números». Al ajustar, después de las ocho preguntas va la pregunta de plata al mes (Tus deptos) y recién ahí se guarda.
      // ⚠ ACTA (01-dic-2026, Franco en celular, lámina lamina-chat-celular-01dic): RETIRADA — «29.3 · «Listo» al ajustar no va directo a guardar (pasa por la fórmula o el slider)». Al ajustar, las preguntas llevan a la plata al mes y de ahí al cierre («s.ajuste ? "aporte"» y «s.ajuste ? "cierre"»), sin el tope ni Dónde.
      if (/e\.ajuste\) \{ setSliderAbierto\(true\)/.test(comp)) F("29.3 · al ajustar sigue el slider como paso aparte");
      // 4 · la lupa: «menos de dos años»; los pasos, con el de boletas solo con boletas o las dos.
      if (ASESORIA_COPY.lupa.pregunta !== "¿Hay algo que al banco le podría hacer ruido? Por ejemplo, una deuda atrasada, o menos de dos años trabajando con boletas. Queda en tu perfil, para orientarte mejor.") F("29.4 · la pregunta de la lupa no dice «menos de dos años»");
      const P1 = "Si tienes una deuda atrasada, ponte al día o repacta: el banco mira cómo vas pagando.";
      const P2 = "Con boletas, los bancos suelen pedir 2 años de actividad. Si llevas menos, sigue boleteando y declarando antes de pedir el crédito.";
      const P3 = "Saca tu informe de deudas de la CMF para saber qué va a ver el banco. Es gratis con ClaveÚnica.";
      if (pasosLupa("contrato").join("|") !== `${P1}|${P3}` || pasosLupa("boletas").join("|") !== `${P1}|${P2}|${P3}` || pasosLupa("ambas").join("|") !== `${P1}|${P2}|${P3}`) F("29.4 · los pasos de la lupa no son los aprobados (o el de boletas sale con contrato)");
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): RETIRADA — «29.4 · la hoja no usa los pasos según el tipo de renta». La lupa salió del chat
      // con la lámina (FRANCO-CELULAR §5.1); pasosLupa sigue en la biblioteca y lo de arriba la sigue midiendo.
      // 5 · boletas, un solo dato: 2 años (desde 1 año si es titulado); el banco, boletas de 6 meses. Sin «12 meses» ni «un año» de boletas.
      if (ASESORIA_COPY.perfil.avisos.boletas !== "Con boletas, los bancos suelen pedir 2 años de actividad y tus 2 últimas declaraciones de renta. Si eres profesional titulado, algunos aceptan desde 1 año.") F("29.5 · el texto de boletas del perfil no es el aprobado");
      if (documentosBanco("boletas").join("|") !== "2 últimas declaraciones de renta|Boletas de los últimos 6 meses") F("29.5 · el banco pide boletas de 12 meses (son 6)");
      const textos = JSON.stringify([ASESORIA_COPY, MI_PERFIL_COPY, documentosBanco("ambas"), pasosLupa("ambas")]);
      if (/boletas[^"]*(12 meses|un año|1 año\b(?!\.))|(12 meses|un año)[^"]*boletas/i.test(textos.replace("algunos aceptan desde 1 año.", ""))) F("29.5 · queda un «12 meses» o «un año» de boletas en un texto");
      // 6 · la hoja mide lo que mide su contenido, con un alto mínimo (en el teléfono y en el PC).
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): RETIRADAS — «29.6 · en el teléfono la hoja no mide su contenido (o sin alto mínimo / máximo)»
      // y «29.6 · en el PC la hoja sigue de alto entero». La lámina pide lo contrario (decisión de Fabrizio): una hoja de alto FIJO (top 76 px,
      // bottom 0) y en el computador un panel fijo de 400 px. Lo fija FRANCO-CELULAR §10 (y su sonda de alto).
      // 8 · una sola cifra: la bienvenida dice el número del contador del mapa.
      const cli = codigo("src/app/explorar/explorar-cliente.tsx");
      if (!/<Bienvenida n=\{esVistaGlobal\(filtros\) && conteo \? conteo\.comprar : /.test(cli)) F("29.8 · la bienvenida no dice el número del contador del mapa");
      // 9 · «Para afinar tu perfil».
      if (MI_PERFIL_COPY.afinarTexto !== "El banco va a revisar tus deudas. Saca antes tu informe de la CMF para saber qué va a ver.") F("29.9 · «Para afinar tu perfil» no tiene el texto aprobado");
      // ⚠ ACTA (02-dic-2026, v2.2 bis): con el tope del perfil (12 %) explícito, como en §4; el de 7 % va en FRANCO-CELULAR §23.
      // 10a · variedad: con alternativas, los 3 no repiten a la vez comuna y dormitorios; sin alternativas, los que hay.
      const uV = [
        cand("v1", { comuna: "Maipú", dormitorios: 1, arriendo: 700_000, score: 90 }),
        cand("v2", { comuna: "Maipú", dormitorios: 1, f: { 30: 90_000 }, score: 89, lat: -33.5 }),
        cand("v3", { comuna: "Maipú", dormitorios: 1, score: 95, lat: -33.52 }),
        cand("v4", { comuna: "Maipú", dormitorios: 2, score: 60, lat: -33.54, arriendo: 500_000 }),
        cand("v5", { comuna: "Santiago", dormitorios: 1, score: 50, lat: -33.44, arriendo: 500_000 }),
      ];
      const tV = elegirTres(uV, { plazo: 30, aporte: Number.MAX_SAFE_INTEGER, topeUF: 5000, comunas: [], uf: CFG.uf, rindeMaxTres: CAP_RATE_MAX_PERFIL });
      const claves = tV.map((x) => `${x.c.comuna}|${x.c.dormitorios}`);
      if (tV.length !== 3 || new Set(claves).size !== 3) F(`29.10a · con alternativas, dos de los 3 repiten comuna y dormitorios (${claves.join(", ")})`);
      const tSolo = elegirTres(uV.slice(0, 3), { plazo: 30, aporte: Number.MAX_SAFE_INTEGER, topeUF: 5000, comunas: [], uf: CFG.uf, rindeMaxTres: CAP_RATE_MAX_PERFIL });
      if (tSolo.length !== 3) F("29.10a · sin alternativas no muestra los que hay");
      // Con fijos (ajustar): se quedan y se completa con variedad.
      const tF = elegirTres(uV, { plazo: 30, aporte: Number.MAX_SAFE_INTEGER, topeUF: 5000, comunas: [], uf: CFG.uf, rindeMaxTres: CAP_RATE_MAX_PERFIL }, [uV[2]]);
      if (tF[0]?.c.id !== "v3" || new Set(tF.map((x) => `${x.c.comuna}|${x.c.dormitorios}`)).size !== tF.length || tF.length !== 3) F("29.10a · al ajustar, el que sigue calzando no queda o se completa sin variedad");
    }
    // ── 30 · ÚLTIMOS AJUSTES (30-nov-2026, revisión de Claude de la página en el preview) ──
    {
      const vista = existsSync(join(RAIZ, "src/app/explorar/perfil/vista.tsx")) ? codigo("src/app/explorar/perfil/vista.tsx") : "";
      // 1 · cada cosa una sola vez: «Antes de pedir el crédito» solo con el paso de la deuda (una línea, sin número); boletas en el banco;
      // la CMF en «Para afinar».
      if (PASO_LUPA_PAGINA !== "Si tienes una deuda atrasada, ponte al día o repacta: el banco mira cómo vas pagando.") F("30.1 · el paso de la página no es el de la deuda atrasada");
      if (/pasosLupa\(/.test(vista)) F("30.1 · la página repite los pasos del chat (boletas y CMF van en sus bloques)");
      if (!/\{m\.lupa === true && \([^]*?<p className="mp-vacio" data-mi-perfil="lupa-paso">\{PASO_LUPA_PAGINA\}<\/p>/.test(vista)) F("30.1 · «Antes de pedir el crédito» no es una línea sin número con el paso de la deuda");
      if ((vista.match(/URL_CMF_DEUDAS/g) ?? []).length !== 2 || (vista.match(/P\.avisos\[a\]/g) ?? []).length !== 1) F("30.1 · la CMF o el texto de boletas aparecen en más de un bloque");
      // 2 · el cap rate en su línea, sin el punto medio colgando.
      if (/" · "/.test((vista.split('className="mp-depto-d"')[1] ?? "").split("mp-depto-tasa")[0]) || !/<span className="mp-depto-cap">\{P\.cap\(d\.cap\)\}<\/span>/.test(vista)) F("30.2 · el cap rate no va en su propia línea (o queda el punto medio)");
      // 3 · los chips de «Tus números» bajan de línea en vez de cortarse.
      const acss = leer("src/app/explorar/asesoria/asesoria.css");
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): con la lámina las opciones van en UNA fila que se desliza (as-fila-in con overflow-x) en vez de
      // bajar de línea; la regla de fondo sigue — ningún chip se corta con «…»: cada uno en una línea entera y sin ellipsis.
      const reglaOp = acss.match(/\n\.as-op \{([^}]*)\}/)?.[1] ?? "";
      if (!/white-space: nowrap;/.test(reglaOp) || !/flex: none;/.test(reglaOp) || /text-overflow|overflow: hidden/.test(reglaOp) || !/\.as-fila-in \{[^}]*overflow-x: auto;/.test(acss)
        || /\.as-op[^{]*\{[^}]*text-overflow: ellipsis/.test(acss)) F("30.3 · los chips de «Tus números» se cortan con «…»");
      // 5 · «Listo» de «Tus números» va en el pie fijo de la hoja (a 1210 × 615 quedaba dentro del scroll).
      // ⚠ ACTA (01-dic-2026, parte C): también deshabilitado si eligió «Lo pagaría en cuotas» sin decir la cuota. Segunda vuelta: deshabilitado mientras los números no sean válidos (incluye el monto de «< UF 300», §32.1).
      // ⚠ ACTA (01-dic-2026, Franco en celular, lámina lamina-chat-celular-01dic): RETIRADA — «30.5 · «Listo» de «Tus números» no va en el pie fijo de la hoja». El botón principal va dentro de la bandeja, siempre a la vista (FRANCO-CELULAR §5).
      // 4 · «Lo que ve Franco»: el tipo de edificio como hecho, los pisos solo si los dice la publicación, sin «block» ni «social»; la
      // versión sube (las lecturas viejas se rehacen); el saneador sigue borrando un número que no viene en la publicación.
      const I = INSTRUCCION_LECTURA_FRANCO;
      if (!I.includes("Edificio: lo que afecta costos o riesgos del edificio. Si las fotos lo muestran, di qué tipo de edificio es como un hecho —si tiene ascensor, si es de escalera, cuántos pisos tiene solo si lo dice la publicación— y qué revisar por eso antes de ofertar; por ejemplo: «Edificio sin ascensor. Antes de ofertar, revisa el estado de los espacios comunes y si hay gastos comunes.»")) F("30.4 · la línea «Edificio» del prompt no es la aprobada");
      if (!I.includes("Al describir el edificio, solo hechos que se ven o que dice la publicación. Nunca escribas «block», «social», «vivienda social» ni palabras que califiquen el edificio o el barrio.")) F("30.4 · el prompt no prohíbe «block», «social» y calificar el edificio");
      if (VERSION_LECTURA < 15) F("30.4 · la versión de la lectura no subió con el prompt");
      if (reglaDescarte("Edificio de 4 pisos sin ascensor.", ["58"]) !== "inventado") F("30.4 · el saneador deja pasar los pisos que no dice la publicación");
    }

    // ── 31 · LA REGLA DEL TOPE Y TUS NÚMEROS (decisiones de Fabrizio, 01-dic-2026: entrega 1 de la parte C) ──
    {
      const C31 = { tasaPct: 4.1, uf: 41_440 };
      const a10 = (x: number) => Math.max(0, Math.floor(x / 10) * 10);
      const credito = (renta: number, pct: number, carga: number, deudas: number, plazo = 30) =>
        creditoDeCuota(Math.max(0, Math.min(renta * pct / 100 * 0.25, renta * pct / 100 * carga / 100 - deudas)), C31.tasaPct, plazo) / C31.uf;
      const topeEsperado = (pie: number, cred: number) => Math.min(a10((pie + cred) / 1.0388), a10(pie / 0.2388));
      // 1 · «Las dos»: 85 % y carga 40 %. Solo boletas no cambia (70 % y 35 %).
      if (RENTA_COMPUTABLE_PCT.ambas !== 85 || CARGA_MAX_PCT.ambas !== 40 || RENTA_COMPUTABLE_PCT.boletas !== 70 || CARGA_MAX_PCT.boletas !== 35 || CARGA_MAX_PCT.contrato !== 40) F("31.1 · «Las dos» no es 85 % y carga 40 % (o boletas dejó de ser 70 % y 35 %)");
      // 2 · Cinco tramos por pregunta, con su valor; los abiertos; el chip de cuotas y sus montos.
      if (CHIPS_RENTA.map((c) => c.texto).join("|") !== "< 1,5|1,5–2,5|2,5–3,5|3,5–6|+6" || CHIPS_RENTA.map((c) => c.valor).join("|") !== "1000000|1500000|2500000|3500000|6000000") F("31.2 · los tramos de renta no son los aprobados");
      if (CHIPS_PIE.map((c) => c.texto).join("|") !== "< 300|300–600|600–900|900–2.000|+2.000" || CHIPS_PIE.map((c) => c.valor).join("|") !== "0|300|600|900|2000") F("31.2 · los tramos de pie no son los aprobados (o «< 300» no vale 0)");
      if (CHIP_PIE_CUOTAS.texto !== "Lo pagaría en cuotas" || CHIPS_CUOTA.map((c) => c.valor).join("|") !== "100000|200000|300000|500000" || CHIPS_CUOTA.at(-1)?.texto !== "+$500 mil") F("31.2 · el chip «Lo pagaría en cuotas» o sus montos no son los aprobados");
      if (ABIERTOS.renta.join() !== "r5" || ABIERTOS.pie.join() !== "p1,p5" || ABIERTOS.deudas.join() !== "d3" || ABIERTOS.cuota.join() !== "c4") F("31.2 · los chips abiertos no son el más alto de renta, pie y deudas, «< UF 300» y «+$500 mil» de la cuota");
      if (ASESORIA_COPY.numeros.renta !== "Renta líquida al mes, en millones" || ASESORIA_COPY.numeros.pie !== "Pie ahorrado, en UF" || ASESORIA_COPY.numeros.cuota !== "¿Cuánto podrías poner al mes para el pie?") F("31.2 · los títulos no llevan la unidad o falta la pregunta de la cuota");
      // 3 · El monto exacto en un chip abierto manda; fuera de rango o en un chip cerrado, no.
      const alto = capacidad({ ...base, renta: "r5", pie: "p5", montos: { renta: 15_000_000, pie: 5000 } }, C31);
      if (alto.topeUF !== topeEsperado(5000, credito(15_000_000, 100, 40, 0)) || alto.topeUF < 20_000) F(`31.3 · 15 millones y UF 5.000 no dan su tope (${alto.topeUF})`);
      if (capacidad({ ...base, renta: "r5", montos: { renta: 2_000_000 } }, C31).rentaCLP !== 6_000_000) F("31.3 · un monto bajo el piso del chip abierto se usa igual");
      if (capacidad({ ...base, renta: "r3", montos: { renta: 9_000_000 } }, C31).rentaCLP !== 2_500_000) F("31.3 · un monto en un chip cerrado se usa");
      const sinPie = capacidad({ ...base, pie: "p1" }, C31);
      if (sinPie.pieUF !== 0 || sinPie.topeUF !== 0 || sinPie.limita !== "pie") F(`31.3 · «< UF 300» sin monto no se calcula por pie como los demás (pie ${sinPie.pieUF}, tope ${sinPie.topeUF})`);
      const p250 = capacidad({ ...base, pie: "p1", montos: { pie: 250 } }, C31);
      if (p250.pieUF !== 250 || p250.topeUF !== a10(250 / 0.2388)) F(`31.3 · «< UF 300» con UF 250 escrito no da 250 ÷ 23,88 % (${p250.topeUF})`);
      if (capacidad({ ...base, pie: "p1", montos: { pie: 400 } }, C31).pieUF !== 0) F("31.3 · «< UF 300» acepta un monto de 300 o más");
      // 4 · El caso de Fabrizio y las deudas a la vista.
      const fab: Numeros = { renta: "r4", tipoRenta: "ambas", edad: "e2", pie: "p4", deudas: "d3", preaprobado: "no" };
      const cf = capacidad(fab, C31);
      // ⚠ ACTA (01-dic-2026, segunda vuelta): el chip más alto de deudas vale $600.000 (antes $750.000), §32.2.
      if (cf.topeUF !== topeEsperado(900, credito(3_500_000, 85, 40, 600_000)) || cf.limita !== "deudas") F(`31.4 · el caso de Fabrizio no da su tope con 85 % y carga 40 % (${cf.topeUF}, ${cf.limita})`);
      if (cf.topeSinDeudasUF !== capacidad({ ...fab, deudas: "d0" }, C31).topeUF || cf.topeSinDeudasUF === cf.topeUF) F(`31.4 · «Sin esas deudas» no es el tope sin las deudas (${cf.topeSinDeudasUF})`);
      if (capacidad(base, C31).topeSinDeudasUF !== null || capacidad({ ...base, deudas: "d1" }, C31).topeSinDeudasUF !== null) F("31.4 · «Sin esas deudas» aparece cuando las deudas no son lo que limita");
      if (capacidad({ ...fab, montos: { deudas: 550_000 } }, C31).deudasCLP !== 550_000) F("31.4 · las deudas escritas en «+$500 mil» no se usan");
      if (ASESORIA_COPY.formula.barraRenta.deudas !== "Por tu renta y tus deudas" || ASESORIA_COPY.formula.sinDeudas(3760) !== "Sin esas deudas: UF 3.760") F("31.4 · los textos de las deudas no son los aprobados");
      // 5 · «Lo pagaría en cuotas»: sin pie, sin tope de nuevos, con su cuota guardada.
      const cuotas = capacidad({ ...base, pie: "pc", cuota: "c2" }, C31);
      if (cuotas.pieUF !== 0 || cuotas.topeUF !== 0 || cuotas.cuotaPieCLP !== 200_000) F(`31.5 · «Lo pagaría en cuotas» calcula un tope o pierde la cuota (${cuotas.topeUF}, ${cuotas.cuotaPieCLP})`);
      if (capacidad({ ...base, pie: "pc", cuota: "c4", montos: { cuota: 650_000 } }, C31).cuotaPieCLP !== 650_000) F("31.5 · la cuota escrita en «+$500 mil» no se usa");
      if (numerosValidos({ ...base, pie: "pc" }) || !numerosValidos({ ...base, pie: "pc", cuota: "c1" }) || !numerosValidos({ ...base, cuota: "c3" })) F("31.5 · «Lo pagaría en cuotas» sin cuota se acepta (o la cuota sumada a un tramo no)");
      const fc = filaPerfil("u", { experiencia: "primera", objetivo: "ambas", numeros: { ...base, pie: "pc", cuota: "c2" }, aporte: 0, aporteLibre: false, donde: { modo: "metro", comunas: [] }, lupa: "no", interesNuevos: false, ajuste: false }, calcularPerfil({ experiencia: "primera", objetivo: "ambas", numeros: { ...base, pie: "pc", cuota: "c2" }, aporte: 0, aporteLibre: false, donde: { modo: "metro", comunas: [] }, lupa: "no", interesNuevos: false, ajuste: false }, C31), { esPrueba: true, existe: false, elegidos: [] });
      const sup = fc.tope_supuestos as { cuotaPieCLP?: number; chips?: Numeros };
      if (sup.cuotaPieCLP !== 200_000 || sup.chips?.cuota !== "c2" || fc.pie_uf !== 0 || fc.pie_tiene !== "no") F("31.5 · el perfil no guarda la cuota (o el pie cero como «no»)");
      if (ASESORIA_COPY.cuotasNuevos.conCuota(200_000) !== "En un nuevo, la entrada depende de las condiciones de cada proyecto. Guardé tu cuota de $200.000 al mes; hoy no tengo proyectos nuevos en el mapa." || /te aviso|avisar/.test(ASESORIA_COPY.cuotasNuevos.conCuota(200_000) + ASESORIA_COPY.cuotasNuevos.sinCuota) || !/^En un nuevo, la entrada depende de las condiciones de cada proyecto/.test(ASESORIA_COPY.cuotasNuevos.sinCuota) || ASESORIA_COPY.cuotasNuevos.volver !== "Volver a Tus números") F("31.5 · el mensaje de los nuevos no es el aprobado");
      // 6 · El aporte: el último tramo ($300.000+) cuenta como sin tope, en el pedido y en el mapa.
      const v = validarPedidoPerfil({ experiencia: "primera", objetivo: "ambas", numeros: base, aporte: 300_000, aporteLibre: false, donde: { modo: "metro", comunas: [] }, lupa: "no" });
      if (!v.ok || !v.pedido.aporteLibre) F("31.6 · $300.000+ no cuenta como sin tope en el pedido");
      const vm = validarPedidoPerfil({ experiencia: "primera", objetivo: "ambas", numeros: { ...base, renta: "r5", montos: { renta: 15_000_000, pie: 99, otro: 1 } }, aporte: 0, donde: { modo: "metro", comunas: [] }, lupa: "no" });
      if (!vm.ok || vm.pedido.numeros.montos?.renta !== 15_000_000 || "otro" in (vm.pedido.numeros.montos ?? {}) || "pie" in (vm.pedido.numeros.montos ?? {})) F("31.6 · los montos del pedido no se conservan limpios (o guarda el monto de un chip que no es el abierto)");
      // Con montos o cuota el estado sigue listo para guardar el perfil (el paseo del 01-dic-2026 lo encontró: contaba «6 claves» y se
      // quedaba en «Armando tu perfil…» sin fin).
      const listo = { ...ESTADO_INICIAL, experiencia: "primera" as const, objetivo: "ambas" as const, aporte: 0 as const, donde: { modo: "metro" as const, comunas: [] }, lupa: "no" as const };
      if (!listoParaPerfil({ ...listo, numeros: { ...base, renta: "r5", montos: { renta: 15_000_000 } } }) || !listoParaPerfil({ ...listo, numeros: { ...base, pie: "pc", cuota: "c2" } }) || listoParaPerfil({ ...listo, numeros: { ...base, pie: "pc" } })) F("31.6 · con montos o cuota el perfil no se guarda (o se guarda sin la cuota)");
      const app = codigo("src/app/explorar/asesoria/asesoria.tsx");
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): la misma regla en la forma nueva — con $300.000+ (o el aporte libre) no hay aporte elegido, y
      // sin aporte elegido los que calzan no se filtran por aporte.
      if (!/const libre = e\?\.aporteLibre === true \|\| e\?\.aporte === ALTO_MAXIMO;/.test(app) || !/const aporteElegido: Aporte \| null = e && e\.aporte != null && !libre && k !== "plata" \? e\.aporte : null;/.test(app)
        || !/if \(aporteElegido == null\) return enSuLugar;/.test(app)) F("31.6 · en el mapa $300.000+ sigue filtrando por $300.000");
      // 7 · La pantalla: el campo del monto en los abiertos, la pregunta de la cuota, «Sin esas deudas», el mensaje de los nuevos.
      // ⚠ ACTA (01-dic-2026, Franco en celular): Tus números es de a una en la bandeja (bandeja.tsx › PreguntaUna). El monto se escribe en renta, pie y
      // deudas (no solo en los chips abiertos) y la cuota es la pregunta de plata al mes, la misma del aporte.
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): RETIRADAS — «31.7 · renta, pie o deudas no tienen el campo del monto» y «31.7 · la pregunta de
      // la cuota no aparece con «En cuotas»». Leían la bandeja (bandeja.tsx › PreguntaUna), que salió con la lámina. En el chat de a una, renta y pie
      // son preguntas de forma «monto» con el teclado numérico y sin pie se pregunta la plata al mes: lo fija FRANCO-CELULAR §5.2, §5.3, §5.4 y §5.7.
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): RETIRADA — «31.7 · la tarjeta no dice «Sin esas deudas»». El detalle del tope (TopeDetalle) salió
      // con la lámina; «Cómo lo calculé» (03b) dice banco, pie y total, y su nota dice cuando limitan las deudas (Q.nota(…, cap.limita === "deudas")).
      // capacidad.ts sigue calculando topeSinDeudasUF (§31.4, arriba), pero hoy no lo muestra ninguna pantalla del chat.
      if (/tope-sin-pie|sinPieTope/.test(app)) F("31.7 · sigue el camino «sin pie» (tope solo por la renta)");
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): RETIRADA — «31.7 · sin pie (o sin usados que le alcancen por el pie) no muestra el mensaje de
      // los nuevos con «Volver a Tus números»». La pantalla de la fórmula y su botón salieron con la lámina. Sigue la regla de fondo (abajo): sin pie
      // la tarjeta del resultado dice el mensaje sin pie y no muestra deptos.
      const tarjetaRes = (app.split("function TarjetaResultado(")[1] ?? "").split("\nfunction ")[0];
      if (!/if \(cap\.pieUF === 0\) return <p className="as-bf" data-asesoria="resultado-sin-pie">\{K\.resultado\.sinPie\}<\/p>;\s*const d = n != null \? K\.resultado\.deptos\(n\) : null;/.test(tarjetaRes)) F("31.7 · con el mensaje sin pie todavía muestra deptos");
      const css = leer("src/app/explorar/asesoria/asesoria.css");
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): los chips miden 44 px en todas las medidas (la regla ya no está dentro del @media del teléfono).
      if (!/min-height: 44px;/.test(css.match(/\n\.as-op \{([^}]*)\}/)?.[1] ?? "")) F("31.7 · los chips no miden 44 px en el teléfono");
      // 8 · «Lo pagaría en cuotas» no es un tramo: la palanca (que recorre CHIPS_PIE) nunca lo ofrece como un pie mayor.
      if (CHIPS_PIE.some((c) => (c.id as string) === CHIP_PIE_CUOTAS.id)) F("31.8 · «Lo pagaría en cuotas» está entre los tramos de pie");
      const pfc = palancaFormula([{ avisoId: "x", precioUF: 1000 }], { ...base, pie: "pc", cuota: "c2" }, C31, null);
      if (!pfc || pfc.pieUF !== 300) F(`31.8 · con «Lo pagaría en cuotas» la palanca no ofrece el primer tramo con pie (${JSON.stringify(pfc)})`);
      // La de Mi perfil (palanca(), no la de la fórmula): con «Lo pagaría en cuotas» también ofrece «Con un pie de UF 300».
      const pmc = palanca([cand("pc1", { precioUF: 1000, arriendo: 300_000, f: { 30: 10_000 } })], { plazo: 30, aporte: 300_000, topeUF: 0, comunas: [], uf: C31.uf }, { ...base, pie: "pc", cuota: "c2" }, C31);
      if (pmc?.tipo !== "pie" || pmc.pieUF !== 300) F(`31.8 · en Mi perfil, con «Lo pagaría en cuotas» no se ofrece el primer tramo con pie (${JSON.stringify(pmc)})`);
      // 9 · Mi perfil sin pie: el mensaje de los nuevos en vez de «Ajusta tus números», con la cuota si la dijo.
      const mps = codigo("src/lib/asesoria/mi-perfil-servidor.ts"), mpv = codigo("src/app/explorar/perfil/vista.tsx");
      // ⚠ ACTA (01-dic-2026, cuarta vuelta): la plata al mes es una sola, con el aporte como fuente; la cuota de los chips, para lo guardado antes.
      if (!/soloNuevos: Number\(f\.pie_uf \?\? 0\) === 0 \? \{ cuotaPieCLP: f\.aporte_mensual_clp != null \? Number\(f\.aporte_mensual_clp\) : chips \? capacidad\(chips, \{ tasaPct: cfg\.tasa, uf: cfg\.uf \}\)\.cuotaPieCLP : null \} : null,/.test(mps)) F("31.9 · Mi perfil no sabe que no tiene pie");
      if (!/<Nuevos dicho=\{m\.interesNuevos\} sinTexto=\{!!m\.soloNuevos\} \/>/.test(mpv) || !/\{!sinTexto && <span>\{ASESORIA_COPY\.nuevos\.oferta\}<\/span>\}/.test(mpv)) F("31.9 · Mi perfil sin pie repite la oferta de los nuevos");
      if (!/\{m\.soloNuevos \? <p className="mp-vacio" data-mi-perfil="cuotas-nuevos">\{m\.soloNuevos\.cuotaPieCLP != null \? ASESORIA_COPY\.cuotasNuevos\.conCuota\(m\.soloNuevos\.cuotaPieCLP\) : ASESORIA_COPY\.cuotasNuevos\.sinCuota\}<\/p>/.test(mpv)) F("31.9 · Mi perfil sin pie no muestra el mensaje de los nuevos");
    }

    // ── 32 · LA SEGUNDA VUELTA DE LA PARTE C (01-dic-2026, decisiones de Fabrizio) ──
    {
      // 1 · «< UF 300» pide el monto: sin un monto de 1 a 299 los números no están listos (quien no tiene pie usa «Lo pagaría en cuotas»).
      if (numerosValidos({ ...base, pie: "p1" }) || numerosValidos({ ...base, pie: "p1", montos: { pie: 0 } }) || numerosValidos({ ...base, pie: "p1", montos: { pie: 300 } }) || !numerosValidos({ ...base, pie: "p1", montos: { pie: 250 } }) || !numerosValidos({ ...base, pie: "p1", montos: { pie: 1 } })) F("32.1 · «< UF 300» no exige un monto de 1 a 299");
      const v250 = validarPedidoPerfil({ experiencia: "primera", objetivo: "ambas", numeros: { ...base, pie: "p1", montos: { pie: 250 } }, aporte: 0, donde: { modo: "metro", comunas: [] }, lupa: "no" });
      if (!v250.ok || v250.pedido.numeros.montos?.pie !== 250 || !validarPedidoPerfil({ experiencia: "primera", objetivo: "ambas", numeros: { ...base, pie: "p1" }, aporte: 0, donde: { modo: "metro", comunas: [] }, lupa: "no" }).ok === false) F("32.1 · el pedido con «< UF 300» no exige el monto (o lo pierde)");
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): RETIRADAS — «32.1 · «Siguiente» avanza sin la pregunta respondida (sin el monto de «< UF 300»)»
      // y la mitad de pantalla de «32.1 · el campo de «< UF 300» no dice que es obligatorio ni adónde ir sin pie» (la nota num-sin-pie). Leían
      // «Siguiente» y la nota de la bandeja, que salieron con la lámina: en el chat el pie se escribe como monto (sin chips «< 300») y sin pie se
      // pregunta la plata al mes (FRANCO-CELULAR §5.3). Los textos y la regla de pieListo siguen en la biblioteca (lo de arriba y §33.2).
      if (ASESORIA_COPY.numeros.monto.pieObligatorio !== "Tu pie en UF, de 1 a 299" || ASESORIA_COPY.numeros.sinPie !== "Si no tienes pie, elige «Lo pagaría en cuotas».") F("32.1 · los textos de «< UF 300» no son los aprobados");
      // 2 · El chip más alto de deudas vale $600.000.
      if (DEUDA_SIN_TECHO !== 600_000 || CHIPS_DEUDAS.at(-1)?.valor !== 600_000) F("32.2 · «+$500 mil» de deudas no vale $600.000");
      // 3 · Mi perfil sin pie: sin «UF 0»; una frase sin número.
      const vis32 = codigo("src/app/explorar/perfil/vista.tsx");
      if (MI_PERFIL_COPY.sinPieTope !== "Con tu pie de hoy todavía no alcanza para un usado." || !/\{m\.soloNuevos \? <span className="mp-sin-pie" data-mi-perfil="tope-sin-pie">\{M\.sinPieTope\}<\/span> : <span className="as-banda-grande" data-mi-perfil="tope-cifra">\{uf\(m\.topeUF\)\}<\/span>\}/.test(vis32)) F("32.3 · Mi perfil sin pie muestra «UF 0» como tope");
      if (!/\{m\.soloNuevos \? P\.tipo\[m\.tipo\] : M\.puedes\(P\.tipo\[m\.tipo\]\)\}/.test(vis32)) F("32.3 · Mi perfil sin pie sigue diciendo «Puedes comprar hasta aprox.»");
    }

    // ── 33 · LA TERCERA VUELTA DE LA PARTE C (01-dic-2026, recorrido de Claude en el preview) ──
    {
      const app33 = codigo("src/app/explorar/asesoria/asesoria.tsx");
      // 1 · «Las dos» dice lo que se hace (el 85 %); la de boletas queda igual.
      if (ASESORIA_COPY.ambas !== "Con boletas y contrato, los bancos suelen contar solo una parte de lo que ganas a honorarios. Uso el 85 % de tu renta para no prometerte de más." || ASESORIA_COPY.boletas !== "Con boletas, los bancos suelen contar solo una parte de tu renta. Uso el 70 % para no prometerte de más.") F("33.1 · los textos de boletas y de «Las dos» no son los aprobados");
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): RETIRADA — «33.1 · con «Las dos» sale la nota del 70 % de boletas». Leía las notas de la
      // pregunta de a una en la bandeja (bandeja.tsx), que salió con la lámina: el chat no muestra notas de boletas ni de «Las dos» (los textos
      // siguen en ASESORIA_COPY, arriba, y la regla del 70 % / 85 % la mide §31.1).
      // 2 · El pie solo cuenta completo (sin la cuota, o sin el monto de «< 300»).
      if (!pieListo({ ...base }) || pieListo({ ...base, pie: "pc" }) || !pieListo({ ...base, pie: "pc", cuota: "c1" }) || pieListo({ ...base, pie: "p1" }) || !pieListo({ ...base, pie: "p1", montos: { pie: 250 } })) F("33.2 · pieListo no sabe cuándo el pie está completo");
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): el contador «Pregunta N de 8» y el scroll a la cuota (bandeja) salieron con la lámina:
      // RETIRADA — «33.2 · la pregunta de la cuota no entra a la vista al elegir «Lo pagaría en cuotas»» (el chat baja solo al último mensaje,
      // FRANCO-CELULAR §10). La regla de «el contador cuenta el pie aunque falte la cuota o el monto» sigue en su forma nueva: la cuenta del
      // resultado solo corre con los números válidos (numerosValidos exige pieListo).
      if (!/const numeros = e && numerosValidos\(e\.numeros\) \? \(e\.numeros as Numeros\) : null;/.test(app33) || !/&& pieListo\(n as Partial<Numeros>\) && cuotaOk &&/.test(codigo("src/lib/asesoria/capacidad.ts"))
        || !/case "pie": return pieListo\(n\);/.test(codigo("src/lib/asesoria/celular.ts"))) F("33.2 · el resultado cuenta el pie aunque falte la cuota o el monto");
      // ⚠ ACTA (02-dic-2026, Franco en celular v2): RETIRADAS — «33.3a · sin pie, «Avísame» no es el principal con «Volver a Tus números»
      // secundario», «33.3b · sin pie el mapa muestra «0 de los N te calzan» (o dos contadores)», «33.3c · «Avísame» sin pie no lleva a crear la
      // cuenta (sin cuenta) ni a Mi perfil (con cuenta)», «33.3c · al crear la cuenta después de «Avísame» el perfil no se guarda» y «33.3c · sin
      // cuenta dice «Listo: te aviso» sin haber guardado nada». Vigilaban «Avísame» y el mensaje de los nuevos en la pantalla de la fórmula y la
      // pastilla «as-cuenta»: los tres salieron con la lámina (decisión de Fabrizio). Sin pie, el chat pregunta la plata al mes (FRANCO-CELULAR
      // §5.3) y la tarjeta del resultado dice el mensaje sin pie sin deptos (§31.7, reescrita). «Avísame» sigue en Mi perfil (§14 y §31.9).
    }
  } catch (e) {
    F(`excepción: ${(e as Error).stack ?? e}`);
  }
  for (const f of fallas) console.log(`  ✗ ${f}`);
  console.log(fallas.length ? `  ${fallas.length} falla(s)` : "  ✓ todo en orden");
  return { hard: fallas.length };
}

if (require.main === module) void runAsesoria().then((r) => { process.exitCode = r.hard ? 1 : 0; });

// ── ACTA DE MUTACIONES (27-nov-2026) ──
// 23 mutaciones, las 23 en ROJO (runner aparte que restaura cada archivo byte a byte): boletas al 80 %; deudas con el valor más bajo;
// 55+ a 20 años; el pie bajo sin dividir por 80 %; el tope sin redondeo; la máscara sin el veredicto del plazo; un alto libre
// (110 mil); el edificio a 10 m; «el distinto» sin condición; «lista» que deja pasar a todos; la burbuja sin ph-no-capture; el
// evento con el chip; el evento del perfil con el tope; Sentry del servidor sin la limpieza; la limpieza que deja pasar la renta; el
// texto de boletas cambiado; /deptos que redirige sin mirar el interruptor; la bienvenida que no cede; la burbuja al cargar; /aporte
// sin el tope; /aporte devolviendo una cifra; /perfil sin el interruptor; la lupa «no» guardada como false.
// Punto 5 (27-nov-2026), 8 mutaciones más, las 8 en ROJO: la conveniencia sin el veredicto del plazo; la palanca del pie sin
// recalcular el tope; la palanca que menos mueve; una palanca que no suma; la palanca con 3 o más; el plazo corto dicho a 30 años; el
// texto del plazo corto cambiado; «encontré N» que repite la palanca. (La primera versión limitaba el pie a «cuando limita el pie»:
// la mutación que la quitaba salió VERDE y mostró que era falso —con la renta limitando, el tope es pie + crédito y más pie suma—.)
// 27-nov-2026 (tercera ronda), 6 mutaciones más, las 6 en ROJO: sin el tercero por puntaje; el tercero por puntaje antes que el
// distinto; el tercero sin mirar el edificio; el texto viejo de «Que gane valor»; el encabezado con «asesoría de inversión»; el
// encabezado sin «Franco».
// El paseo (27-nov-2026), 6 mutaciones más, las 6 en ROJO: el cierre que promete 3 cuando calzan menos; la hoja sin subir sobre el
// aviso de cookies; el CSS sin la altura del aviso; la conversación que no baja sola; el encuadre sin el aire de la hoja; «Dónde» sin
// dejar el mapa quieto.
// Paseo con 50–54 años (27-nov-2026), 5 mutaciones más, las 5 en ROJO: «Calzan» con la cifra anterior mientras llega el aporte; la
// fórmula sin el plazo; la fórmula que dice «te alcanzan» antes de que llegue; el universo sin las comunas del mapa; el perfil desde abajo.
// Cap rate y 0 en la fórmula (27-nov-2026), 9 mutaciones más, las 9 en ROJO: sin el corte del cap rate; el corte con «>=»; el corte a
// 15 %; la palanca de la fórmula sin el plazo; la palanca con 0; la fórmula sin el texto del 0; con 0, un solo botón; «Ajustar mis
// números» sin abrir la tarjeta; «Seguir igual» con otro texto.
// Los nuevos no quedan afuera (27-nov-2026), 10 mutaciones más, las 10 en ROJO: el pie sin la regla del camino; el tope por renta igual
// al menor; el perfil sin el tope por pie; la cifra sin decir «usados»; sin los dos límites; «Avísame» solo con 0; «Avísame» que no viaja
// al perfil; un perfil rehecho que borra el sí; la ruta de «Avísame» sin el interruptor; el botón con otro texto.
// La segunda vuelta (27-nov-2026), 48 mutaciones (45 sobre este tier y 3 sobre INVIERTE-V2-E2), las 48 en ROJO (runner aparte que
// restaura cada archivo byte a byte): la regla sin gastos; el tope por renta sin dividir por 1,044; la fórmula sin redondear (B4); «con
// UF 100 más» con 200; «lo que te frena» con la renta limitando; la prueba de tasa a 30 años siempre; confirmarPerfil sin el plazo y la
// renta del perfil; Invierte ignorando el plazo; las medianas con los de más de 12 %; el promedio en vez de la mediana; el mínimo a 14;
// la fila gris que no es Santiago; las tarjetas por precio; «el más barato» con uno solo; el metro a 5 km; la buena noticia con 70 %;
// «X de cada 10» redondeado hacia arriba; el aporte que parte en 100 mil; «Puedo poner» como principal; el slider que no queda abierto;
// el botón sin el segundo depto; el rojo en «Seguir» de la fórmula; la adopción repetida; Invierte que vuelve a preguntar el perfil; el
// acceso sin la marca de prueba; el acceso fuera de «lista»; el contacto que pregunta el pie igual; la lupa con el paso 3; sin la línea
// de preaprobación; la hoja que siempre dice 3; sin el filtro en la barra; «Retomar» que no repone el filtro; «Retomar» que tapa la
// tarjeta; dos contadores en el perfil; el scroll al primer marcado; la fórmula sin su marca; la pastilla sin tope de líneas; el
// degradado en la buena noticia; sin el ícono de Franco; la foto antes de estar en pantalla; «Avísame» con 3; vuelve la pega; el tope sin
// marcar quién manda; la tarjeta del tope sin el pie; vuelve a bajar sola; y en Invierte: la falta de pie sin gastos, la ayuda del pie
// sin gastos, el monto aprobado sin contar el pie.
// CUATRO SALIERON VERDES EN LA PRIMERA PASADA, y los cuatro eran el fixture, no el código: la prueba de tasa con un flujo que cubría la
// subida a los dos plazos (pasó a flujo 0), una muestra simétrica donde la media y la mediana coinciden (pasó a una cuadrática), un
// depto sin ninguna estación a menos de 5 km (pasó a uno a 2,5 km de Los Dominicos) y 1.930 de 2.130, que da 9 truncando y redondeando
// (se sumó 88 de 100). Reescritos, los cuatro salen rojos.
// La tercera vuelta (27-nov-2026), secciones 21 a 24 y las actas sobre 2, 4, 12, 14, 18, 19 y 20: 26 mutaciones, las 26 en ROJO (runner
// aparte que restaura cada archivo byte a byte): el corte del perfil en 12 %; sin la regla de los 3D chicos; los 3D chicos con 2
// dormitorios; las medianas con el corte del perfil; los m² sin leer de la fila; los m² en tandas de 2.000; ids ajenos aceptados en
// Invierte; la urgencia fija; el pie siempre «sí»; vuelve «¿Cuándo piensas comprar?»; el título de un solo depto; la página sin los
// deptos; la tarjeta sin el flujo al plazo; la tarjeta siempre «a 30 años»; la ruta que lee el plazo del cuerpo; el plazo del perfil
// nuevo que no llega a la tarjeta; el tope después de la cuenta; la cuenta abierta siempre; el contador con la burbuja; «Seguir» que
// filtra por aporte; el aporte libre guardado como 300 mil; el perfil que filtra el aporte libre; vuelve la estimación; «Nada» dos
// veces; sin pedir el 0 en la fórmula; el contador en tres líneas. La línea de la palanca de §21 salió verde con un fixture que no la
// ejercitaba (UF 3.600 no entraba ni con el pie siguiente): se bajó a UF 2.400 con un control de que el fixture sí la ejercita.
// Antes del merge (27-nov-2026), §25 (la marca de la urgencia vacía viaja en el pedido) y §27 (el estado no sobrevive al cierre de
// sesión ni se queda en «Armando tu perfil…» sin cuenta): 7 mutaciones, las 7 en ROJO —se hereda sin sesión; el logout no borra la
// asesoría; la asesoría no descarta al cargar; el recorrido sin cuenta no adopta la cuenta nueva; sin cuenta queda en el perfil; el
// perfil se muestra sin cuenta; y (§25) el servidor rechaza el pedido sin la marca—. Las 11 de §26 (las reglas de confianza) también
// en ROJO: los comparables a 5, sin esa regla, sin dato que entra, sin el p90, el p90 en grupos chicos, el p90 sin tipología, p95 en
// vez de p90, sin el corte de 12 %, sin los 3D chicos, los comparables sin leer de la fila y el universo sin comparables.
// Asesoría e2 (30-nov-2026, lámina MovilLimpio), §28 y las actas sobre 7, 8, 12, 18, 20, 24 y 27: escritos EN ROJO antes del código (21
// fallas) y 22 mutaciones, las 22 en ROJO (runner aparte que restaura cada archivo byte a byte): la etapa del aporte en 2; sin «todos»;
// «9 de cada 10» redondeado; la segunda renta siempre; el banco que pide la CMF; ajustar sin conservar; el perfil sin los chips; la buena
// noticia que filtra por aporte 0 (el contador bajaba); vuelve «Retomar»; la hoja sin avisarle al mapa; vuelve la barra de 3 etiquetas; el
// mapa con el encabezado en el teléfono; la barra que no se esconde con la hoja; el contador abierto de entrada en el teléfono; la ruta que
// ajusta sin mirar `ajuste`; Mi perfil sin la CMF; el menú sin la entrada; la lupa vieja; la CMF en el chat; la buena noticia con «Puedo
// poner algo al mes»; la barra del mapa con el ícono negro; la marca con otro tamaño.
// Arreglos antes del merge (30-nov-2026, paseo del preview a 375), §29 y las actas sobre 4, 11, 12, 13, 14, 17, 19, 20, 25, 27 y 28:
// escritos EN ROJO antes del código (10 fallas y una excepción; con lo puro ya escrito, 18 de cableado) y 29 mutaciones sobre §29, las
// 29 en ROJO (runner aparte que restaura cada archivo byte a byte): sin ir a la página al guardar; la hoja que vuelve a guardar en el
// perfil; «Ver mi perfil» sin cuenta; «Listo» al ajustar que pasa por la fórmula; el aporte fuera de la tarjeta; la lupa siempre con
// contrato; la lupa sin el tipo de renta; «Ver en el mapa» con la hoja abierta; trasLaLupa que siempre pide cuenta; el paso de boletas con
// contrato; boletas de 12 meses; sin «cerca del metro»; «en tus comunas» sin comunas; «aparecen N» sin el desde; la palanca con desde 0;
// sin la variedad; sin los fijos al ajustar; «menos de un año»; sin «desde 1 año» del titulado; la hoja de alto fijo en el teléfono y en
// el PC; la bienvenida con su propio número; la página sin la prueba de tasa, sin «Ver en el mapa» o con la lupa al revés; la ruta sin
// los fijos; el texto viejo de «Para afinar». Dos salieron VERDES en la primera pasada —el aporte detrás de un `false &&` y la lupa sin
// el tipo de renta: las guardas pedían solo la presencia— y se reescribieron hasta quedar rojas. Más 10 sobre las guardas reescritas (la
// página sin el plazo corto, la palanca sin el desde, sin «Avísame», la etiqueta siempre, sin el rojo, la preaprobación fija, la calle
// vacía, la hoja de registro sin marcar el pedido, y en CONVIENEN-UNO y EXPLORAR-PASADA la bienvenida con su número o sin negociados):
// las 10 en ROJO.
// Últimos ajustes (30-nov-2026), §30 y las actas sobre 29.1 y INVIERTE-V2-E2 27g: escritos EN ROJO antes del código (8 fallas) y 10
// mutaciones, las 10 en ROJO: la página con los tres pasos del chat; el paso de la CMF en vez del de la deuda; el punto medio de vuelta;
// el cap rate sin su línea; los chips sin bajar de línea o con «…»; los pisos sin «solo si lo dice la publicación»; sin «block»; la
// versión 14; «Listo» dentro del scroll.
// Sin la regla de los 3D chicos (30-nov-2026, decisión de Fabrizio): el §21 reescrito al revés, EN ROJO antes del código (2 fallas), y 4
// mutaciones, las 4 en ROJO: la exclusión de vuelta; sin ninguna regla; sin la de comparables; el p90 sin efecto.
// La parte C (01-dic-2026, decisiones de Fabrizio), §31 y las actas sobre §1, 13, 14, 24 y 30.5: escritos EN ROJO antes del código (la
// primera corrida se cortó en la excepción de los chips nuevos) y 23 mutaciones, restaurando cada archivo byte a byte. 21 en ROJO a la
// primera: «Las dos» con carga 35 %; el «+6» con otro valor; «< 300» que vale 300; los montos que no mandan; un monto bajo el piso que se
// usa; «< 300» sin campo; la cuota que se pierde; «Lo pagaría en cuotas» sin cuota que pasa; $300.000+ que filtra (en el pedido y en el
// mapa); el perfil sin la cuota; el pie cero como «si»; sin el mensaje de los nuevos; sin «Sin esas deudas»; la cuota que no aparece al
// ajustar; el campo del monto que nunca aparece; los chips a 36 px; Mi perfil sin saber que no tiene pie; el texto de la cuota sin el
// monto; y el «listo para el perfil» que cuenta «6 claves» (lo encontró el paseo: con montos el perfil quedaba en «Armando tu
// perfil…»). Dos VERDES: (a) «Sin esas deudas» sin exigir que las deudas limiten es EQUIVALENTE: si no limitan, quitarlas no sube el
// tope y la línea ya no sale (se deja así, anotado); (b) la palanca con «Lo pagaría en cuotas» sin su índice: la de la fórmula da lo
// mismo (salta el tramo de 0), la de Mi perfil no; se sumó el caso de palanca() y quedó ROJA.
// Segunda vuelta de la parte C (01-dic-2026), §32 y las actas sobre 31.4 y 30.5: escritos EN ROJO antes del código (8 fallas) y 9
// mutaciones, las 9 en ROJO: deudas en $750.000; «< 300» que acepta 0; «< 300» sin exigir el monto; «Listo» siempre habilitado; sin
// «Si no tienes pie…»; Mi perfil con «UF 0» o con «Puedes comprar hasta aprox.»; la frase cambiada; el campo sin «de 1 a 299».
// Tercera vuelta (01-dic-2026, recorrido de Claude en el preview), §33: escrito EN ROJO antes del código y 10 mutaciones, las 10 en
// ROJO: «Las dos» con el 70 %; con la nota de boletas; pieListo que da por lista la cuota que falta; el contador sin pieListo; la cuota
// que no entra a la vista; «Avísame» secundario; el mapa con «0 de los N»; «Avísame» sin cuenta que no lleva a crearla; sin guardar el
// perfil al volver con cuenta; «Listo: te aviso» sin cuenta.
// Franco en celular v2 (02-dic-2026, lámina lamina-chat-celular-02dic): la capa visual se rehízo entera (sin burbuja, bandeja, fórmula,
// tarjeta del tope, «Avísame», lupa, pastilla «as-cuenta», hoja de alto variable ni redirect a /explorar/perfil). Cada chequeo rojo se
// clasificó: los reemplazados por la lámina quedaron como ACTA en su lugar (qué vigilaban y qué apartado de FRANCO-CELULAR lo cubre, o que
// no lo cubre nadie); los invariantes que siguen valiendo se reescribieron contra el código nuevo. 41 mutaciones sobre los reescritos (runner
// aparte, en proceso, que restaura cada archivo byte a byte y verifica que quedó idéntico), las 41 en ROJO con su mensaje: una raíz sin
// ph-no-capture (as-tres-abajo, as-cuenta-velo, una raíz nueva); el encabezado con otro texto; la entrada sin exigir sin cuenta o siempre; la
// palanca con 3 o más y la conveniencia a 30 años en guardar-perfil-servidor; la barra sin la altura del aviso; `.as-abajo` y `.as-tres-abajo`
// sin el aviso; el mapa que se mueve eligiendo comunas; el plazo corto a 25 y sin filtrar por el plazo; la tarjeta sin esperar al plazo; la
// pastilla sin esperar la cifra; `calzan` con la cifra anterior y el cierre sin «…»; los que calzan desde otro universo; un botón rojo en la
// entrada; el filtro quitado que no apaga el mapa; «Retomar» sin reponer el filtro; el ícono de fondo negro; el degradado fuera del
// resultado y del cierre (en la tsx y en el CSS); el rojo en un botón, el error sin rojo y rojo en línea en tres.tsx; el contador con la hoja
// en vez de la entrada; perfilTresDe que filtra el aporte libre; sin descartar el estado de otra cuenta; con ?a= sin partir cerrada; el
// perfil guardado sin cuenta; el ajuste sin los fijos; el perfil guardado de nuevo al reabrir; el botón de Franco que solo retoma; los chips
// con ellipsis; $300.000+ que filtra; el resultado sin pie que muestra deptos; los chips a 36 px; el resultado con números sin pieListo.
