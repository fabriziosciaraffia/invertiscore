// ============================================================================
// GOLDEN · GUIA-BUSQUEDA (30-sep-2026) — catch-test
// ============================================================================
//   «Por dónde seguir buscando» (FASE 2 de los avisos evaluados). Decisiones de Fabrizio, 30-sep-2026:
//   1 · EL VOCABULARIO DE LA GUÍA: el copy aprobado, palabra por palabra, y nunca «portafolio»,
//       «exclusivo» ni «oportunidad» para describir los parecidos (son una guía, no el portafolio).
//   2 · LA LÍNEA DEL TICKET NO SALE SIN LA GUÍA: el ticket la dice solo donde la guía existe, con el
//       mismo predicado (`hayGuia`) que la monta después de pagar, y la guía tiene su ruta.
//   3 · LOS RESGUARDOS DE LA FICHA: un GET sin seguir redirecciones, tope global por hora, sin reintentos, el
//       año compartido por edificio, por el proxy; solo la guía y «Ver este depto» entran por esa puerta.
//   4 · EL CRÉDITO SE DESCUENTA UNA SOLA VEZ por persona y aviso: doble clic, reintento o falla a mitad.
//   5 · EL ORDEN: si ninguno conviene, primero MÁS PLAZO (30 años) y después MÁS PIE (hasta tres escalones
//       dentro del tope); solo los que convienen, hasta tres, el radio más chico; los sospechosos no entran.
//   7 · DESPUÉS DE PAGAR, UNA IDEA (01-oct-2026): «Tienes 3 créditos. Empieza por estos.», la frase de la
//       guía, los chips, las tarjetas y una línea para analizar otro depto con los números cargados. Sin el
//       bloque de color ni la frase por veredicto. Las tarjetas en Inter, sin mono ni mayúsculas.
//   8 · QUIEN PAGÓ SIN CUENTA escribe el código en la misma tarjeta y el informe sale al entrar, sin salir
//       de la pantalla (nada de mandarlo a /registro).
//   9 · SOLO PUBLICADOS (01-oct-2026): la guía chequea la ficha de los mejores de a uno y para al juntar tres;
//       lo que no se pudo chequear no se muestra; un chequeo se recuerda 24 horas; un despublicado sale de la
//       guía, de avisos_evaluados y del cron; al clic se relee y un despublicado NO descuenta crédito; cada
//       lectura queda con su código y motivo, el panel la muestra y un bloqueo alerta.
//  10 · «QUIERO VERLO» AUTOMÁTICO (01-oct-2026): el aviso le llega a la persona al instante, una sola vez
//       por interés, nunca si el aviso se despublicó o no se pudo chequear; nada sale a hola@; la vista del
//       admin es solo lectura.
//  11 · EL SALDO REAL (02-oct-2026): «Tienes N créditos. Empieza por estos.» y «usa 1 de tus N» con el saldo de
//       la cuenta; en cero lo dice; sin saldo conocido no inventa un número; nada de eso sin el pago verificado.
//  12 · LA GUÍA CON LLAVE (02-oct-2026): GET /api/lo-que-sigue/guia exige la sesión del dueño del informe o la
//       firma de un pago PAGADO de ESE informe, antes de leer o calcular nada.
//  13 · «¿CUÁNDO PIENSAS COMPRAR?» DESPUÉS DE PAGAR (02-oct-2026): los tres horizontes, discretos, debajo de la
//       guía; se guardan en el perfil con sesión o con la firma del pago (y sin sesión, solo el horizonte).
//  14 · «QUIERO VERLO» EN BANNER (17-oct-2026, decisión de Fabrizio: es lo que la persona pagó): degradado, texto
//       blanco, un botón; «Este depto conviene con tus números.» solo con COMPRAR; al tocar, el botón gira con
//       «Mandando el aviso…»; después «Listo: te lo mandamos a [correo]» con el visto (la ruta devuelve el correo), o
//       «No pudimos mandarlo.» con «Reintentar»; 410 = despublicado; sin recargar la página.
//  15 · EL TOQUE REPETIDO DICE LA VERDAD (19-oct-2026, el caso de fsm@ en 7b777de6): si el aviso ya había salido, la
//       pantalla dice «Ya te lo mandamos el [día] a [correo], con el asunto «…».» y no «Listo: te lo mandamos».
//   6 · SIN ESPERA (30-sep-2026): la guía recalcula con la sonda del motor y la mediana guardada en la fila
//       evaluada (sin consultas en vivo), se calcula al confirmarse el pago del pack y se guarda por informe.
//
// Verificado EN ROJO por mutación (acta al pie). Corre dentro del QUICK. Sin red ni base.
// Solo:  node --import tsx scripts/eval/golden/guia-busqueda-catch-test.ts
// ============================================================================
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
// Los componentes del repo compilan con el JSX clásico: sin esto el tier solo corre detrás de otro que ya lo dejó global.
(globalThis as unknown as { React: typeof React }).React = React;
import { GUIA, GUIA_SALDO, INFORME_DE_AVISO, VEDADAS_GUIA } from "../../../src/lib/guia/copy";
import { DESPUES_DE_PAGAR, ESTAS_DENTRO } from "../../../src/lib/lo-que-sigue/copy";
import { pagoAbreElInforme, urlGuia } from "../../../src/lib/lo-que-sigue/retorno-pago";
import { GUIA_ACTIVA, hayGuia } from "../../../src/lib/guia/activa";
import { claveEdificio, parsearAnioFicha } from "../../../src/lib/guia/ficha-anio";
import {
  chequearPublicacion, clasificarFicha, leerFicha, MAX_LECTURAS_GUIA, MEMORIA_PUBLICACION_MS, TOPE_FICHAS_POR_HORA,
  type AlmacenPublicacion, type EstadoPublicacion, type LecturaFicha, type MotivoFicha, type RespuestaFicha,
} from "../../../src/lib/guia/publicacion";
import { pastillaFichas, type LecturasFicha } from "../../../src/lib/admin-fichas";
import { sinDespublicados } from "../../../src/lib/avisos/depurar";
import { mandarAvisoUnaVez, type PiezasQuieroVerlo } from "../../../src/lib/guia/quiero-verlo";
import { cuandoSeEnvio, dicesQueConviene, estadoTrasRespuesta, sePuedeTocar } from "../../../src/lib/guia/quiero-verlo-estado";
import { asuntoAvisoPedido, correoAvisoPedido } from "../../../src/lib/email/correos";
import { resumirQuieroVerlo, semanaDe } from "../../../src/lib/admin-quiero-verlo";
import { analizarAvisoDeGuia, analizarUnaVez, RECLAMO_VIGENTE_MS, type PiezasAnalizar, type Reclamo } from "../../../src/lib/guia/analizar-una-vez";
import { combinacionesGuia, elegirGuia, TOPE_GUIA, type Combinacion, type Evaluado } from "../../../src/lib/guia/seleccion";
import { sinComentarios } from "./lectura-paginada-catch-test";

const RAIZ = join(__dirname, "..", "..", "..");
const leer = (p: string) => readFileSync(join(RAIZ, p), "utf8").replace(/\r\n/g, "\n");

function archivosSrc(): string[] {
  const out: string[] = [];
  const rec = (d: string) => {
    for (const n of readdirSync(join(RAIZ, d))) {
      const p = `${d}/${n}`;
      if (statSync(join(RAIZ, p)).isDirectory()) rec(p);
      else if (/\.(ts|tsx)$/.test(n)) out.push(p);
    }
  };
  rec("src");
  return out;
}

export async function runGuiaBusquedaTier(): Promise<{ hard: number }> {
  const fallas: string[] = [];
  const F = (m: string) => fallas.push(m);
  console.log("\n─── TIER GUIA-BUSQUEDA (la guía de búsqueda y su clic · 0 tokens) ───");

  // ── 1 · el vocabulario ──────────────────────────────────────────────────────
  const aprobado: Array<[string, string]> = [
    // 02-oct-2026: el título y «usa 1 de tus N» con el saldo real (§11 fija los casos 0, 1 y sin saldo).
    [GUIA_SALDO.titulo(3), "Tienes 3 créditos. Empieza por estos."],
    // ⚠ ACTA (05-nov-2026, goal de Fabrizio, auditoría de promesas parte 3: «"Publicados hoy" solo si se vio en las últimas 24 h»)
    // · la guía muestra avisos vistos en la semana cuya ficha Franco revisó al armarla: «que siguen publicados» es lo que se sabe.
    [GUIA.cuerpo, "Deptos que siguen publicados, parecidos y cercanos al que viste. Franco los revisó con tu pie y tu plazo: estos son los mejores."],
    [GUIA_SALDO.usaUno(3) ?? "", "usa 1 de tus 3"],
    [`${GUIA.otroDepto} ${GUIA.otroDeptoEnlace}`, "¿Tienes otro depto en mente? Analízalo con tus números ya cargados"],
    [GUIA.ajustada, "Ajustamos tu pie y tu plazo porque ninguno calzaba con esa combinación; estos son los mejores."],
    [GUIA.ninguno, "Ninguno conviene, ni con más plazo ni con más pie. Mejor sigue buscando en otra zona."],
    [GUIA.analizar, "Ver este depto"],
    [GUIA.antiguedad, "Calculado con una antigüedad prudente de 25 años; los detalles usan la real si el aviso la tiene."],
    [INFORME_DE_AVISO.origen, "Este análisis sale de un aviso publicado."],
    // ⚠ ACTA (03-nov-2026, decisión de Fabrizio · goal «la edad del edificio», tier EDAD-EDIFICIO): la nota dice por qué se
    // supuso —la ficha se leyó y no trae el año, o no se pudo leer— y «lo más prudente» sale de la frase.
    [INFORME_DE_AVISO.antiguedadSupuesta["no-dice"], "No sabemos la antigüedad; Franco supuso 25 años."],
    [INFORME_DE_AVISO.antiguedadSupuesta["no-leida"], "No pudimos leer la antigüedad; Franco supuso 25 años."],
    // ⚠ ACTA (27-oct-2026, decisión de Fabrizio · tier PUBLICACION-PORTADA): el enlace a la publicación va en la portada y el
    // botón deja de ser «Quiero verlo»: es «Mandármelo por correo».
    [INFORME_DE_AVISO.boton, "Mandármelo por correo"],
    // «Quiero verlo» en banner (17-oct-2026, §14): el copy nuevo de Fabrizio.
    [INFORME_DE_AVISO.conviene, "Este depto conviene con tus números."],
    [INFORME_DE_AVISO.bajada, "Franco te manda el aviso al correo para que lo veas."],
    [INFORME_DE_AVISO.listo("persona@correo.cl"), "Listo: te lo mandamos a persona@correo.cl"],
    [INFORME_DE_AVISO.despublicado, "Este aviso ya no está publicado."],
  ];
  for (const [tiene, debe] of aprobado) if (tiene !== debe) F(`1 · el copy «${debe}» cambió a «${tiene}»`);
  const vedada = new RegExp(VEDADAS_GUIA.map((w) => w.replace(/o$/, "[oa]s?")).join("|"), "i");
  if (VEDADAS_GUIA.join(",") !== "portafolio,exclusivo,oportunidad") F("1 · la lista de palabras vedadas cambió");
  // Las frases con dato (funciones) se barren con un ejemplo.
  const textos = [...Object.values(GUIA).map((x) => (typeof x === "function" ? (x as (a: never) => string)("persona@correo.cl" as never) : x)), GUIA.alMes(-1), GUIA.alMes(1), GUIA.montoAlMes(-45120) /* 15-dic-2026: las dos funciones del «al mes» reciben un número */, ...Object.values(INFORME_DE_AVISO).flatMap((x) => (typeof x === "function" ? [(x as (...a: string[]) => string)("persona@correo.cl", "hoy", "El depto de Ñuñoa que analizaste")] : typeof x === "object" ? Object.values(x) : [x])), ...Object.values(DESPUES_DE_PAGAR.fraseVeredicto), DESPUES_DE_PAGAR.cuerpo];
  for (const t of textos) if (vedada.test(t)) F(`1 · una palabra vedada describe a los parecidos: «${t}»`);
  for (const f of ["src/components/guia/GuiaBusqueda.tsx", "src/components/guia/InformeDeAviso.tsx", "src/app/api/lo-que-sigue/guia/route.ts"]) {
    const s = sinComentarios(leer(f));
    if (vedada.test(s)) F(`1 · ${f} usa una palabra vedada`);
  }
  const gb = sinComentarios(leer("src/components/guia/GuiaBusqueda.tsx"));
  if (!/<h1 className="guia-titulo">\{GUIA_SALDO\.titulo\(saldo\)\}<\/h1>/.test(gb) || !/const frase = !r \? null : !r\.disponible \? null : r\.estado === "ninguno" \? GUIA\.ninguno : r\.estado === "ajustada" \? GUIA\.ajustada : GUIA\.cuerpo;/.test(gb)) F("1 · la guía no dice el título, el caso ajustado o el caso sin ninguno con el copy aprobado");
  if (/<img|<a\s|\bc\.url\b|\bit\.url\b|href=\{?["'`]https?:/.test(gb)) F("1 · la guía enlaza al aviso o muestra una imagen (sin enlace, sin fotos)");
  if (!/<p className="guia-pie">\{GUIA\.antiguedad\} \{GUIA\.pie\}<\/p>/.test(gb)) F("1 · la guía no dice que calcula con 25 años y que el informe usa la real");
  const srvGuia = sinComentarios(leer("src/lib/guia/guia-servidor.ts"));
  const respuesta = (srvGuia.match(/export function respuestaGuia\([\s\S]*?\n\}/) ?? [""])[0];
  if (!respuesta || /\bc\.url\b|\burl:|titulo/.test(respuesta)) F("1 · la respuesta de la guía devuelve el enlace o el título del aviso");

  // ── 2 · la línea del ticket, solo con la guía ───────────────────────────────
  if (hayGuia("str") || hayGuia("ltr") !== GUIA_ACTIVA) F("2 · hayGuia no es «guía activa y renta larga»");
  // ⚠ ACTA (08-oct-2026) · el copy nuevo del ticket (goal «banner y ticket», tier OFERTA-TICKET) sacó la
  // línea de la selección y la urgencia: lo que se recibe cada semana lo dice el ticket y la urgencia el
  // titular del banner. Se fueron sus chequeos (2 y 2b); queda que la guía después de pagar use `hayGuia`.
  const ret = sinComentarios(leer("src/app/payments/return/page.tsx"));
  // ⚠ ACTA (22-oct-2026) · el informe del pack llega con el estado del pago (`packPagado`), no en la URL (tier VUELTA-FLOW).
  if (!/\{packPagado && \(\s*hayGuia\(packPagado\.modalidad\) \? \(\s*<GuiaBusqueda\b/.test(ret)) F("2 · después de pagar no se monta la guía con el mismo predicado que el ticket");
  if (!existsSync(join(RAIZ, "src/app/api/lo-que-sigue/guia/route.ts")) || !/fetch\(urlGuia\(analysisId, pago\)\)/.test(gb) || !urlGuia("x").startsWith("/api/lo-que-sigue/guia?a=")) F("2 · la guía no tiene ruta o el componente no la pide");

  // ── 3 · los resguardos de la ficha ──────────────────────────────────────────
  const ahora = new Date("2026-09-30T12:00:00Z");
  const casos: Array<[string, number | null]> = [
    [`"characteristics":[{"name":"Dormitorios:","value":"2 "},{"name":"Año de construcción: ","value":"2012"}]`, 2012],
    [`"characteristics":[{"name":"Antigüedad: ","value":"8 años"}]`, 2018],
    [`Edificio de 10 pisos construído en el año 2012, a pasos del metro`, 2012],
    [`Departamento remodelado en 2019, impecable`, null],
    [`construido en 2031`, null],
    [`"characteristics":[{"name":"Dormitorios:","value":"2 "}]`, null],
  ];
  for (const [html, anio] of casos) if (parsearAnioFicha(html, ahora) !== anio) F(`3 · la ficha «${html.slice(0, 50)}…» da ${parsearAnioFicha(html, ahora)}, no ${anio}`);
  if (!(TOPE_FICHAS_POR_HORA > 0 && TOPE_FICHAS_POR_HORA <= 30)) F("3 · el tope por hora no está o se acerca al bloqueo de la fuente (~36)");
  if (!(MAX_LECTURAS_GUIA >= 2 * TOPE_GUIA && MAX_LECTURAS_GUIA <= 16)) F("3 · una guía puede gastar más de 16 GETs (o menos que los que necesita para mostrar tres)");
  // La clasificación de UN GET: solo el código y a dónde redirige. Medido el 01-oct-2026: toda ficha vieja
  // redirige a la nueva (`r_`, `o_`, `b_`), y la nueva responde 200 o 404 «Propiedad no disponible».
  const URL_F = "https://www.toctoc.com/propiedades/venta/departamento/las-condes/edificio-x/4274192";
  const clases: Array<[RespuestaFicha, MotivoFicha]> = [
    [{ status: 200, location: null, html: "<h1>Depto</h1>" }, "publicado"],
    [{ status: 404, location: null, html: null }, "despublicado"],
    [{ status: 410, location: null, html: null }, "despublicado"],
    [{ status: 307, location: "/venta/departamento/las-condes/b_4274192", html: null }, "redirige"],
    [{ status: 307, location: "http://www.toctoc.com/venta/departamento/la-cisterna/r_2166509", html: null }, "redirige"],
    [{ status: 307, location: "http://www.toctoc.com/venta/departamento/estacion-central/o_4293231", html: null }, "redirige"],
    [{ status: 301, location: "https://www.toctoc.com/propiedades/venta/departamento/las-condes/edificio-y/4274192", html: null }, "redirige"],
    [{ status: 302, location: "/venta/departamento/las-condes", html: null }, "despublicado"],
    [{ status: 302, location: "https://otro.cl/venta/departamento/x/r_1", html: null }, "error"],
    [{ status: 302, location: "/captcha?r=1", html: null }, "bloqueo"],
    [{ status: 403, location: null, html: null }, "bloqueo"],
    [{ status: 429, location: null, html: null }, "bloqueo"],
    [{ status: 500, location: null, html: null }, "error"],
    [{ status: 200, location: null, html: "  " }, "error"],
    [{ falla: "tiempo" }, "tiempo"],
    [{ falla: "red" }, "error"],
  ];
  for (const [resp, debe] of clases) {
    const m = clasificarFicha(URL_F, resp).motivo;
    if (m !== debe) F(`3 · la ficha que responde ${JSON.stringify(resp).slice(0, 70)} se lee «${m}», no «${debe}»`);
  }
  {
    let enLaHora = 0, desp = 0;
    const anotadas: LecturaFicha[] = [], cerradas: LecturaFicha[] = [];
    const alm: AlmacenPublicacion = {
      async publicacion() { return null; },
      async lecturasUltimaHora() { return enLaHora; },
      async anotar(l) { anotadas.push(l); enLaHora++; },
      async cerrar(l) { cerradas.push(l); },
      async guardarPublicacion() {},
      async despublicar() { desp++; },
      async alertarBloqueo() {},
      async guardarPublicador() {},
    };
    const vieja = "https://www.toctoc.com/propiedades/compraparticularsr/departamento/nunoa/depto-x/77";
    const a = { id: "a", url: vieja, edificio: claveEdificio({ comuna: "Ñuñoa", lat: -33.45, lng: -70.6 }) };
    const urls: string[] = [];
    const fuente = (nueva: RespuestaFicha) => async (u: string): Promise<RespuestaFicha> => {
      urls.push(u);
      return u === vieja ? { status: 307, location: "http://www.toctoc.com/venta/departamento/nunoa/o_77", html: null } : nueva;
    };
    // Un chequeo: la vieja (redirige) y la nueva (por https), dos GETs anotados; el año sale del 200.
    const r1 = await leerFicha(a, "clic", alm, fuente({ status: 200, location: null, html: "construido en el año 2004" }), ahora);
    if (!r1.leida || r1.motivo !== "publicado" || r1.gets !== 2 || urls.join() !== `${vieja},https://www.toctoc.com/venta/departamento/nunoa/o_77`) F(`3 · el chequeo no sigue el salto de la ficha vieja a la nueva por https (${urls.join()})`);
    if (anotadas.map((l) => l.motivo).join() !== "redirige,publicado") F("3 · los dos GETs del chequeo no quedan anotados («redirige» y el resultado)");
    if (!r1.leida || r1.anio !== 2004 || cerradas[0]?.anio !== 2004 || cerradas[0]?.edificio !== a.edificio) F("3 · el chequeo no trae el año de la ficha nueva, o no lo cierra con su edificio (para compartirlo)");
    // La nueva da 404: la baja.
    const r2 = await leerFicha({ ...a, id: "b" }, "guia", alm, fuente({ status: 404, location: null, html: null }), ahora);
    if (!r2.leida || r2.motivo !== "despublicado" || desp !== 1) F("3 · la ficha nueva «no disponible» (404) no se lee como despublicado");
    // Una ficha nueva que vuelve a redirigir no se sigue.
    urls.length = 0;
    const r3 = await leerFicha({ ...a, id: "c" }, "guia", alm, fuente({ status: 307, location: "/venta/departamento/nunoa/o_78", html: null }), ahora);
    if (urls.length !== 2 || !r3.leida || r3.motivo !== "error") F("3 · se sigue más de un salto");
    // Sin reintentos.
    let intentos = 0;
    const r4 = await leerFicha({ ...a, id: "d" }, "guia", alm, async () => { intentos++; throw new Error("503"); }, ahora);
    if (intentos !== 1 || !r4.leida || r4.motivo !== "error") F("3 · una ficha que falla se reintenta o rompe la guía");
    // El tope se mira antes de cada GET, también antes del salto.
    urls.length = 0;
    enLaHora = TOPE_FICHAS_POR_HORA;
    const r5 = await leerFicha({ ...a, id: "e" }, "guia", alm, fuente({ status: 200, location: null, html: "x" }), ahora);
    if (r5.leida || urls.length !== 0) F("3 · con la hora llena se sale igual a la fuente (tope global)");
    enLaHora = TOPE_FICHAS_POR_HORA - 1;
    const r6 = await leerFicha({ ...a, id: "f" }, "guia", alm, fuente({ status: 200, location: null, html: "x" }), ahora);
    if (r6.leida || urls.length !== 1 || r6.gets !== 1) F("3 · el salto a la ficha nueva se da sin cupo en la hora");
    enLaHora = 0;
    const r7 = await leerFicha({ ...a, id: "g", url: null }, "guia", alm, fuente({ status: 200, location: null, html: "x" }), ahora);
    if (r7.leida || urls.length !== 1) F("3 · un aviso sin ficha sale a la fuente");
  }
  const srv = sinComentarios(leer("src/lib/guia/ficha-servidor.ts"));
  if ((srv.match(/\bfetch\(/g) ?? []).length !== 1 || !/redirect: "manual",/.test(srv) || !/dispatcher: proxyDispatcher,/.test(srv) || !/signal: AbortSignal\.timeout\(TIMEOUT_FICHA_MS\)/.test(srv) || /\bfor\s*\(|\bwhile\s*\(|reintent/i.test(srv)) F("3 · la bajada de la ficha no es UN pedido por el proxy, sin seguir redirecciones y con tiempo máximo");
  if (!/from\("lecturas_ficha"\)\.select\("id", \{ count: "exact", head: true \}\)\.gte\("leido_at", desde\)/.test(srv)) F("3 · el tope por hora no cuenta todas las lecturas (bitácora lecturas_ficha)");
  // «Ver este depto» tiene dos puertas desde el 14-oct-2026: la de renta larga (la guía y el semanal) y la de renta corta
  // del semanal (/api/semanal/analizar-str), con la misma red: la ficha releída antes de medir y de cobrar.
  const ANALIZAR_ESTE = ["src/app/api/lo-que-sigue/guia/analizar/route.ts", "src/app/api/semanal/analizar-str/route.ts"];
  for (const f of archivosSrc()) {
    if (f.startsWith("src/lib/guia/")) continue;
    const s = sinComentarios(leer(f));
    // ⚠ ACTA (12-nov-2026, goal «quién publica cada aviso», decisión de Fabrizio) · LA EXCEPCIÓN DEL RELLENO: el relleno de
    // publicadores (src/lib/publicadores/relleno-servidor.ts) entra a la ficha con `leerFicha`, pero POR DECODO y con su
    // propio tope (200 fichas por hora) y su propia bitácora (`lecturas_relleno`): no sale por la IP de las personas ni gasta
    // su cupo de 30. Es el único cron que entra; lo fija este bloque y el tier PUBLICADORES §4. Antes la regla era «ningún
    // cron ni backfill entra»: se reescribe con su excepción, no se afloja.
    const RELLENO = "src/lib/publicadores/relleno-servidor.ts";
    // ⚠ ACTA (18-nov-2026, Invierte con Franco entrega 2, aprobado por Fabrizio) · LA EXCEPCIÓN DEL CARRIL DE INVIERTE: las
    // lecturas del flujo nuevo (al elegir, al abrir lo no preparado y la relectura de la mañana) entran a la ficha con `leerFicha`
    // por la bajada de las personas, pero con SU tope (60 pedidos por hora), SU bitácora (`lecturas_invierte`), su memoria de
    // 24 horas y su fusible (src/lib/invierte-v2/carril.ts): no gastan el cupo de 30 del mapa. Lo fija este bloque y el tier
    // INVIERTE-V2-E2 §8. Se reescribe con su excepción, no se afloja.
    const CARRIL = "src/lib/invierte-v2/carril-servidor.ts";
    // ⚠ ACTA (20-nov-2026, decisión de Fabrizio): el carril lee también al firmar (el depto elegido, en segundo plano) y al mostrarse el resultado
    // (desde la ruta de «Lo que ve Franco», los deptos sin la publicación leída), siempre por chequearPublicacionInvierte —su tope,
    // su bitácora, su memoria y su fusible—. Solo estos archivos lo llaman; cualquier otro es una puerta nueva a la ficha.
    // ⚠ ACTA (04-dic-2026, las dos puertas de un depto): la firma desde la conversación (firmar-depto) es la misma puerta «al firmar», con el
    // mismo origen «firma» y por chequearPublicacionInvierte —su tope, su bitácora, su memoria y su fusible—.
    // ⚠ ACTA (08-dic-2026, rediseño G de Franco en el depto, archivo aprobado › «Franco revisa el depto en dos momentos: al firmar y al comprar
    // el informe»): la revisión al comprar lee la publicación por el carril de Invierte (origen «abrir», su tope y su bitácora), nunca el cupo
    // del mapa; con su propio tope de 20 revisiones al día (revision-compra.ts).
    const LLAMAN_AL_CARRIL = new Set(["src/lib/franco-conversa/depto/revision-compra-servidor.ts", "src/app/api/lo-que-sigue/guia/analizar/route.ts", "src/lib/invierte-v2/vigilancia-servidor.ts", "src/app/api/invierte-v2/firma/route.ts", "src/app/api/invierte-v2/firmar-depto/route.ts", "src/app/api/invierte-v2/lectura/route.ts"]);
    if (/\bchequearPublicacionInvierte\(/.test(s) && f !== CARRIL && !LLAMAN_AL_CARRIL.has(f)) F(`3 · ${f} lee la ficha por el carril de Invierte sin estar entre sus puertas (firma, resultado, elegir, abrir y la mañana)`);
    if (f === "src/lib/invierte-v2/carril.ts" && !/export type OrigenLectura = "elegir" \| "abrir" \| "noche" \| "firma" \| "resultado";/.test(s)) F("3 · los orígenes del carril no son los cinco de la excepción");
    if (/\bbajarFicha\b|\bleerFicha\(|\bchequearPublicacion\(/.test(s) && !ANALIZAR_ESTE.includes(f) && f !== "src/app/api/lo-que-sigue/quiero-verlo/route.ts" && f !== RELLENO && f !== CARRIL) F(`3 · ${f} entra a la ficha por fuera de la guía, de «Ver este depto», de «Quiero verlo», del relleno por Decodo y del carril de Invierte`);
    // ⚠ ACTA (19-nov-2026, láminas del 19-nov, entregas 2 y 3): el carril además dice su puerta (`puerta: "invierte"`) para guardar las fotos, el texto y
    // la dirección del mismo 200 (detalle-ficha.ts); el tope sigue siendo el suyo.
    if (f === CARRIL && (!/\{ tope: TOPE_CARRIL_POR_HORA(?:, puerta: "invierte")? \}/.test(s) || /lecturas_ficha/.test(s) || /\bchequearPublicacion\(/.test(s))) F("3 · el carril de Invierte entra a la ficha sin su propio tope, con la bitácora de las personas o por el chequeo de la guía");
    if (f === RELLENO && (/\bbajarFicha\b|proxyDispatcher/.test(s) || !/bajarFichaRelleno, new Date\(\), \{ tope: RITMO_RELLENO_POR_HORA \}/.test(s))) F("3 · el relleno entra a la ficha por la bajada de las personas o sin su propio tope");
    // ⚠ ACTA (03-nov-2026, goal «el negociado se comparte con su verdad completa») · la verificación de un negociado compartido
    // (src/lib/explorar/negociado-hoy.ts) arma el informe con `antiguedadDelAviso` SIN LECTURA —`{ leida: false, anio: null }`:
    // la guardada, la del edificio o los años supuestos—, sin entrar a la ficha. La regla es la de la lectura: la antigüedad
    // DE UNA LECTURA de la ficha solo en «Ver este depto»; sin lectura, la de lo guardado, en cualquier lado. Antes el predicado
    // prohibía la llamada entera, que era la forma de la regla y no la regla.
    const conLectura = [...s.matchAll(/antiguedadDelAviso\(([^;]*?)\)/g)].filter((m) => !/,\s*\{ leida: false, anio: null \}\s*$/.test(m[1]));
    if (conLectura.length && !ANALIZAR_ESTE.includes(f)) F(`3 · ${f} lee la antigüedad de la ficha y no es «Ver este depto»`);
  }
  const claude = leer("CLAUDE.md");
  // Acotado al párrafo de la excepción: otras frases de CLAUDE.md nombran el relleno de pasada y satisfarían un predicado suelto.
  const excepcion = claude.split("\n").find((l) => /^\s*- \*\*Segunda excepción \(12-nov-2026, decisión de Fabrizio\): el relleno de publicadores, por Decodo\*\*/.test(l)) ?? "";
  if (!/\*\*va por Decodo\*\* \(`DECODO_RELLENO_URL`/.test(excepcion) || !/\*\*nunca por `PROXY_URL`\*\*/.test(excepcion) || !/\*\*200 fichas por hora\*\*/.test(excepcion) || !/\*\*fusible\*\*/.test(excepcion) || !/`lecturas_relleno`/.test(excepcion) || !/primero los deptos con inscripciones en Invierte con Franco, después los que convienen/.test(excepcion)) F("3 · CLAUDE.md no documenta la excepción del relleno de publicadores por Decodo (su tope, su bitácora y su fusible)");
  if (!/chequeo de publicación de la guía de búsqueda/.test(claude) || !/tope global por hora/.test(claude) || !/sin reintentos/.test(claude) || !/se recuerda 24 horas/.test(claude) || !/25 años supuestos/.test(claude) || !/`TOPE_FICHAS_POR_HORA` = 30/.test(claude)) F("3 · CLAUDE.md no documenta el chequeo de publicación, sus resguardos, el tope y los 25 años supuestos");

  // ── 4 · el crédito, una sola vez ────────────────────────────────────────────
  {
    type Fila = { analysisId: string | null; cobrado: boolean; mode: string | null; t: number };
    let reloj = 0;
    let fila: Fila | null = null;
    let cobros = 0, creados = 0, devueltos = 0, fallarCrear = false, sinCredito = false;
    const piezas = (): PiezasAnalizar => ({
      async reclamar(): Promise<Reclamo> {
        await Promise.resolve();
        if (!fila) { fila = { analysisId: null, cobrado: false, mode: null, t: reloj }; return { nueva: true }; }
        return { nueva: false, analysisId: fila.analysisId, cobrado: fila.cobrado, chargeMode: fila.mode, reclamadoHaceMs: reloj - fila.t };
      },
      async retomar() { if (!fila || fila.analysisId) return false; fila.t = reloj; return true; },
      async cobrar() { await Promise.resolve(); if (sinCredito) return { ok: false, status: 403, error: "sin-creditos" }; cobros++; return { ok: true, mode: "paid", devolucion: { tipo: "lote", loteId: `lote-${cobros}` } }; },
      async marcarCobrado(mode) { if (fila) { fila.cobrado = true; fila.mode = mode; } },
      async crear() { await Promise.resolve(); if (fallarCrear) throw new Error("insert"); creados++; return { id: `inf-${creados}` }; },
      async marcarCreado(id) { if (fila) fila.analysisId = id; },
      async devolver() { devueltos++; },
      async soltar() { if (fila && !fila.analysisId) fila = null; },
    });
    const [x, y] = await Promise.all([analizarUnaVez(piezas()), analizarUnaVez(piezas())]);
    if (cobros !== 1 || creados !== 1) F(`4 · doble clic: ${cobros} cobros y ${creados} informes (debe ser 1 y 1)`);
    if (![x.estado, y.estado].includes("creado") || ![x.estado, y.estado].some((e) => e === "en-curso" || e === "ya-creado")) F("4 · el segundo clic no espera ni devuelve el mismo informe");
    const z = await analizarUnaVez(piezas());
    if (z.estado !== "ya-creado" || cobros !== 1) F("4 · volver a tocar un aviso ya analizado cobra otra vez");
    // ⚠ ACTA (04-nov-2026, decisión de Fabrizio, auditoría de promesas parte 1) · «nunca queda un crédito gastado sin
    // informe». Antes una falla a mitad dejaba el crédito cobrado y la fila tomada, y solo el reintento pasado el reclamo
    // vigente creaba sin volver a cobrar: si la persona no reintentaba, el crédito se perdía. Ahora la falla DEVUELVE el
    // crédito en el acto y suelta la fila; el reintento empieza de cero y cobra una vez. Neto: un informe, un crédito. El
    // predicado viejo exigía «en-curso» y un solo cobro: se reescribe, no se afloja (DATOS-Y-PLATA §3 lo verifica en rojo).
    fila = null; cobros = 0; creados = 0; devueltos = 0; fallarCrear = true;
    const w0 = await analizarUnaVez(piezas());
    fallarCrear = false;
    if (w0.estado !== "fallo" || devueltos !== 1 || fila !== null) F(`4 · una falla a mitad no devuelve el crédito (${devueltos}) o deja la fila tomada`);
    const w1 = await analizarUnaVez(piezas());
    if (w1.estado !== "creado" || cobros - devueltos !== 1 || creados !== 1) F(`4 · después de una falla el reintento no crea el informe o el neto no es un crédito (cobros ${cobros}, devueltos ${devueltos})`);
    // la fila vieja de una solicitud cortada a mitad (cobrada sin informe): el reintento la retoma sin volver a cobrar
    fila = { analysisId: null, cobrado: true, mode: "paid", t: reloj }; cobros = 0; creados = 0; devueltos = 0;
    reloj += RECLAMO_VIGENTE_MS + 1;
    const w2 = await analizarUnaVez(piezas());
    if (w2.estado !== "creado" || cobros !== 0 || creados !== 1) F(`4 · la fila cobrada de una solicitud cortada se vuelve a cobrar (cobros ${cobros}) o no crea el informe`);
    // sin crédito: no queda nada cobrado ni la fila tomada
    fila = null; cobros = 0; creados = 0; sinCredito = true;
    const s1 = await analizarUnaVez(piezas());
    sinCredito = false;
    const s2 = await analizarUnaVez(piezas());
    if (s1.estado !== "sin-cobro" || s2.estado !== "creado" || cobros !== 1) F("4 · sin análisis disponibles la fila queda tomada y bloquea el siguiente intento");
  }
  const ruta = sinComentarios(leer("src/app/api/lo-que-sigue/guia/analizar/route.ts"));
  if (!/const r = await analizarAvisoDeGuia\(\{/.test(ruta) || /analizarUnaVez\(/.test(ruta) || !/return \{ ok: true, piezas: \{\s*async reclamar\(\)/.test(ruta) || (ruta.match(/ensureCreditCharged\(/g) ?? []).length !== 1 || /chargeAnalysisCredit/.test(ruta)) F("4 · «Ver este depto» cobra por fuera del candado (analizarUnaVez)");
  if (!/primary key \(user_id, aviso_id\)/.test(leer("supabase/migrations/20260930_guia_busqueda.sql"))) F("4 · guia_analisis no tiene la clave persona + aviso");
  if (!/if \(error\.code !== "23505"\) throw/.test(ruta)) F("4 · el reclamo no distingue «ya existe» de un error real");
  if (!/const \{ data: \{ user \} \} = await supabase\.auth\.getUser\(\);\s*if \(!user\) return NextResponse\.json\(\{ error: "sin-sesion" \}, \{ status: 401 \}\);/.test(ruta) || !/o\.userId !== user\.id/.test(ruta)) F("4 · «Ver este depto» corre sin sesión o sobre la guía de otro");

  // ── 5 · el orden: plazo antes que pie; solo los que convienen ───────────────
  const txt = (cs: Combinacion[]) => cs.map((c) => `${c.piePct}/${c.plazoAnios}`).join(" ");
  const casosCombo: Array<[number, number, string]> = [
    [15, 25, "15/25 15/30 20/30 25/30 30/30"],
    [20, 20, "20/20 20/30 25/30 30/30"],
    [10, 30, "10/30 15/30 20/30 25/30"],
    [5, 20, "5/20 5/30 10/30 15/30 20/30"],
    [30, 25, "30/25 30/30"],
  ];
  for (const [pie, plazo, debe] of casosCombo) if (txt(combinacionesGuia({ piePct: pie, plazoAnios: plazo })) !== debe) F(`5 · con pie ${pie}% y ${plazo} años se prueba «${txt(combinacionesGuia({ piePct: pie, plazoAnios: plazo }))}», no «${debe}»`);
  {
    const cand = [
      { avisoId: "c1", distanciaM: 300 }, { avisoId: "c2", distanciaM: 700 }, { avisoId: "c3", distanciaM: 900 },
      { avisoId: "c4", distanciaM: 1500 }, { avisoId: "c5", distanciaM: 2500 },
    ];
    const ev = (v: string, s: number): Evaluado => ({ veredicto: v, score: s, flujo: 0 });
    // Conviene con más plazo O con más pie a igual plazo: tiene que ganar el plazo.
    const todos = async (): Promise<EstadoPublicacion> => "publicado";
    const r = await elegirGuia(cand, combinacionesGuia({ piePct: 15, plazoAnios: 25 }), async (c, combo) =>
      combo.plazoAnios === 30 || combo.piePct >= 20 ? ev("COMPRAR", 60 + Number(c.avisoId[1])) : ev("AJUSTA SUPUESTOS", 50), todos);
    if (r.estado !== "ajustada" || r.combinacion?.piePct !== 15 || r.combinacion?.plazoAnios !== 30) F("5 · con ninguno a su combinación no prueba primero más plazo");
    if (r.items.length !== TOPE_GUIA || r.radioM !== 1000 || r.items.map((i) => i.c.avisoId).join() !== "c3,c2,c1") F("5 · no son los tres del radio más chico ordenados por puntaje");
    const n = await elegirGuia(cand, combinacionesGuia({ piePct: 20, plazoAnios: 30 }), async () => ev("AJUSTA SUPUESTOS", 69), todos);
    if (n.estado !== "ninguno" || n.items.length !== 0) F("5 · sin ninguno que convenga se muestran igual (debe ser «ninguno», sin lista)");
    const m = await elegirGuia(cand, [{ piePct: 20, plazoAnios: 30 }], async (c) => (c.avisoId === "c5" ? ev("COMPRAR", 70) : ev("AJUSTA SUPUESTOS", 90)), todos);
    if (m.estado !== "normal" || m.items.length !== 1 || m.radioM !== 3000 || m.items[0].ev.veredicto !== "COMPRAR") F("5 · entran los que no convienen, o no se amplía el radio hasta encontrar");
  }
  // ── 6 · sin espera ──────────────────────────────────────────────────────────
  const evalGuia = (srvGuia.match(/const evaluar = async \(c: CandidatoGuia, combo: Combinacion\)[\s\S]*?\n  \};/) ?? [""])[0];
  if (!/const s = sondaConPatch\(body as never, cfg\.uf, mediana as never, asOf, \{\}\);/.test(evalGuia) || /runAnalysis\(/.test(srvGuia)) F("6 · la guía corre el motor entero por candidato (debe ser la sonda)");
  if (!/let mediana = c\.medianaComuna;\s*if \(mediana == null\) \{/.test(evalGuia)) F("6 · la guía pide la mediana en vivo aunque esté guardada en la fila evaluada");
  const evalAviso = sinComentarios(leer("src/lib/avisos/evaluar-aviso.ts"));
  // 01-oct-2026: el body sin methodologyVersion corría el modelo de costos viejo (Comprar 73 en la guía, 82 en el
  // informe). Una sola puerta, payloadDeAviso, y nadie de la guía ni de la evaluación llama buildLtrPayload pelado.
  if (!/body\.methodologyVersion = METHODOLOGY_VERSION_ACTUAL;/.test((evalAviso.match(/export function payloadDeAviso[\s\S]*?\n\}/) ?? [""])[0])) F("6 · el body del aviso no lleva methodologyVersion (el motor corre el modelo de costos viejo)");
  for (const f of ["src/lib/avisos/evaluar-aviso.ts", "src/lib/guia/guia-servidor.ts", "src/lib/guia/analizar-servidor.ts"]) {
    const s = sinComentarios(leer(f)).replace(/export function payloadDeAviso[\s\S]*?\n\}/, "");
    if (/buildLtrPayload\(/.test(s)) F(`6 · ${f} arma el body del aviso sin payloadDeAviso (sin methodologyVersion)`);
  }
  if (!/out\.mediana_comuna = mediana \?\? null;/.test(evalAviso) || !/ae\.mediana_comuna/.test(leer("supabase/migrations/20261001_guia_publicados.sql"))) F("6 · la evaluación no guarda la mediana comunal (o la RPC no la devuelve)");
  const apiGuia = sinComentarios(leer("src/app/api/lo-que-sigue/guia/route.ts"));
  if (!/const guardada = await guiaGuardada\(admin, a\);\s*const r = guardada \?\? \(await calcularYGuardarGuia\(admin, a\)\);/.test(apiGuia)) F("6 · la pantalla no lee la guía guardada antes de calcularla");
  // ⚠ ACTA (04-nov-2026, auditoría de promesas parte 1) · el pack se acredita en lib/pagos/acreditar-pago.ts (la comparten
  // confirm y el reconciliador diario): la guía se calcula ahí, y confirm la llama. Verificado en ROJO (acta de DATOS-Y-PLATA).
  const confirm = sinComentarios(leer("src/app/api/payments/confirm/route.ts"));
  const acreditarPago = sinComentarios(leer("src/lib/pagos/acreditar-pago.ts"));
  if (!/acreditado = await acreditarPagoUnico\(supabase, payment, \{ companionStrId \}\);/.test(confirm) || !/if \(hayGuia\(modalidadDeTipo\(filaPack\?\.tipo_analisis as string \| null\)\)\) \{\s*waitUntil\(calcularYGuardarGuia\(supabase, analysisId\)/.test(acreditarPago)) F("6 · la guía no se calcula al confirmarse el pago del pack (o se calcula para renta corta)");

  // ── 7 · después de pagar, una idea ──────────────────────────────────────────
  if (/DESPUES_DE_PAGAR|fraseVeredicto|lqs-mat|lqs-btn|<DespuesDePagar\b/.test(gb)) F("7 · la guía vuelve a traer el bloque de color o la frase por veredicto");
  if (!/\{packPagado && \(\s*hayGuia\(packPagado\.modalidad\) \? \(\s*<GuiaBusqueda[\s\S]{0,320}?sinGuia=\{<DespuesDePagar [^>]*\/>\}\s*\/>\s*\) : \(\s*<DespuesDePagar /.test(ret)) F("7 · después de pagar se ven la guía y el bloque de color a la vez (con guía, solo la guía)");
  if (!/\{GUIA\.otroDepto\}\{" "\}\s*<EnlaceCarga href=\{conSesion \? precarga : `\/registro\?next=\$\{encodeURIComponent\(precarga\)\}`\}/.test(gb)) F("7 · falta la línea «¿Tienes otro depto en mente? Analízalo con tus números ya cargados» al wizard precargado");
  // ⚠ ACTA (13-oct-2026) · con el estado de la casa entero (`estado`, para el aviso antes de gastar), la frase sale de él;
  // sin él, del número de siempre.
  // ⚠ ACTA (16-oct-2026, goal «la puerta B») · con un regalo que se gasta primero, «usa tu crédito de regalo».
  if (!/\{usaUno && <span className="guia-cr">· \{usaUno\}<\/span>\}/.test(gb) || !/const usaUno = estado \? \(estado\.tipo === "con" \? \(estado\.proximoRegalo \? "usa tu crédito de regalo" : GUIA_SALDO\.usaUno\(estado\.n\)\) : estado\.tipo === "regalo" \? "usa tu crédito de regalo" : null\) : GUIA_SALDO\.usaUno\(saldo\);/.test(gb)) F("7 · la tarjeta no dice «Ver este depto · usa 1 de tus N» con el saldo real");
  if (!/capturarLqs\(posthog, EVENTOS_LQS\.postPagoVisto, \{ analysisId, veredicto, modalidad: "ltr" \}/.test(gb)) F("7 · la pantalla de después de pagar dejó de medir post_pago_visto");
  const cssGuia = leer("src/components/guia/guia.css");
  const cssTarjetas = cssGuia.slice(0, cssGuia.indexOf("/* ── el informe que sale de un aviso"));
  if (!cssTarjetas || /font-mono|monospace|text-transform:\s*uppercase|letter-spacing:\s*0\.0[5-9]em/.test(cssTarjetas) || !/\.guia \{[^}]*font-family: var\(--font-ui\), "Inter"/.test(cssTarjetas)) F("7 · las tarjetas vuelven al mono o a las mayúsculas (deben ir en Inter)");
  // El modal de confirmación del wizard (01-oct-2026): «El primero va por cuenta de Franco.», sin «sin crear cuenta».
  const resumenW = sinComentarios(leer("src/components/formulario-v4/screenResumen.tsx"));
  if (!/\? "El primero va por cuenta de Franco\."/.test(resumenW) || /sin crear cuenta/.test(resumenW)) F("7 · el modal de confirmación no dice «El primero va por cuenta de Franco.» (o vuelve «sin crear cuenta»)");
  // ── 8 · el código en la tarjeta ─────────────────────────────────────────────
  if (/router\.push\(`\/registro/.test(gb)) F("8 · quien pagó sin cuenta sale de la pantalla a registrarse");
  // ⚠ ACTA (03-nov-2026, «el informe en camino» en la guía, tier INFORME-EN-CAMINO) · con la sesión vencida al analizar, el pop-up (que ya
  // estaba en «Generando…») se cierra y la tarjeta pide el código: no queda el pop-up generando sin nada que generar.
  if (!/if \(!sesion\) \{ setError\(null\); setRegistrando\(it\.avisoId\); return; \}/.test(gb) || !/if \(res\.status === 401\) \{ setInforme\(null\); setConfirmar\(null\); setConSesion\(false\); setGenerando\(null\); setRegistrando\(it\.avisoId\); break; \}/.test(gb)) F("8 · sin sesión «Ver este depto» no pide el código en la tarjeta");
  // ⚠ ACTA (13-oct-2026, decisión de Fabrizio) · al entrar con el código sale el aviso antes de gastar de ESA tarjeta, y
  // su «Analizar» genera el informe (CORREOS-RECORRIDO §5). Antes generaba de una.
  if (!/\{registrando === it\.avisoId \? \(\s*<RegistroEnTarjeta ctx=\{ctx\} next=\{[^}]*\}[^>]*alEntrar=\{\(\) => \{ setConSesion\(true\); setRegistrando\(null\); setConfirmar\(\{ it, sin: false \}\); \}\} \/>/.test(gb)
    // ⚠ ACTA (03-nov-2026, «el informe en camino» en la guía) · su «Analizar» ya no cierra el aviso: lo deja en «Generando…» (tier
    // INFORME-EN-CAMINO §1).
    || !/alAnalizar=\{\(\) => void analizar\(confirmar\.it, true\)\}/.test(gb)) F("8 · al entrar con el código no se ofrece analizar esa tarjeta");
  const regT = sinComentarios(leer("src/components/guia/RegistroEnTarjeta.tsx"));
  if (!/signInWithOtp\(\{\s*email: c,/.test(regT) || !/verifyOtp\(\{ email: enviado, token: t, type: "email" \}\)/.test(regT) || !/await reclamarAnalisisAnonimos\(posthog, "register", \{ porCodigo: true, puerta: \{ puerta: "A", detalle: "guia" \} \}\);[\s\S]{0,260}?EVENTOS_LQS\.registroCompletado[\s\S]{0,120}?alEntrar\(\);/.test(regT)) F("8 · el registro de la tarjeta no es el registro en un paso (código, reclamo y evento antes de generar)");
  if (/router\.|window\.location\.(href|assign)/.test(regT)) F("8 · el registro de la tarjeta navega fuera de la pantalla");


  // ── 9 · solo publicados; un despublicado no cobra ───────────────────────────
  {
    // 9a · la guía nunca muestra un aviso sin chequear, y chequea de a uno hasta juntar tres.
    const cand = ["a", "b", "c", "d", "e", "f"].map((id, k) => ({ avisoId: id, distanciaM: 100 + k * 50 }));
    const pub: Record<string, EstadoPublicacion> = { a: "publicado", b: "despublicado", c: "sin-chequeo", d: "publicado", e: "publicado", f: "publicado" };
    const llamados: string[] = [];
    const g = await elegirGuia(cand, [{ piePct: 20, plazoAnios: 30 }], async (c) => ({ veredicto: "COMPRAR", score: 90 - "abcdef".indexOf(c.avisoId), flujo: 0 }),
      async (c) => { llamados.push(c.avisoId); return pub[c.avisoId]; });
    if (g.items.some((it) => pub[it.c.avisoId] !== "publicado")) F("9 · la guía muestra un aviso despublicado o sin chequear");
    if (g.items.map((it) => it.c.avisoId).join() !== "a,d,e") F(`9 · la guía no son los tres mejores publicados en orden (${g.items.map((it) => it.c.avisoId).join()})`);
    if (llamados.join() !== "a,b,c,d,e") F(`9 · la guía no chequea de a uno, en orden, parando al tercero publicado (chequeó ${llamados.join()})`);
    if (g.sinChequeo !== 1) F("9 · la guía no cuenta los que no pudo chequear");
    const nada = await elegirGuia(cand, [{ piePct: 20, plazoAnios: 30 }], async () => ({ veredicto: "COMPRAR", score: 80, flujo: 0 }), async () => { throw new Error("sin red"); });
    if (nada.items.length !== 0 || nada.estado !== "ninguno" || nada.sinChequeo !== cand.length) F("9 · sin poder chequear, la guía muestra igual");
    const srvG = sinComentarios(leer("src/lib/guia/guia-servidor.ts"));
    if (!/elegirGuia\(candidatos, combinacionesGuia\([^)]*\), evaluar, publicado\)/.test(srvG)) F("9 · la guía del servidor se arma sin el chequeo de publicación");
    if (!/\{ sinLeer: bloqueada \|\| lecturas >= MAX_LECTURAS_GUIA \}/.test(srvG) || !/lecturas \+= r\.lectura\?\.gets \?\? 0;/.test(srvG)) F("9 · la guía lee fichas sin presupuesto (o sigue leyendo después de un bloqueo)");
    if (!/if \(g\.estado === "ninguno" && g\.sinChequeo > 0\) return \{ disponible: false \};/.test(srvG)) F("9 · sin ninguno chequeado, la guía dice «ninguno conviene» en vez de caer a la pantalla de siempre");
    const guardadaFn = (srvG.match(/export async function guiaGuardada[\s\S]*?\n\}/) ?? [""])[0];
    if (!/from\("publicacion_avisos"\)\.select\("aviso_id"\)\.in\("aviso_id", ids\)\.eq\("estado", "despublicado"\);\s*if \(error \|\| \(idas\?\.length \?\? 0\) > 0\) return null;/.test(guardadaFn)) F("9 · la guía guardada sigue mostrando un aviso que se despublicó después");
    if (!/and not exists \(select 1 from publicacion_avisos pd where pd\.aviso_id = sp\.id and pd\.estado = 'despublicado'\)/.test(leer("supabase/migrations/20261001_guia_publicados.sql"))) F("9 · los candidatos traen despublicados");

    // 9a · la memoria de 24 horas y lo que se hace con cada motivo.
    const ahora9 = new Date("2026-10-01T12:00:00Z");
    let mem: { estado: "publicado" | "despublicado"; chequeadoAt: Date } | null = null;
    let pedidos = 0, desp = 0, alertas = 0, guardadas = 0;
    const alm: AlmacenPublicacion = {
      async publicacion() { return mem; },
      async lecturasUltimaHora() { return 0; },
      async anotar() {},
      async cerrar() {},
      async guardarPublicacion() { guardadas++; },
      async despublicar() { desp++; },
      async alertarBloqueo() { alertas++; },
      async guardarPublicador() {},
    };
    const av = { id: "x", url: "https://www.toctoc.com/propiedades/venta/departamento/nunoa/y/1", edificio: "e" };
    const resp = (r: RespuestaFicha) => async () => { pedidos++; return r; };
    const ok200 = resp({ status: 200, location: null, html: "<h1>x</h1>" });
    mem = { estado: "publicado", chequeadoAt: new Date(ahora9.getTime() - 60 * 60 * 1000) };
    const m1 = await chequearPublicacion(av, "guia", alm, ok200, { ahora: ahora9 });
    if (m1.estado !== "publicado" || pedidos !== 0) F("9 · un aviso chequeado hace una hora se vuelve a leer (se recuerda 24 horas)");
    mem = { estado: "publicado", chequeadoAt: new Date(ahora9.getTime() - MEMORIA_PUBLICACION_MS - 1) };
    await chequearPublicacion(av, "guia", alm, ok200, { ahora: ahora9 });
    if (pedidos !== 1) F("9 · un chequeo de hace más de 24 horas se da por bueno");
    mem = { estado: "publicado", chequeadoAt: ahora9 };
    await chequearPublicacion(av, "clic", alm, ok200, { forzar: true, ahora: ahora9 });
    if (pedidos !== 2) F("9 · «Ver este depto» no vuelve a chequear la ficha");
    mem = null;
    const m4 = await chequearPublicacion(av, "guia", alm, ok200, { sinLeer: true, ahora: ahora9 });
    if (m4.estado !== "sin-chequeo" || pedidos !== 2) F("9 · sin presupuesto se lee igual, o un aviso sin chequear se da por publicado");
    const guardadasAntes = guardadas;
    const m5 = await chequearPublicacion(av, "guia", alm, async (u) => { pedidos++; return /b_1$/.test(u) ? { status: 404, location: null, html: null } : { status: 307, location: "/venta/departamento/nunoa/b_1", html: null }; }, { ahora: ahora9 });
    if (m5.estado !== "despublicado" || desp !== 1 || guardadas !== guardadasAntes + 1 || alertas !== 0) F("9 · un despublicado no queda marcado, no sale de avisos_evaluados, o alerta");
    mem = { estado: "despublicado", chequeadoAt: new Date(ahora9.getTime() - 3 * MEMORIA_PUBLICACION_MS) };
    const m6 = await chequearPublicacion(av, "clic", alm, ok200, { forzar: true, ahora: ahora9 });
    if (m6.estado !== "despublicado" || pedidos !== 4) F("9 · un despublicado marcado se vuelve a leer o vuelve a la guía");
    mem = null;
    const m7 = await chequearPublicacion(av, "guia", alm, resp({ status: 403, location: null, html: null }), { ahora: ahora9 });
    if (m7.estado !== "sin-chequeo" || alertas !== 1) F("9 · un bloqueo no alerta, o el aviso bloqueado se da por publicado");
    if (sinDespublicados([{ id: "x" }, { id: "y" }], new Set(["x"])).map((a) => a.id).join() !== "y") F("9 · el cron vuelve a evaluar los despublicados");
    const cron = sinComentarios(leer("src/app/api/cron/evaluar-avisos/route.ts"));
    // ⚠ ACTA (25-nov-2026, Fabrizio: «primero se sacan los despublicados y después los repetidos») · el cron elige con evaluablesDeLaNoche, que saca los despublicados antes que los repetidos.
    // ⚠ ACTA (03-dic-2026, tier AVISOS §5c) · la misma llamada lleva además la UF del día del listado (`ufDelDia`), que los evaluables
    // usan para el precio en UF; los despublicados salen igual, antes que los repetidos.
    if (!/const evaluables = evaluablesDeLaNoche\(filas, cfg\.uf, new Set\(despublicados\.map\(\(d\) => d\.aviso_id\)\), ufDelDia\);/.test(cron) || !/return avisosEvaluables\(sinDespublicados\(filas, despublicados\), uf, ufDelDia\);/.test(sinComentarios(leer("src/lib/avisos/depurar.ts")))) F("9 · el cron de evaluación no deja fuera a los despublicados");
  }
  {
    // 9b · un despublicado nunca descuenta crédito.
    let cobros = 0, reclamos = 0, preparados = 0, avisos = 0;
    const piezas: PiezasAnalizar = {
      async reclamar() { reclamos++; return { nueva: true }; },
      async retomar() { return false; },
      async cobrar() { cobros++; return { ok: true, mode: "paid", devolucion: { tipo: "nada" } }; },
      async marcarCobrado() {},
      async crear() { return { id: "inf" }; },
      async marcarCreado() {},
      async devolver() {},
      async soltar() {},
    };
    const correr = (e: EstadoPublicacion) => analizarAvisoDeGuia({
      async chequear() { return e; },
      async alDespublicar() { avisos++; },
      async preparar() { preparados++; return { ok: true, piezas }; },
    });
    const d = await correr("despublicado");
    if (d.estado !== "despublicado" || cobros !== 0 || reclamos !== 0 || preparados !== 0 || avisos !== 1) F(`9 · un aviso despublicado descuenta crédito o se prepara (cobros ${cobros}, reclamos ${reclamos})`);
    const p = await correr("publicado");
    if (p.estado !== "creado" || cobros !== 1) F("9 · un aviso publicado no se analiza");
    const ruta9 = sinComentarios(leer("src/app/api/lo-que-sigue/guia/analizar/route.ts"));
    if (!/chequearPublicacion\(ficha, "clic", almacenPublicacion\(admin\), bajarFicha, \{ forzar: true \}\)/.test(ruta9)) F("9 · «Ver este depto» no relee la ficha antes de cobrar");
    // ⚠ ACTA (15-oct-2026) · la respuesta sale por `salir`, que le suma el espejo de AnalizarEste (tier MEDICION-META).
    // ⚠ ACTA (16-oct-2026, goal «la puerta B») · sin informe de origen (origen sintético) no hay guía guardada que rearmar.
    if (!/if \(r\.estado === "despublicado"\) return salir\(NextResponse\.json\(\{ error: "despublicado" \}, \{ status: 410 \}\)\);/.test(ruta9) || !/if \(origen\.analysisId\) await admin\.from\("guias_calculadas"\)\.delete\(\)\.eq\("analysis_id", origen\.analysisId\)/.test(ruta9)) F("9 · un despublicado al clic no responde 410 o no obliga a rearmar la guía");
    if (GUIA.despublicado !== "Este aviso ya no está publicado.") F("9 · la tarjeta no dice «Este aviso ya no está publicado.»");
    // ⚠ ACTA (03-nov-2026, «el informe en camino» en la guía, tier INFORME-EN-CAMINO §4) · el despublicado lo dice primero el pop-up
    // («Este depto se dio de baja recién. No se usó ningún crédito.»); al cerrarlo, la tarjeta lo dice y la guía se rearma sin él.
    const cierraGuia = gb.slice(Math.max(0, gb.indexOf("function cerrarInforme(")), gb.indexOf("function reintentarInforme("));
    if (!/if \(res\.status === 410 && d\.error === "despublicado"\) \{ fallar\("despublicado"\); break; \}/.test(gb) || !/const despublicado = informe\?\.paso === "fallo" && informe\.motivo === "despublicado";/.test(cierraGuia) || !/if \(despublicado && it\) \{ setError\(\{ avisoId: it\.avisoId, texto: GUIA\.despublicado \}\); void reemplazar\(\); \}/.test(cierraGuia)) F("9 · la tarjeta no dice que el aviso se despublicó, o la guía no lo reemplaza");
  }
  {
    // 9c · el panel: un bloqueo es rojo; un despublicado, no.
    const base = (p: Partial<LecturasFicha["porMotivo"]>): LecturasFicha => ({ total: 1, porMotivo: { redirige: 0, publicado: 0, despublicado: 0, bloqueo: 0, error: 0, tiempo: 0, ...p }, ultimoBloqueo: null, falla: false });
    if (pastillaFichas(base({ bloqueo: 1 })).estado !== "error") F("9 · un bloqueo no pone roja la pastilla de fichas");
    if (pastillaFichas(base({ redirige: 5, despublicado: 3, publicado: 2 })).estado !== "ok") F("9 · un despublicado cambia el color de la pastilla");
    if (!/label: "Fichas \(24 h\)",\s*\.\.\.pastillaFichas\(lecturasFicha\),/.test(sinComentarios(leer("src/app/admin/operacion/page.tsx")))) F("9 · el panel de operación no muestra las lecturas de ficha");
    // ⚠ ACTA (15-oct-2026) · un bloqueo ya no manda correo en el acto: queda en lecturas_ficha y en el panel, y la
    // vigilancia avisa solo si pasa un día sin una lectura buena (tier ALERTAS-CRONS §6).
    const fs9 = sinComentarios(leer("src/lib/guia/ficha-servidor.ts"));
    if (!/async alertarBloqueo\(l\) \{\s*console\.warn\(/.test(fs9) || /alertarUnaVezAlDia|avisar\(|sendAlerta|correoDeAlertas/.test(fs9)) F("9 · el bloqueo manda correo en el acto (o no queda en el log)");
  }


  // ── 10 · «Quiero verlo» automático (01-oct-2026) ───────────────────────────
  {
    // El correo sale UNA vez por interés, nunca para un aviso despublicado ni sin chequear.
    type Fila = { enviado: boolean; despublicado: boolean };
    let fila: Fila = { enviado: false, despublicado: false };
    let correos = 0, fallar = false;
    const piezas = (estado: EstadoPublicacion): PiezasQuieroVerlo => ({
      async yaEnviado() { await Promise.resolve(); return fila.enviado; },
      async chequear() { await Promise.resolve(); return estado; },
      async marcarDespublicado() { fila.despublicado = true; },
      async reclamar() { await Promise.resolve(); if (fila.enviado) return false; fila.enviado = true; return true; },
      async enviar() { await Promise.resolve(); if (fallar) return false; correos++; return true; },
      async soltar() { fila.enviado = false; },
    });
    const [a, b] = await Promise.all([mandarAvisoUnaVez(piezas("publicado")), mandarAvisoUnaVez(piezas("publicado"))]);
    const c = await mandarAvisoUnaVez(piezas("publicado"));
    if (correos !== 1 || ![a, b].includes("enviado") || c !== "ya-enviado") F(`10 · el correo del aviso sale más de una vez por interés (${correos} correos)`);
    fila = { enviado: false, despublicado: false }; correos = 0;
    const d = await mandarAvisoUnaVez(piezas("despublicado"));
    if (d !== "despublicado" || correos !== 0 || !fila.despublicado || fila.enviado) F("10 · sale el correo de un aviso despublicado (o no queda anotado)");
    const e = await mandarAvisoUnaVez(piezas("sin-chequeo"));
    if (e !== "sin-chequeo" || correos !== 0) F("10 · sale el correo de un aviso que no se pudo chequear");
    fila = { enviado: false, despublicado: false }; fallar = true;
    const g1 = await mandarAvisoUnaVez(piezas("publicado"));
    fallar = false;
    const g2 = await mandarAvisoUnaVez(piezas("publicado"));
    if (g1 !== "fallo-envio" || g2 !== "enviado" || correos !== 1) F("10 · un envío que falla deja la fila tomada (el siguiente toque no lo manda)");
    const qv = sinComentarios(leer("src/app/api/lo-que-sigue/quiero-verlo/route.ts"));
    if (!/const r = await mandarAvisoUnaVez\(\{/.test(qv) || (qv.match(/sendAvisoPedidoEmail\(/g) ?? []).length !== 1) F("10 · la ruta manda el correo por fuera de mandarAvisoUnaVez");
    if (!/"clic", almacenPublicacion\(admin\), bajarFicha,\s*\);/.test(qv)) F("10 · la ruta no chequea la ficha con la memoria de 24 horas");
    if (!/\.match\(fila\)\.is\("correo_enviado_at", null\)\.select\("analysis_id"\);\s*return \(data\?\.length \?\? 0\) === 1;/.test(qv)) F("10 · el reclamo del correo no es atómico (correo_enviado_at null → ahora)");
    // ⚠ ACTA (15-oct-2026) · la respuesta sale por `salir`, que le suma el espejo de QuieroVerlo (tier MEDICION-META).
    if (!/if \(r === "despublicado"\) return salir\(NextResponse\.json\(\{ error: "despublicado" \}, \{ status: 410 \}\)\);/.test(qv)) F("10 · un aviso despublicado no responde 410");
    if (!/\.from\("interes_avisos"\)\.insert\(/.test(qv)) F("10 · el interés deja de guardarse en la base");
    // Nada sale a hola@ por «Quiero verlo».
    const em = sinComentarios(leer("src/lib/email.ts"));
    const fnPedido = (em.match(/export async function sendAvisoPedidoEmail[\s\S]*?\n\}/) ?? [""])[0];
    if (!fnPedido || /hola@refranco\.ai/.test(fnPedido) || /sendInteresAvisoInterno|interes_aviso/.test(em) || /hola@|sendInteres/.test(qv)) F("10 · «Quiero verlo» sigue mandando algo a hola@");
    // El copy del correo, palabra por palabra.
    const m = correoAvisoPedido({ nombre: "Camila Rojas", comuna: "Ñuñoa", url: "https://ejemplo.cl/aviso", veredicto: "COMPRAR", flujo: 12000 });
    const t = m.html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    if (m.subject !== "El depto de Ñuñoa que viste") F(`10 · el asunto cambió: «${m.subject}»`);
    for (const frase of ["Hola, Camila:", "Acá está el aviso del depto que pediste.", "Ver el aviso", "Franco lo analizó con tu pie y tu plazo: Comprar, +$12.000 al mes.", "Antes de visitarlo, confirma con quien lo publica que sigue disponible y que el precio es el publicado.", "Franco"]) {
      if (!t.includes(frase)) F(`10 · el correo no dice «${frase}»`);
    }
    if (!/href="https:\/\/ejemplo\.cl\/aviso"/.test(m.html)) F("10 · el botón no lleva al aviso");
    if (/visita|negociaci|te ayudamos|ayudarte/i.test(t.replace("Antes de visitarlo", ""))) F("10 · el correo ofrece ayuda con la visita o la negociación");
    if (!correoAvisoPedido({ nombre: null, comuna: "Macul", url: "https://x", veredicto: "BUSCAR OTRA", flujo: -150000 }).html.replace(/<[^>]+>/g, " ").includes("Hola:")) F("10 · sin nombre el saludo no es «Hola:»");
    // La pantalla.
    const iav = sinComentarios(leer("src/components/guia/InformeDeAviso.tsx"));
    // Desde el 17-oct-2026 el estado lo decide estadoTrasRespuesta (§14: el 410 sigue siendo «despublicado»).
    if (!/setEstado\(estadoTrasRespuesta\(\{ status: r\.status, cuerpo: await r\.json\(\)\.catch\(\(\) => null\) \}\)\);/.test(iav) || estadoTrasRespuesta({ status: 410, cuerpo: null }).tipo !== "despublicado"
      || !/\{INFORME_DE_AVISO\.despublicado\}/.test(iav) || /listoBajada|hoy o mañana/.test(iav)) F("10 · la pantalla no dice «Este aviso ya no está publicado.» o sigue con «hoy o mañana hábil»");
    // El admin: los totales, y solo lectura.
    const res = resumirQuieroVerlo([
      { comuna: "Ñuñoa", veredicto: "COMPRAR", creadoAt: "2026-09-29T15:00:00Z" },
      { comuna: "Ñuñoa", veredicto: "AJUSTA SUPUESTOS", creadoAt: "2026-10-01T15:00:00Z" },
      { comuna: "Macul", veredicto: "COMPRAR", creadoAt: "2026-10-06T15:00:00Z" },
    ]);
    if (res.total !== 3 || res.porComuna[0].k !== "Ñuñoa" || res.porComuna[0].n !== 2 || res.porVeredicto[0].k !== "COMPRAR" || res.porVeredicto[0].n !== 2) F("10 · los totales por comuna o por veredicto no cuadran");
    if (semanaDe("2026-10-01T15:00:00Z") !== "2026-09-28" || res.porSemana.map((x) => `${x.k}:${x.n}`).join() !== "2026-10-05:1,2026-09-28:2") F(`10 · los totales por semana no van de lunes a domingo (${res.porSemana.map((x) => `${x.k}:${x.n}`).join()})`);
    for (const f of ["src/app/admin/quiero-verlo/page.tsx", "src/lib/admin-quiero-verlo.ts"]) {
      if (/\.(insert|update|upsert|delete)\(|\.rpc\(|"use server"/.test(sinComentarios(leer(f)))) F(`10 · ${f} escribe (la vista es solo lectura)`);
    }
    if (!/\{ href: "\/admin\/quiero-verlo", label: "Quiero verlo" \}/.test(leer("src/app/admin/admin-tabs.tsx"))) F("10 · la vista no tiene pestaña en el panel");
  }

  const mig = leer("supabase/migrations/20261001_guia_publicados.sql");
  if (!/and ae\.arriendo_sospechoso is not true/.test(mig) || !/and sp\.dormitorios = prop_dorms/.test(mig) || !/and sp\.scraped_at >= desde/.test(mig)) F("5 · los candidatos no excluyen los sospechosos, o no piden los mismos dormitorios y los 7 días");

  // ── 11 · el saldo real, no «3» fijo (02-oct-2026) ───────────────────────────
  {
    const casos: Array<[number | null, string, string | null]> = [
      [3, "Tienes 3 créditos. Empieza por estos.", "usa 1 de tus 3"],
      [5, "Tienes 5 créditos. Empieza por estos.", "usa 1 de tus 5"],
      [1, "Tienes 1 crédito. Empieza por estos.", "usa el último que te queda"],
      [0, "Ya usaste tus créditos. Estos son los que mejor calzan contigo.", null],
      [null, "Tus créditos ya están en tu cuenta. Empieza por estos.", "usa 1 de tus créditos"],
    ];
    for (const [n, titulo, usa] of casos) {
      if (GUIA_SALDO.titulo(n) !== titulo) F(`11 · con saldo ${n} el título dice «${GUIA_SALDO.titulo(n)}», no «${titulo}»`);
      if (GUIA_SALDO.usaUno(n) !== usa) F(`11 · con saldo ${n} la tarjeta dice «${GUIA_SALDO.usaUno(n)}», no «${usa}»`);
    }
    if (DESPUES_DE_PAGAR.titular(2) !== "Tienes 2 créditos." || DESPUES_DE_PAGAR.titular(0) !== "Ya usaste tus créditos." || /\d/.test(DESPUES_DE_PAGAR.titular(null))) F("11 · sin guía, el titular no dice el saldo real (o inventa un número sin saldo)");
    if (!/saldo = null, pago = null(?:, enCasa)?(?:, estado)? \}: \{[^}]*saldo\?: number \| null; pago\?: LlavePago \| null(?:; enCasa\?: \{ titulo: string \})?(?:; estado\?: EstadoSaldo)? \}/.test(gb)) F("11 · GuiaBusqueda no recibe el saldo y la llave como props opcionales (rompe a quien la usa con sesión)");
    // ⚠ ACTA (05-nov-2026, auditoría de promesas parte 3: «"Abajo, deptos parecidos" solo si los hay») · cuando la guía cae a
    // `sinGuia` no mostró deptos, y DespuesDePagar lo sabe con `sinParecidos` (después del saldo).
    if (!/<GuiaBusqueda[\s\S]{0,200}?saldo=\{saldo\}[\s\S]{0,60}?pago=\{llavePago\}/.test(ret) || !/sinGuia=\{<DespuesDePagar [^>]*saldo=\{saldo\} sinParecidos \/>\}\s*\/>\s*\) : \(\s*<DespuesDePagar [^>]*saldo=\{saldo\} \/>/.test(ret)) F("11 · la pantalla de después de pagar no pasa el saldo real a la guía o a «Tienes N análisis»");
    if (!/setSaldo\(typeof data\.saldo === "number" && !data\.ilimitado \? data\.saldo : null\);/.test(ret)) F("11 · la pantalla no toma el saldo de /api/payments/status");
    // Ningún «3» fijo dicho a quien pagó: ni en la guía, ni en después de pagar, ni en la vuelta sin sesión.
    for (const f of ["src/components/guia/GuiaBusqueda.tsx", "src/components/lo-que-sigue/DespuesDePagar.tsx", "src/app/payments/return/page.tsx", "src/lib/guia/copy.ts"]) {
      if (/[Tt]ienes 3 análisis|de tus 3\b|[Tt]us 3 análisis/.test(sinComentarios(leer(f)))) F(`11 · ${f} vuelve a decir «3» fijo en vez del saldo`);
    }
    {
      const sinS = sinComentarios(leer("src/lib/lo-que-sigue/copy.ts")).match(/export const RETORNO_SIN_SESION = \{[\s\S]*?\} as const;/)?.[0] ?? "";
      if (!sinS || /\d|[Pp]ago recibido/.test(sinS)) F("11 · sin sesión ni firma, la vuelta afirma «Pago recibido» o un número que no verificó");
    }
    if (!/const packPagado = retornoPack && paymentStatus === "paid" \? packInfo : null;/.test(ret) || !/\{packPagado && \(/.test(ret) || /paymentStatus === "sin_sesion"\) && \(\s*hayGuia/.test(ret)) F("11 · la guía o «Tienes N análisis» salen sin el pago verificado");
  }

  // ── 12 · la guía no se lee sin la sesión del dueño ni la firma del pago ────
  {
    const api = sinComentarios(leer("src/app/api/lo-que-sigue/guia/route.ts"));
    const get = (api.match(/export async function GET[\s\S]*?\n\}/) ?? [""])[0];
    const iAcceso = get.search(/if \(!\(await puedeLeerLaGuia\(admin, a, sp\.get\("order"\), sp\.get\("t"\)\)\)\) \{\s*return NextResponse\.json\(\{ error: "sin-acceso" \}, \{ status: 401 \}\);/);
    const iCalculo = get.search(/guiaGuardada\(admin, a\)/);
    if (iAcceso < 0 || iCalculo < 0 || iAcceso > iCalculo) F("12 · GET /api/lo-que-sigue/guia lee o calcula la guía antes de mirar quién la pide");
    const puede = (api.match(/async function puedeLeerLaGuia[\s\S]*?\n\}/) ?? [""])[0];
    if (!/if \(fila\?\.user_id && fila\.user_id === user\.id\) return true;/.test(puede)) F("12 · la sesión que abre la guía no es la del dueño del informe");
    if (!/const firmaValida = firmaPagoValida\(order, firma\);\s*if \(!firmaValida \|\| !order\) return false;/.test(puede) || !/return pagoAbreElInforme\(\{ firmaValida, pago: [\s\S]*?, analysisId \}\);/.test(puede)) F("12 · sin sesión, la guía no exige la firma de un pago de ESE informe");
    const pago = { status: "paid", analysis_id: "A", user_id: "u1" };
    const casos: Array<[Parameters<typeof pagoAbreElInforme>[0], boolean, string]> = [
      [{ firmaValida: true, pago, analysisId: "A" }, true, "la firma de un pago pagado de este informe"],
      [{ firmaValida: false, pago, analysisId: "A" }, false, "una firma falsa"],
      [{ firmaValida: true, pago, analysisId: "B" }, false, "el pago de OTRO informe"],
      [{ firmaValida: true, pago: { ...pago, status: "pending" }, analysisId: "A" }, false, "un pago pendiente"],
      [{ firmaValida: true, pago: { ...pago, status: "rejected" }, analysisId: "A" }, false, "un pago rechazado"],
      [{ firmaValida: true, pago: null, analysisId: "A" }, false, "un pago que no existe"],
    ];
    for (const [entrada, debe, que] of casos) if (pagoAbreElInforme(entrada) !== debe) F(`12 · ${que} ${debe ? "no abre" : "abre"} la guía`);
    if (urlGuia("A", { order: "o 1", firma: "f" }) !== "/api/lo-que-sigue/guia?a=A&order=o%201&t=f" || urlGuia("A") !== "/api/lo-que-sigue/guia?a=A") F("12 · la URL de la guía no lleva la llave del pago (o la lleva sin tenerla)");
    // Las dos lecturas —al montar y al reemplazar un despublicado— llevan la llave; ninguna va sin ella.
    if ((gb.match(/fetch\(urlGuia\(analysisId, pago\)\)/g) ?? []).length !== 2 || /urlGuia\(analysisId\)|fetch\(`\/api\/lo-que-sigue\/guia/.test(gb)) F("12 · la guía se pide sin la llave del pago (al montar o al reemplazar un despublicado)");
  }

  // ── 13 · «¿Cuándo piensas comprar?» después de pagar ────────────────────────
  {
    const hz = sinComentarios(leer("src/components/lo-que-sigue/HorizontePostPago.tsx"));
    // ⚠ ACTA (16-oct-2026, decisión de Fabrizio) · «Ya» se llama «Quiero comprar ya» (16-oct-2026, segunda pasada: antes, «Estoy listo para comprar»).
    if (!/ESTAS_DENTRO\.horizontes\.map\(/.test(hz) || !/\{ESTAS_DENTRO\.cuando\}/.test(hz) || ESTAS_DENTRO.horizontes.map((h) => h.texto).join("|") !== "Quiero comprar ya|En los próximos meses|Solo estoy mirando") F("13 · después de pagar no se pregunta con los mismos tres horizontes de «Estás dentro»");
    if (!/fetch\("\/api\/lo-que-sigue\/perfil", \{[\s\S]*?body: JSON\.stringify\(\{ analysisId: ctx\.analysisId, horizonte: h, \.\.\.\(pago \? \{ order: pago\.order, t: pago\.firma \} : \{\}\) \}\)/.test(hz)) F("13 · el horizonte no se guarda en el perfil (o se manda sin la firma del pago)");
    if (!/\{packPagado && \(conSesion \|\| llavePago\) && \(\s*<HorizontePostPago /.test(ret)) F("13 · la pregunta no está en la pantalla de después de pagar, con el pago verificado");
    if (ret.indexOf("<HorizontePostPago") < ret.indexOf("<GuiaBusqueda")) F("13 · la pregunta va antes de la guía (va debajo, discreta)");
    const cssH = leer("src/components/guia/guia.css");
    if (!/\.guia-opcion \{[^}]*border: 1px solid var\(--franco-border\)/.test(cssH) || /\.guia-opcion[^{]*\{[^}]*(signal-red|#C8323C|text-transform)/.test(cssH)) F("13 · las píldoras del horizonte dejan de ser discretas (contorno fino, sin rojo ni mayúsculas)");
    const perfil = sinComentarios(leer("src/app/api/lo-que-sigue/perfil/route.ts"));
    const ramaSin = (perfil.match(/if \(!user\) \{[\s\S]*?\n {2}\}/) ?? [""])[0];
    if (!/const soloHorizonte = Object\.keys\(body\)\.every\(\(k\) => \["analysisId", "order", "t", "horizonte"\]\.includes\(k\)\);/.test(ramaSin) || !/if \(!firmaValida \|\| !order \|\| !soloHorizonte\) return NextResponse\.json\(\{ error: "Sin sesión" \}, \{ status: 401 \}\);/.test(ramaSin)) F("13 · sin sesión, el perfil acepta algo más que el horizonte, o sin la firma del pago");
    if (!/if \(!pagoAbreElInforme\(\{ firmaValida, pago: p, analysisId \}\)\) return NextResponse\.json/.test(ramaSin) || !/duenoId = p!\.user_id;/.test(ramaSin) || !/\.eq\("user_id", duenoId!\)/.test(perfil)) F("13 · sin sesión, el horizonte se guarda en un perfil que no es el del dueño del pago de ESE informe");
  }

  // ── 14 · «Quiero verlo» en banner, con su estado de envío (17-oct-2026) ─────────
  {
    // El estado que deja cada respuesta: bueno = listo con el correo; 410 = despublicado; todo lo demás, reintentar.
    const listo = estadoTrasRespuesta({ status: 200, cuerpo: { ok: true, correo: "ana@correo.cl" } });
    if (listo.tipo !== "listo" || listo.correo !== "ana@correo.cl") F(`14 · una respuesta buena no deja «listo» con el correo: ${JSON.stringify(listo)}`);
    const raro = estadoTrasRespuesta({ status: 200, cuerpo: { ok: true, correo: "no-es-correo" } });
    if (raro.tipo !== "listo" || raro.correo !== null) F("14 · algo que no es un correo se muestra en «Listo: te lo mandamos a…»");
    if (estadoTrasRespuesta({ status: 410, cuerpo: null }).tipo !== "despublicado") F("14 · un aviso despublicado (410) no lo dice");
    for (const s of [500, 502, 503, 401, 403]) if (estadoTrasRespuesta({ status: s, cuerpo: { error: "x" } }).tipo !== "error") F(`14 · un ${s} no queda como error para reintentar`);
    if (estadoTrasRespuesta(null).tipo !== "error") F("14 · sin red no queda como error para reintentar");
    // Se toca antes de mandar y para reintentar; no mientras manda ni después.
    if (!sePuedeTocar({ tipo: "quieto" }) || !sePuedeTocar({ tipo: "error" }) || sePuedeTocar({ tipo: "enviando" }) || sePuedeTocar({ tipo: "listo", correo: null }) || sePuedeTocar({ tipo: "despublicado" }))
      F("14 · el botón se puede tocar mientras manda o después de mandado (o no deja reintentar)");
    if (!dicesQueConviene("COMPRAR") || dicesQueConviene("AJUSTA SUPUESTOS") || dicesQueConviene("BUSCAR OTRA")) F("14 · el banner dice «conviene» con un veredicto que no es COMPRAR");
    // El copy. ⚠ ACTA (27-oct-2026): el botón es «Mandármelo por correo» (antes «Quiero verlo»; tier PUBLICACION-PORTADA).
    if (INFORME_DE_AVISO.conviene !== "Este depto conviene con tus números." || INFORME_DE_AVISO.bajada !== "Franco te manda el aviso al correo para que lo veas." || INFORME_DE_AVISO.boton !== "Mandármelo por correo"
      || INFORME_DE_AVISO.enviando !== "Mandando el aviso…" || INFORME_DE_AVISO.listo("ana@correo.cl") !== "Listo: te lo mandamos a ana@correo.cl"
      || INFORME_DE_AVISO.error !== "No pudimos mandarlo." || INFORME_DE_AVISO.reintentar !== "Reintentar") F("14 · el copy de «Quiero verlo» no es el pedido");
    // La pantalla: cada estado con lo suyo, sin recargar.
    const qv = sinComentarios(leer("src/components/guia/InformeDeAviso.tsx"));
    if (!/setEstado\(\{ tipo: "enviando" \}\);/.test(qv) || !/setEstado\(estadoTrasRespuesta\(\{ status: r\.status, cuerpo: await r\.json\(\)\.catch\(\(\) => null\) \}\)\);/.test(qv) || !/setEstado\(estadoTrasRespuesta\(null\)\);/.test(qv))
      F("14 · el toque no pasa por «enviando» o la respuesta no decide el estado");
    if (!/if \(!sePuedeTocar\(estado\)\) return;/.test(qv)) F("14 · el botón manda dos veces (o no deja reintentar)");
    // ⚠ ACTA (22-oct-2026, estándar de carga · tier CARGA) · el aro es el global de `{...botonOcupado(…)}` (globals.css), no un span propio.
    if (!/\{\.\.\.botonOcupado\(estado\.tipo === "enviando"\)\}/.test(qv) || !/estado\.tipo === "enviando" \? INFORME_DE_AVISO\.enviando : estado\.tipo === "error"/.test(qv)) F("14 · mientras manda, el botón no gira con «Mandando el aviso…»");
    // ⚠ ACTA (25-oct-2026, recorrido de Fabrizio en el teléfono con +qadeptos5) · la confirmación va en dos líneas (ConfirmacionEnviado):
    // «Listo: te lo mandamos a» y el correo abajo, cortado antes del arroba; las frases enteras siguen siendo las mismas.
    if (!/<ConfirmacionEnviado tipo="listo" correo=\{estado\.correo\} \/>/.test(qv)) F("14 · al terminar no dice «Listo: te lo mandamos a [correo]» con el visto");
    {
      const { ConfirmacionEnviado } = require(join(RAIZ, "src/components/guia/ConfirmacionEnviado")) as typeof import("../../../src/components/guia/ConfirmacionEnviado");
      const largo = "fabriziosciaraffia+qadeptos5xy@gmail.com";
      const html = renderToStaticMarkup(createElement(ConfirmacionEnviado, { tipo: "listo", correo: largo }));
      if (!/<span class="qv-ok" aria-hidden="true">✓<\/span><span class="qv-listo-txt"><span class="qv-listo-t">Listo: te lo mandamos a<\/span><span class="qv-correo" data-qv="correo">fabriziosciaraffia\+qadeptos5xy<wbr\/>@gmail\.com<\/span><\/span>/.test(html)) F(`14 · la confirmación no va en dos líneas con el corte antes del arroba: ${html.slice(0, 200)}`);
      const p = INFORME_DE_AVISO.partes("ya", largo, "el 17 de octubre", "Asunto");
      // La «a» del final no queda sola en su línea: va pegada a la palabra anterior con un espacio duro.
      const htmlYa = renderToStaticMarkup(createElement(ConfirmacionEnviado, { tipo: "ya", correo: largo, cuando: "el 17 de octubre", asunto: "Asunto" }));
      if (!/<span class="qv-listo-t">Ya te lo mandamos el 17 de octubre a<\/span>/.test(htmlYa)) F(`14 · en «Ya te lo mandamos…» la «a» del final puede quedar sola en su línea: ${htmlYa.slice(0, 200)}`);
      if (`${INFORME_DE_AVISO.partes("listo", largo, null, null).titulo} ${largo}` !== INFORME_DE_AVISO.listo(largo) || p.titulo !== "Ya te lo mandamos el 17 de octubre a" || p.cola !== "Con el asunto «Asunto».") F("14 · las partes de la confirmación no dicen lo mismo que las frases");
      const cssG = leer("src/components/guia/guia.css").replace(/\/\*[\s\S]*?\*\//g, "");
      if (/\.qv-listo \{[^}]*overflow-wrap: anywhere/.test(cssG) || !/\.qv-listo-txt \{[^}]*flex: 1;[^}]*min-width: 0;/.test(cssG) || !/\.qv-correo \{[^}]*font: 400 15px/.test(cssG)) F("14 · el CSS de la confirmación vuelve a partir las palabras letra por letra (o el correo no va en Inter normal)");
    }
    if (!/estado\.tipo === "error" \? INFORME_DE_AVISO\.reintentar : INFORME_DE_AVISO\.boton/.test(qv) || !/<p className="qv-t" role="alert">\{INFORME_DE_AVISO\.error\}<\/p>/.test(qv)) F("14 · si falla no dice «No pudimos mandarlo.» con «Reintentar»");
    if (!/\{dicesQueConviene\(veredicto\) && <p className="qv-t">\{INFORME_DE_AVISO\.conviene\}<\/p>\}/.test(qv)) F("14 · «Este depto conviene con tus números» no depende del veredicto");
    if (/location\.reload|router\.refresh/.test(qv)) F("14 · el envío recarga la página");
    if ((qv.match(/<button/g) ?? []).length !== 1) F("14 · el banner tiene más de un botón");
    // El banner: degradado, texto blanco, un botón en papel; el indicador gira.
    const css = leer("src/components/guia/guia.css");
    if (!/\.qv-banda \{[^}]*color: #FAFAF8;[^}]*background: #1F3D67 url\("\/landing\/hero-m2x\.webp"\)/.test(css) || !/\.qv-btn \{[^}]*background: #FAFAF8; color: #0F0F0F;/.test(css) || /\.qv-gira \{/.test(css))
      F("14 · «Quiero verlo» no va en banner (degradado, texto blanco, un botón) o volvió el aro propio (el que gira es el global)");
    // La ruta devuelve el correo al que salió. (19-oct-2026: la línea suma la fecha y el asunto del toque repetido; §15.)
    if (!/return salir\(NextResponse\.json\(\{ ok: true, ya: r === "ya-enviado", correo: user\.email \?\? null[ ,]/.test(sinComentarios(leer("src/app/api/lo-que-sigue/quiero-verlo/route.ts"))))
      F("14 · la ruta no devuelve el correo al que salió el aviso");
  }

  // ── 15 · el toque repetido dice cuándo salió, no «te lo mandamos» (19-oct-2026) ──────────
  // El caso: fsm@sysinmobiliaria.cl, informe de renta corta 7b777de6. El aviso salió el 17-oct a las 14:59 UTC (Resend lo
  // entregó y se abrió). El 19-oct a las 12:54 UTC volvió a tocar «Quiero verlo»: la ruta respondió «ya enviado» sin mandar
  // nada, y la pantalla dijo «Listo: te lo mandamos a fsm@sysinmobiliaria.cl», como si acabara de salir.
  {
    const caso = { ok: true, ya: true, correo: "fsm@sysinmobiliaria.cl", enviadoAt: "2026-10-17T14:59:48.536+00:00", asunto: "El depto de Providencia que viste" };
    const ahora = new Date("2026-10-19T12:54:47Z");
    try {
      const e = estadoTrasRespuesta({ status: 200, cuerpo: caso });
      if (e.tipo !== "ya") F(`15 · el toque repetido queda como «${e.tipo}» (la pantalla dice «Listo: te lo mandamos», y no salió nada)`);
      else if (e.correo !== caso.correo || e.enviadoAt !== caso.enviadoAt || e.asunto !== caso.asunto) F(`15 · el toque repetido pierde el correo, la fecha o el asunto: ${JSON.stringify(e)}`);
      if (sePuedeTocar({ tipo: "ya", correo: null, enviadoAt: null, asunto: null })) F("15 · después de «ya te lo mandamos» el botón se puede tocar");
      // Lo que se lee, palabra por palabra.
      const dice = INFORME_DE_AVISO.ya(caso.correo, cuandoSeEnvio(caso.enviadoAt, ahora), caso.asunto);
      if (dice !== "Ya te lo mandamos el 17 de octubre a fsm@sysinmobiliaria.cl, con el asunto «El depto de Providencia que viste».") F(`15 · el toque repetido dice «${dice}»`);
      // La fecha, en la hora de Chile: hoy, ayer o el día.
      if (cuandoSeEnvio("2026-10-19T12:06:53Z", ahora) !== "hoy" || cuandoSeEnvio("2026-10-18T15:00:00Z", ahora) !== "ayer") F("15 · lo que salió hoy o ayer no se dice «hoy» o «ayer»");
      if (cuandoSeEnvio("2026-10-18T02:00:00Z", ahora) !== "el 17 de octubre") F("15 · la fecha del envío sale en hora UTC y no en la de Chile (02:00 UTC del 18 es el 17 en Santiago)");
      if (cuandoSeEnvio(null, ahora) !== null || cuandoSeEnvio("no-es-fecha", ahora) !== null) F("15 · sin fecha válida se inventa un día");
      // Sin fecha (dos toques a la vez) o sin asunto, la frase se acorta sin inventar.
      if (INFORME_DE_AVISO.ya("ana@correo.cl", null, null) !== "Ya te lo mandamos a ana@correo.cl." || INFORME_DE_AVISO.ya(null, "hoy", null) !== "Ya te lo mandamos hoy a tu correo.") F("15 · sin fecha o sin asunto la frase inventa o queda rota");
      // El asunto que dice la pantalla es el del correo, de una sola fuente.
      if (asuntoAvisoPedido("Providencia") !== caso.asunto || correoAvisoPedido({ nombre: null, comuna: "Providencia", url: "https://x", veredicto: null, flujo: null }).subject !== asuntoAvisoPedido("Providencia")) F("15 · el asunto de la pantalla y el del correo salen de fuentes distintas");
    } catch (err) {
      F(`15 · el toque repetido no tiene estado, frase o fecha propios (${(err as Error).message})`);
    }
    // La ruta devuelve cuándo salió (la fila que ya tenía correo_enviado_at) y con qué asunto.
    const ruta = sinComentarios(leer("src/app/api/lo-que-sigue/quiero-verlo/route.ts"));
    if (!/enviadoAt = \(data\?\.correo_enviado_at as string \| null \| undefined\) \?\? null;\s*return !!enviadoAt;/.test(ruta)) F("15 · la ruta no guarda cuándo salió el correo al ver que ya estaba enviado");
    if (!/return salir\(NextResponse\.json\(\{ ok: true, ya: r === "ya-enviado", correo: user\.email \?\? null, \.\.\.\(r === "ya-enviado" \? \{ enviadoAt, asunto: asuntoAvisoPedido\(comuna\) \} : \{\}\) \}\)\);/.test(ruta)) F("15 · la ruta no devuelve la fecha y el asunto del envío anterior");
    // La pantalla: el estado «ya» con su frase y el visto; nunca la frase de «listo».
    const iav = sinComentarios(leer("src/components/guia/InformeDeAviso.tsx"));
    // ⚠ ACTA (25-oct-2026, recorrido de Fabrizio en el teléfono con +qadeptos5) · «Ya te lo mandamos el …» con el mismo tratamiento en dos líneas.
    if (!/estado\.tipo === "ya" \? \(\s*<ConfirmacionEnviado tipo="ya" correo=\{estado\.correo\} cuando=\{cuandoSeEnvio\(estado\.enviadoAt\)\} asunto=\{estado\.asunto\} \/>/.test(iav)) F("15 · la pantalla no muestra «Ya te lo mandamos el [día]…» para el toque repetido");
  }

  if (fallas.length) {
    console.log(`  ✗ GUIA-BUSQUEDA · ${fallas.length} falla(s):`);
    for (const f of fallas) console.log(`     · ${f}`);
  } else {
    console.log("  ✓ VERDE — el copy aprobado sin palabras vedadas; la guía después de pagar solo donde existe; la ficha con tope por hora y sin reintentos; el crédito una sola vez; primero plazo, después pie, y solo los que convienen; solo publicados, y un despublicado no cobra");
  }
  return { hard: fallas.length };
}

// ── ACTA DE MUTACIONES (30-sep-2026) ─────────────────────────────────────────────
// 34/34 en rojo, restauradas byte a byte (scratchpad/mutar.py):
//   1 · V1 palabra vedada en el cuerpo · V2 la línea del ticket cambia · V3 el caso ajustado no se dice ·
//       V4 la tarjeta enlaza al aviso · V5 la ruta devuelve el enlace · V6 cambia la frase de «ninguno».
//   2 · T1 el ticket dice la línea sin hayGuia · T2 la guía se monta con otro predicado · T3 hayGuia vale
//       para renta corta · T4 la guía pide otra ruta · T5 la línea se usa fuera del ticket.
//   3 · F1 no mira fichas_leidas antes de reservar · F2 sin tope por hora · F3 reintenta · F4 el año no se
//       comparte por edificio · F5 sin proxy · F6 no lee la descripción · F7 un cron importa bajarFicha ·
//       F8 tope en 40 · F9 no reserva antes de salir.
//   4 · C1 el segundo clic no recibe el informe · C2 el reintento vuelve a cobrar · C3 sin espera al
//       reclamo en curso (doble clic = 2 cobros) · C4 sin crédito la fila queda tomada · C5 la ruta cobra
//       por fuera de analizarUnaVez · C6 la clave no es persona + aviso · C7 sobre la guía de otro.
//   5 · O1 no prueba más plazo · O2 prueba primero más pie · O3 entran los que no convienen · O4 no se
//       queda en el radio más chico · O5 entran los sospechosos · O6 el pie pasa el tope · O7 ordena por
//       cercanía y no por puntaje.
// Segunda vuelta (30-sep-2026, la guía sin espera): 41/41 en rojo. Cambian O1 (sin el plazo largo) y V5 (el
// enlace en respuestaGuia, que salió de la ruta); nuevas O8 vuelve a probar 25 años · S1 motor entero por
// candidato · S2 mediana siempre en vivo · S3 la evaluación no guarda la mediana · S4 la pantalla calcula
// siempre · S5 la confirmación no precalcula · S6 precalcula también renta corta.
// Tercera vuelta (01-oct-2026, Comprar 73 en la guía y 82 en el informe): 4/4 en rojo. A1 la guía no dice la
// antigüedad · A2 el body del aviso sin methodologyVersion (modelo de costos viejo) · A3 la guía arma el body
// pelado · A4 cambia la frase de la antigüedad.
// Cuarta vuelta (01-oct-2026, después de pagar una idea + el código en la tarjeta): 14/14 en rojo. P1 vuelve
// el bloque de color con la guía · P2 la frase por veredicto · P3 sin la línea del próximo depto · P4 la tarjeta
// sin «usa 1 de tus 3» · P5 sin post_pago_visto · P6 tarjetas en mono · P7 en mayúsculas · P8 el título viejo ·
// P9 vuelve «sin crear cuenta» · R1 sin cuenta sale a /registro · R2 el 401 no pide el código · R3 al entrar no
// genera · R4 sin reclamar lo anónimo · R5 el registro navega afuera.
// Quinta vuelta (01-oct-2026, solo publicados): 46/46 en rojo. §3 se reescribió: el año ya no tiene lectura
// propia (sale del chequeo de publicación), y la ficha se mudó: toda ficha vieja redirige a la nueva (`r_`,
// `o_`, `b_`), que responde 200 o 404 «Propiedad no disponible» (medido en el navegador el 01-oct-2026). Una
// primera regla leyó `b_` como la baja y marcó 10 avisos vivos: se revirtieron y la regla pasó a dos saltos.
// §3: F1 la redirección decide sin seguir el salto · F2 el 404 no es la baja · F3 `b_` es la baja (la regla
// vieja) · F4 búsqueda sin id = publicado · F5 sigue más de un salto · F6 el salto sin cupo · F7 el salto por
// http · F8 otro host se sigue · F9 el salto no se anota · F10 tope 40 · F11 sigue redirecciones solo · F12 403
// es error · F13 el tope no cuenta la bitácora · F14 el año no se cierra. §9: U1 la guía muestra sin chequear ·
// U2 sin chequeo = publicado · U3 chequea todos de una · U4 error del chequeo = publicado · U5 la guía del
// servidor sin chequeo · U6 sin presupuesto por guía · U6b el presupuesto cuenta chequeos y no GETs · U7 sin
// chequear dice «ninguno» · U8 la guardada no mira despublicados · U9 la RPC trae despublicados · M1 memoria
// eterna · M2 sin memoria · M3 el clic no relee · M4 sinLeer lee igual · M5 el despublicado no sale de
// avisos_evaluados · M6 el despublicado alerta · M7 el bloqueo no alerta · M8 un despublicado marcado se relee ·
// C1 despublicado cobra igual · C2 prepara antes de chequear · C3 la ruta no relee · C5 sin 410 · C6 no se
// rearma la guía · C7 la tarjeta no lo dice · C8 la guía no lo reemplaza · C9 cambia el copy · K1 el cron vuelve
// a evaluar despublicados · K2 sinDespublicados no filtra · P1 un despublicado pinta la pastilla · P2 el bloqueo
// no es rojo · P3 el panel sin la pastilla · P4 el bloqueo sin alerta diaria. U8 y C2 pasaron verdes la primera
// vez (el chequeo de U8 miraba la consulta y no la condición; la mutación C2 dejaba el chequeo de arriba en su
// lugar): se ajustaron y quedaron en rojo.
// Sexta vuelta (01-oct-2026, «Quiero verlo» automático): 22/22 en rojo + 1 equivalente. Q2 sin reclamo (doble
// toque = 2 correos) · Q3 manda al despublicado · Q4 manda sin chequear · Q5 no suelta si falla · Q6 no anota el
// despublicado · R1 la ruta manda por fuera (la primera versión de la mutación no agregaba envío y pasó verde;
// rehecha con un envío real) · R2 la ruta fuerza la lectura · R3 reclamo no atómico · R4 sin 410 · R5 deja de
// guardar el interés · H1 el correo a hola@ · H2 la ruta vuelve a avisar a hola@ · T1 cambia el asunto · T2 sin
// la advertencia · T3 ofrece ayuda con la visita · T4 saludo sin nombre · P1 la pantalla no dice despublicado ·
// P2 vuelve «hoy o mañana hábil» · A1 semanas mal · A2 comunas sin orden · A3 el admin escribe · A4 sin pestaña.
// Q1 (sin mirar si ya salió) quedó VERDE y es EQUIVALENTE: el reclamo atómico igual frena el segundo correo.
// Séptima vuelta (02-oct-2026, el saldo real, la guía con llave y el horizonte después de pagar): 17/17 en rojo,
// restauradas byte a byte. §11: G1 el título con «3» fijo · G2 en cero promete «usa 1 de tus 0» · G3 la guía
// ignora el saldo · G4 la pantalla no pasa el saldo · G14 sin firma afirma «Pago recibido» · G15 «Tienes 3» fijo en
// DespuesDePagar · G17 la guía sale con «sin_sesion» (sin el pago verificado). §12: G5 la guía se lee sin llave · G6
// cualquier sesión la abre · G7 un pago pendiente la abre · G8 el pago de otro informe la abre · G9 se pide sin la
// llave al montar (pasó VERDE la primera vez: el chequeo miraba solo la lectura de reemplazo; ahora cuenta las dos
// y prohíbe la URL sin llave). §13: G10 sin sesión el perfil acepta más que el horizonte · G11 el horizonte va a un
// perfil que no es del dueño del pago · G12 la pregunta no se monta · G13 se manda sin la firma · G16 las píldoras en
// rojo. De paso se ajustaron §1, §2 y §7 al saldo real (GUIA_SALDO) y a la llave (urlGuia).
// Octava vuelta (17-oct-2026, «Quiero verlo» en banner con su estado de envío; scratchpad mutar-qv.cjs, restauradas
// byte a byte): 20/20 en rojo. §14: Q1 «Listo» sin el correo · Q2 el 410 no es despublicado (lo caza §10) · Q3 una
// falla queda como listo · Q4 sin red queda como listo · Q5 se toca mientras manda · Q6 no deja reintentar · Q7
// «conviene» con cualquier veredicto · Q8 sin «enviando» · Q9 el botón no gira · Q10 «Listo» sin el correo en la
// pantalla · Q11 el error sin «Reintentar» · Q12 recarga la página · Q13 la ruta no devuelve el correo · Q14 el bloque
// sin degradado · Q15 el botón en tinta · Q16 el indicador no gira · Q17 otro texto mientras manda · Q18 «conviene»
// siempre en la pantalla · Q19 manda dos veces · Q20 la falla no dice «No pudimos mandarlo.». §1 y §10 se ajustaron al
// copy nuevo y al estado de quiero-verlo-estado.ts.
// Una corrida intermedia dejó el chequeo de F1 en rojo SIN mutar (el segundo pedido lo atajaba el año
// del edificio, no fichas_leidas): se movió al caso sin año, donde solo fichas_leidas lo frena.

if (require.main === module) {
  runGuiaBusquedaTier().then(({ hard }) => process.exit(hard ? 1 : 0));
}
// Novena vuelta (19-oct-2026, el toque repetido; scratchpad mutar-qv15.cjs, restauradas byte a byte): el caso de fsm@ en
// 7b777de6 salió ROJO contra el código de producción (5 fallas de §15, la primera «queda como listo») y 11/11 mutaciones
// en rojo: M1 el estado ignora `ya` · M2 la fecha en UTC · M3 «ya» se puede tocar · M4 la ruta no guarda la fecha · M5 la
// ruta no devuelve fecha ni asunto · M6 la pantalla muestra «Listo» · M7 la frase dice «Listo» · M8 la ruta arma su propio
// asunto · M9 sin fecha dice «null» · M10 «ayer» mal calculado · M11 el asunto del correo por otro lado (lo caza también §10).
// §14 se aflojó a un prefijo en la línea de respuesta de la ruta: la línea entera la fija §15.
// Cuarta vuelta (13-oct-2026, el aviso antes de gastar; CORREOS-RECORRIDO §5): 2/2 en rojo. G-a la tarjeta sin la
// frase del regalo (el saldo entero de la casa) · G-b al entrar con el código se genera de una, sin el aviso.
// Vuelta del relleno de publicadores (12-nov-2026, la excepción por Decodo; §3): 5/5 en rojo. G1 el relleno lee sin su tope ·
// G2 CLAUDE.md sin la excepción · G2b la excepción sin el fusible · G2c la excepción sin Decodo · G3 otro cron entra a la
// ficha. G2 salió VERDE en la primera versión del predicado: otras frases de CLAUDE.md nombran «relleno de publicadores» y
// «por Decodo» de pasada y lo satisfacían (la falla por vecindad). Se acotó al párrafo de la excepción y salió rojo.
// De paso, los dobles del almacén suman `guardarPublicador` (quién publica cada aviso; lo prueba el tier PUBLICADORES §2).
