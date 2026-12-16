// ─────────────────────────────────────────────────────────────────────────────
// TIER REGLA-COMPRAR (13-dic-2026, tanda 2 de la regla nueva de Comprar; docs/motor/regla-comprar-diseno.md §A y §G). 0 tokens, sin base.
// Las tandas 2 y 3 fijan ocho propiedades del diseño (las demás llegan con sus tandas):
//   1 · EL LECTOR. Sin fila, con JSON roto, con «Encendida», con un error de lectura o del estado: apagada. `true` solo con
//       `encendida`, o con `prueba` y una cuenta de test_accounts; `prueba` sin persona es apagada. Sin variable de entorno que lo fuerce,
//       y la fila se guarda 60 segundos.
//   10 · LA LANDING lee el número de «convienen» de la regla solo con el interruptor encendido para todos (lo pide sin persona); el número
//       de la regla se guarda cada mañana en su propia fila, desde activo-avisos con la cola en cero y nunca en dry.
//   11 · LAS CACHÉS suman `regla` a la clave solo si es true: apagado, la clave y el pedido son los de antes (noche de Explorar, sus No
//       conviene, universo de la asesoría, enlace compartido, portada de /deptos, conteos de Franco). Y las lecturas de la base del
//       mapa mandan el mismo pedido de antes con la regla apagada (la «foto» de lo que reciben las funciones, con un admin de mentira).
//   5 · NINGÚN PUNTAJE junto al veredicto con la regla (chip, lista, tarjeta, comparación, Guardados, la sonda); apagada, la tarjeta de hoy.
//   6 · EL GRIS POR APORTE con la frase exacta de la lámina 19a; sin perfil, con el aporte libre o con «Muéstrame todos», en color.
//   7 · «Pones al mes» SIN signo y «Te sobran al mes» con el «+».
//   8 · EL PRECIO OBJETIVO solo con rebaja de 15 % o menos (también chica), redondeado como precioRecomendadoUF.
//   9 · NINGÚN «pide» ni «piden» en el texto nuevo (lo que un depto cuesta se dice desde la persona).
//   11 · FRANCO CON LA REGLA (tanda 4): los casos del banco sin modelo (scripts/eval/banco/situaciones/regla-comprar.ts) — el porqué de
//       Comprar con la ganancia con 1 %, el de Ajustar y No conviene contra lo esperable de la comuna (o «Franco supone 1 %» sin el dato),
//       «Ni con 15 % menos», «¿cuál me conviene?» por nivel y por lo que se pone al mes (nunca la nota), la tabla «Si el depto sube de
//       valor» (1 %, 3 %, 5 %; Del depto y De tu plata; el pie y el plazo del perfil o «Sin perfil»), sus 3 con «pones», el tema «qué es
//       convenir» sin la nota, cero «pide» al mes (voz.ts › pideAlMes) y, apagada, la conversación de hoy. Y «De tu plata» en vivo: el pie y
//       el plazo del perfil, el «Pones al mes» de la columna de la noche que lee el mapa, la misma función para el informe.
// Verificado en rojo con mutaciones (actas: docs/motor/regla-comprar-tanda-1-2.md y docs/motor/regla-comprar-tanda-3.md).
// Solo:  node --import tsx scripts/eval/golden/regla-comprar-catch-test.ts
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { HojaCompartida } from "../../../src/app/explorar/compartido-hoja";
import { CompartidoCaido } from "../../../src/app/explorar/compartido-caido";
import { join } from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import { argRegla, CLAVE_REGLA_COMPRAR, decidirRegla, ENCENDIDA_PARA_TODOS, estadoDeValor, leerEstadoRegla, reglaDelPedido, reglaEncendida, reglaPedidaDe, VIDA_INTERRUPTOR_S, type EstadoRegla } from "../../../src/lib/regla-comprar/interruptor";
import { conParteBase, conReglaPedida, conSello } from "../../../src/lib/explorar/url-noche";
import { CLAVE_CONVIENEN_MAPA, CLAVE_CONVIENEN_MAPA_REGLA, claveConvienen } from "../../../src/lib/explorar/convienen-guardado";
import { conRegla, negociablesDeLaNoche, todosDeLaNoche, universoDeLaNoche } from "../../../src/lib/explorar/portal-servidor";
import { nocheExplorar } from "../../../src/lib/explorar/portal-cache";
import { sinComentarios } from "./lectura-paginada-catch-test";
import { celdaMesRegla, cifraMesRegla, conPlazo, ETIQUETA_REGLA, REBAJA_MAX_OBJETIVO_PCT, grisPorAporte, precioObjetivoUF, quienGanaRegla, REGLA_TARJETA_COPY, rindeBrutoRegla, TITULAR_SE_PAGA, titularComprar, MARGEN_ARRIENDO_TEXTO_PCT, MARGEN_COPY, type DeptoCmpRegla } from "../../../src/lib/regla-comprar/tarjeta";
import { GUARDADOS_COPY, guardadoDeFilas, grisGuardado, lineaGuardado, tablaComparacion, type FilasGuardado } from "../../../src/lib/explorar/guardados";
import { precioRecomendadoUF } from "../../../src/lib/reanalisis";
import { compactarNegociados, negociadoDeFila, negociadosVisibles, topeDelInforme, topeVisible } from "../../../src/lib/explorar/capa-negociar";
import { compactar, FILTROS_GLOBALES } from "../../../src/lib/explorar/portal";
import { cifrasDeLaNoche } from "../../../src/lib/explorar/cifras-noche";
import { textoComoSeCalcula } from "../../../src/lib/explorar/mapa-todos";
import { clasesDeLaRegla } from "../../../src/lib/regla-comprar/mapa";
import { planComparar, porQueRegla, preguntaCmp, respuestaComparar, tarjetaCmpMapa } from "../../../src/lib/franco-conversa/base/comparar-mapa-charla";
import { estadoInicial } from "../../../src/lib/franco-conversa/base/estado";
import { decidir, razonCorta, razonTres, razonesEntre } from "../../../src/lib/franco-conversa/base/decidir";
import { textoDe } from "../../../src/lib/franco-conversa/base/plantillas";
import { pideAlMes } from "../../../src/lib/franco-conversa/base/voz";
import { columnaFlujo } from "../../../src/lib/activo/vivo-servidor";
import { COLUMNA_FLUJO_PLAZO } from "../../../src/lib/explorar/flujo-plazo-servidor";
import { CASOS_REGLA, R_A, R_B, R_G, R_H, R_I } from "../banco/situaciones/regla-comprar";
import * as ReglaActivo from "../../../src/lib/activo/regla-activo";
import { COL_A, COL_B } from "../banco/situaciones/comparacion";
import { ctxBanco } from "../banco/universo";
import type { DeptoCmpMapa } from "../../../src/lib/explorar/comparar-mapa";
import { columnasComparar } from "../../../src/lib/explorar/comparar-mapa-columnas";
import type { PinMapa } from "../../../src/lib/explorar/portal";
import type { MensajeFranco } from "../../../src/lib/franco-conversa/base/conversar";
import { leerConvienenMapa } from "../../../src/lib/explorar/convienen-guardado";
import { DEPTOS_COPY, respuestaDeptos, validarElecciones } from "../../../src/lib/deptos/respuesta";
import { claveConteo, conteoCaducado, PREFIJO_CONTEO, PREFIJO_CONTEO_REGLA } from "../../../src/lib/deptos/servidor";
import { avisoSinOferta, SIN_OFERTA } from "../../../src/lib/casa/sin-oferta";
import { COMPARTIR_COPY, esTopeDelEnlace, textoCompartir, topeDelEnlace, veredictoDelPin } from "../../../src/lib/explorar/compartir";

const RAIZ = join(__dirname, "..", "..", "..");
// Las piezas de §17 se dibujan en Node: su JSX necesita React global (como cap-rate-neto y chip-veredicto).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
(globalThis as any).React = React;
const codigo = (p: string) => sinComentarios(readFileSync(join(RAIZ, p), "utf8"));

/** Un admin de mentira: la fila de `config` que se le pida, las cuentas de prueba, y anota cada `rpc` con sus argumentos. */
function adminDeMentira(o: { fila?: unknown; errorFila?: boolean; lanza?: boolean; pruebas?: string[]; errorPruebas?: boolean; rpcs?: Array<[string, Record<string, unknown>]> }): SupabaseClient {
  const consulta = (tabla: string) => {
    let id: string | null = null;
    const q = {
      select: () => q,
      eq: (_c: string, v: string) => { id = v; return q; },
      in: () => q, order: () => q, limit: () => q,
      maybeSingle: async () => {
        if (o.lanza) throw new Error("red caída");
        if (tabla === "config") return o.errorFila ? { data: null, error: { message: "x" } } : { data: o.fila === undefined ? null : { value: o.fila }, error: null };
        if (tabla === "test_accounts") return o.errorPruebas ? { data: null, error: { message: "x" } } : { data: id && (o.pruebas ?? []).includes(id) ? { user_id: id } : null, error: null };
        return { data: null, error: null };
      },
    };
    return q;
  };
  return {
    from: (t: string) => { if (t !== "config" && t !== "test_accounts") throw new Error(`tabla inesperada ${t}`); return consulta(t); },
    rpc: async (fn: string, args: Record<string, unknown>) => { o.rpcs?.push([fn, args]); return { data: [], error: null }; },
  } as unknown as SupabaseClient;
}

export async function runReglaComprarTier(): Promise<{ hard: number }> {
  console.log("\n─── TIER REGLA-COMPRAR (el interruptor de la regla nueva de Comprar: apagado por defecto, la landing y las cachés · 0 tokens) ───");
  const fallas: string[] = [];
  const F = (s: string) => fallas.push(s);

  // ── 1 · el lector ──
  const casos: Array<[unknown, EstadoRegla]> = [
    [null, "apagada"], [undefined, "apagada"], ["", "apagada"], ["{roto", "apagada"], ['{"estado":"Encendida"}', "apagada"], ['{"estado":" encendida"}', "apagada"],
    ['{"estado":true}', "apagada"], ['["encendida"]', "apagada"], ['"encendida"', "apagada"], ['{"estado":"apagada"}', "apagada"],
    ['{"estado":"prueba"}', "prueba"], ['{"estado":"encendida"}', "encendida"], [{ estado: "encendida" }, "encendida"],
  ];
  for (const [v, e] of casos) if (estadoDeValor(v) !== e) F(`1 · el valor ${JSON.stringify(v)} da «${estadoDeValor(v)}», no «${e}»`);
  const leer = async (o: Parameters<typeof adminDeMentira>[0]) => leerEstadoRegla(adminDeMentira(o));
  if ((await leer({})) !== "apagada") F("1 · sin fila, el lector no da apagada");
  if ((await leer({ errorFila: true, fila: '{"estado":"encendida"}' })) !== "apagada") F("1 · con un error de lectura, el lector no da apagada");
  if ((await leer({ lanza: true })) !== "apagada") F("1 · si la lectura revienta, el lector no da apagada");
  if ((await leer({ fila: '{"estado":"encendida"}' })) !== "encendida") F("1 · con la fila encendida, el lector no la lee");
  const vale = (e: EstadoRegla | "error", userId: string | null, o: Parameters<typeof adminDeMentira>[0] = { pruebas: ["qa"] }) =>
    reglaEncendida(adminDeMentira(o), userId, async () => { if (e === "error") throw new Error("caché caída"); return e; });
  const tabla: Array<[EstadoRegla | "error", string | null, boolean, Parameters<typeof adminDeMentira>[0]?]> = [
    ["apagada", null, false], ["apagada", "qa", false], ["apagada", "persona", false],
    ["prueba", null, false], ["prueba", "persona", false], ["prueba", "qa", true], ["prueba", "qa", false, { pruebas: ["qa"], errorPruebas: true }],
    // ⚠ ACTA 14-dic-2026: con el candado hasta la tanda 7, «encendida» vale como «prueba»: sin persona y para una persona real, apagada.
    ["encendida", null, false], ["encendida", "persona", false], ["encendida", "qa", true], ["error", "qa", false], ["error", null, false],
  ];
  if (ENCENDIDA_PARA_TODOS !== false) F("1 · el candado hasta la tanda 7 está abierto: «encendida» llega a las personas antes de que el informe aplique la regla");
  if (!/const e: EstadoRegla = leido === "encendida" && !ENCENDIDA_PARA_TODOS \? "prueba" : leido;/.test(codigo("src/lib/regla-comprar/interruptor.ts"))) F("1 · el lector no pasa «encendida» por el candado de la tanda 7");
  for (const [e, u, esperado, o] of tabla) if ((await vale(e, u, o)) !== esperado) F(`1 · ${e} con ${u ?? "sin persona"}${o?.errorPruebas ? " (falla test_accounts)" : ""} da ${!esperado}, no ${esperado}`);
  if (decidirRegla("prueba", null) || !decidirRegla("prueba", true) || decidirRegla("prueba", false) || decidirRegla("apagada", true) || !decidirRegla("encendida", null)) F("1 · decidirRegla no sigue la tabla de §A");
  const fuenteLector = codigo("src/lib/regla-comprar/interruptor.ts");
  if (/process\.env/.test(fuenteLector)) F("1 · el lector lee una variable de entorno: nada puede forzar la regla fuera de la fila");
  if (CLAVE_REGLA_COMPRAR !== "regla_comprar" || VIDA_INTERRUPTOR_S !== 60 || !/unstable_cache\([^]*?\["regla-comprar-v1"\], \{ revalidate: VIDA_INTERRUPTOR_S \}\)/.test(fuenteLector))
    F("1 · la fila no es config.regla_comprar guardada 60 segundos con la clave regla-comprar-v1");
  // Ninguna variable que fuerce la regla en todo src (el diseño proponía REGLA_COMPRAR_FORZADA solo para preview: no existe).
  for (const p of ["src/lib/landing-vivo.ts", "src/lib/explorar/portal-cache.ts", "src/lib/explorar/portal-servidor.ts", "src/lib/explorar/convienen-guardado.ts", "src/app/api/cron/activo-avisos/route.ts"])
    if (/REGLA_COMPRAR|regla_forzada|FORZAD/i.test(codigo(p))) F(`1 · ${p} tiene un forzado de la regla`);

  // ── 10 · la landing y el número de la regla ──
  if (claveConvienen(false) !== CLAVE_CONVIENEN_MAPA || claveConvienen(true) !== CLAVE_CONVIENEN_MAPA_REGLA || CLAVE_CONVIENEN_MAPA_REGLA !== "explorar_convienen_mapa_regla")
    F("10 · claveConvienen no elige la fila de siempre apagada y explorar_convienen_mapa_regla encendida");
  const vivo = codigo("src/lib/landing-vivo.ts");
  if (!/reglaEncendida\(sb, null\)\.then\(\(regla\) => sb\.from\("config"\)\.select\("key, value"\)\.in\("key", \[CLAVE_RESUMEN_NOCHE, claveConvienen\(regla\)\]\)\.then\(\(r\) => \(\{ \.\.\.r, clave: claveConvienen\(regla\) \}\)\)\)/.test(vivo)
    || !/const convienen = convienenMapaGuardado\(valor\(clave\)\);/.test(vivo))
    F("10 · la landing no pide el número según el interruptor SIN persona (en «prueba» tiene que leer el de siempre)");
  if ((vivo.match(/reglaEncendida\(/g) ?? []).length !== 1 || (vivo.match(/CLAVE_CONVIENEN_MAPA_REGLA|explorar_convienen_mapa_regla/g) ?? []).length !== 0)
    F("10 · la landing lee la fila de la regla por otro camino que el interruptor");
  const guardado = codigo("src/lib/explorar/convienen-guardado.ts");
  if (!/export async function guardarConvienenMapa\(admin: SupabaseClient, ahora: Date = new Date\(\), regla = false\)/.test(guardado)
    || !/universoDeLaNoche\(admin, FILTROS_GLOBALES\.pie, FILTROS_GLOBALES\.plazo, ahora, regla\)/.test(guardado) || !/\{ key: claveConvienen\(regla\), value:/.test(guardado))
    F("10 · el número de la regla no se cuenta con la regla sobre el mismo universo, o no va a su propia fila");
  const cron = codigo("src/app/api/cron/activo-avisos/route.ts");
  if (!/const convienenRegla = !dry && comparacion && cola === 0 \? await guardarConvienenMapa\(sb, ahora, true\)\.catch\(\(\) => null\) : null;/.test(cron))
    F("10 · activo-avisos no guarda el número de la regla con la cola en cero (o lo guarda en dry, o con la regla apagada)");
  if (/guardarConvienenMapa\([^)]*true/.test(codigo("src/app/api/cron/evaluar-avisos/route.ts"))) F("10 · la evaluación de la noche guarda el número de la regla antes de que exista el nivel del día");

  // ── 11 · las cachés y el pedido ──
  if (JSON.stringify(argRegla(false)) !== "[]" || JSON.stringify(argRegla(true)) !== "[true]") F("11 · argRegla no deja la clave de antes apagada");
  if (JSON.stringify(conRegla(false)) !== "{}" || JSON.stringify(conRegla(true)) !== '{"regla":true}') F("11 · conRegla no deja el pedido de antes apagado");
  const sitios: Array<[string, RegExp, RegExp]> = [
    ["src/lib/explorar/portal-cache.ts", /\["explorar-noche-v4"\]/, /parte !== "no" \? nocheDeSello\(n, pie, plazo, \.\.\.argRegla\(regla\)\) : Promise\.resolve\(null\)/],
    ["src/lib/explorar/portal-cache.ts", /\["explorar-noche-no-v1"\]/, /noConvieneDeSello\(n, pie, \.\.\.argRegla\(regla\)\)/],
    ["src/lib/asesoria/servidor.ts", /\["asesoria-universo-v4"\]/, /\(await universoCacheado\(\.\.\.argRegla\(regla\)\)\)\.map\(candidatoDeFila\)/],
    // ⚠ ACTA 16-dic-2026 (tanda 5): el tope del enlace se valida con la regla (esTopeDelEnlace: 15 % solo con ella); la clave y argRegla siguen.
    ["src/lib/explorar/compartir-servidor.ts", /\["explorar-compartido-v2"\]/, /esTopeDelEnlace\(tope, regla\) \? Number\(tope\) : null, \.\.\.argRegla\(regla\)\)/],
    ["src/lib/deptos/portada.ts", /\["deptos-portada-v5"\]/, /await cacheada\(comuna \?\? "", \.\.\.argRegla\(regla\)\)/],
    ["src/lib/franco-conversa/datos-servidor.ts", /\["franco-conteos-v1"\]/, /const conteosDe = \(regla = false\) => conteosCache\(\.\.\.argRegla\(regla\)\);/],
  ];
  for (const [p, clave, llamada] of sitios) { const s = codigo(p); if (!clave.test(s) || !llamada.test(s)) F(`11 · ${p}: la clave cambió de nombre (invalida al desplegar) o la llamada no suma la regla con argRegla`); }
  if (/conteosCache\(\)/.test(codigo("src/lib/franco-conversa/datos-servidor.ts"))) F("11 · los conteos de Franco se piden sin pasar por la clave con la regla");
  // La noche: apagada, la lectura recibe exactamente los argumentos de antes (cuatro); encendida, la regla en quinto lugar.
  const llamadas: unknown[][] = [];
  const fuentes = { vigente: async () => 7, leerToken: () => null, token: () => "S7", deSello: async (...a: unknown[]) => { llamadas.push(a); return { n: 7, universo: { comunas: [], filas: [] }, negociados: null, noConviene: null }; } };
  await nocheExplorar(20, 30, null, fuentes as never, "todo");
  await nocheExplorar(20, 30, null, fuentes as never, "todo", true);
  if (JSON.stringify(llamadas) !== '[[7,20,30,"todo"],[7,20,30,"todo",true]]') F(`11 · la noche no pide la entrada de antes apagada y otra encendida: ${JSON.stringify(llamadas)}`);
  // La «foto» del pedido a la base: apagada, cada función recibe las mismas claves de siempre, sin `regla`.
  const rpcs: Array<[string, Record<string, unknown>]> = [];
  const adm = adminDeMentira({ rpcs });
  // Una fecha del pasado a propósito: desdeVigente recuerda la última lectura 5 minutos en el módulo, y esa memoria vence solo si el
  // `ahora` siguiente queda más de 5 minutos DESPUÉS. Con una fecha futura, el tier VENTANA-LECTURA (que corre más tarde en el QUICK con
  // el 12-dic) heredaba la lectura vacía de este admin de mentira y salía rojo.
  const ahora = new Date(Date.UTC(2000, 0, 1));
  await todosDeLaNoche(adm, 20, ahora); await universoDeLaNoche(adm, 30, 25, ahora); await negociablesDeLaNoche(adm, 20, ahora);
  const foto = rpcs.map(([fn, a]) => `${fn}(${Object.keys(a).join(",")})`).sort().join(" ");
  if (foto !== "explorar_mapa(comunas,desde,pie,plazo) explorar_mapa_todos(comunas,desde,pie) explorar_negociar(comunas,desde,pie) explorar_negociar(comunas,desde,pie)")
    F(`11 · apagada, el pedido a la base cambió: ${foto}`);
  rpcs.length = 0;
  await todosDeLaNoche(adm, 20, ahora, true); await universoDeLaNoche(adm, 30, 25, ahora, true);
  if (rpcs.length !== 3 || rpcs.some(([, a]) => a.regla !== true)) F(`11 · encendida, alguna función no recibe regla = true: ${JSON.stringify(rpcs.map(([f, a]) => [f, a.regla]))}`);

  // ── 5 · ningún puntaje junto al veredicto con la regla ──
  if (ETIQUETA_REGLA.COMPRAR !== "Comprar" || ETIQUETA_REGLA["AJUSTA SUPUESTOS"] !== "Ajustar" || ETIQUETA_REGLA["BUSCAR OTRA"] !== "No conviene") F("5 · las etiquetas no son «Comprar», «Ajustar» y «No conviene»");
  const tarjeta = codigo("src/app/explorar/tarjeta-pin.tsx");
  const cuerpo = (src: string, inicio: string) => { const i = src.indexOf(inicio); if (i < 0) return ""; const j = src.indexOf("\nexport ", i + inicio.length); return src.slice(i, j < 0 ? undefined : j); };
  const chip = cuerpo(tarjeta, "export function ChipRegla(");
  if (!chip || /puntaje|score|·/.test(chip.replace(/signoVeredicto\(v\)/, ""))) F("5 · el chip de la regla dibuja un puntaje (o no existe)");
  if (!/\{regla \? <ChipRegla v=\{p\.veredicto as Veredicto\} \/> : <ChipVeredicto v=\{p\.veredicto as Veredicto\} puntaje=\{p\.score\} \/>\}/.test(tarjeta)) F("5 · VeredictoDelPin no cambia al chip sin puntaje con la regla (o apagado perdió el de hoy)");
  if (!/\) : regla \? \(\s*<span data-explorar=\{clase === "no" \? "no-conviene" : "veredicto-regla"\}><ChipRegla v=/.test(tarjeta)) F("5 · la tarjeta no dibuja el chip de la regla con la regla encendida");
  if (!/<ChipVeredicto v=\{\(clase === "ajustar" \? "AJUSTA SUPUESTOS" : "COMPRAR"\) as Veredicto\} puntaje=\{sinCuenta \? null : p\.score\} \/>/.test(tarjeta)) F("5 · apagada, la tarjeta perdió el chip de hoy con su puntaje");
  if (!/regla = null \}: \{/.test(tarjeta)) F("5 · la tarjeta no nace con la regla apagada (null) por defecto");
  if (!/\{regla \? VEREDICTO_REGLA\[c\.clase\] : <>\{VEREDICTO\[c\.clase\]\}\{c\.score != null && c\.clase !== "no" \? ` · \$\{c\.score\}` : ""\}<\/>\}/.test(codigo("src/app/explorar/comparar-mapa-vista.tsx"))) F("5 · la fila «Veredicto» de la comparación lleva puntaje con la regla");
  if (!/return NextResponse\.json\(\{ veredicto: nivel, score: null, flujo: s\.flujo, cuota: s\.cuota \}/.test(codigo("src/app/api/explorar/recalcular/route.ts"))) F("5 · la sonda con la regla no deja el veredicto del nivel (o devuelve un puntaje)");
  if (!/flujo, clase: nivel === "COMPRAR" \? "comprar" : objetivo != null \? "ajustar" : "no", score: null,/.test(codigo("src/lib/franco-conversa/comparar-mapa-servidor.ts"))) F("5 · los pines del servidor con la regla llevan puntaje");
  const filas = (o: Partial<FilasGuardado["evaluacion"]> & { regla?: FilasGuardado["regla"] }): FilasGuardado => ({
    avisoId: "a1", comuna: "Ñuñoa", m2: 52, tipologia: "2D2B", activo: true, informeId: null, resumen: null, regla: o.regla ?? null,
    evaluacion: { precioUF: 3250, veredicto: "COMPRAR", score: 84, flujo: -78000, arriendo: 620000, venta: null, ...o },
  });
  const gHoy = guardadoDeFilas(filas({}));
  const gRegla = guardadoDeFilas(filas({ nivel: "Comprar", regla: { aporte: 100000 } }));
  if (!/84/.test(lineaGuardado(gHoy))) F(`5 · apagada, la línea de Guardados perdió el puntaje de hoy: «${lineaGuardado(gHoy)}»`);
  if (/84/.test(lineaGuardado(gRegla)) || gRegla.score !== null || lineaGuardado(gRegla) !== "Comprar · Pones al mes $78.000") F(`5 · con la regla, la línea de Guardados no es «Comprar · Pones al mes $78.000»: «${lineaGuardado(gRegla)}»`);
  const vRegla = tablaComparacion([gRegla, gRegla], 39000).find((f) => f.dato === "Veredicto")?.valores ?? [];
  if (vRegla.some((v) => v !== "Comprar")) F(`5 · la comparación de Guardados con la regla lleva puntaje: ${JSON.stringify(vRegla)}`);

  // ── 6 · el gris por aporte ──
  const grises: Array<[Parameters<typeof grisPorAporte>[0], boolean]> = [
    [{ comprar: true, flujo: -120000, aporte: 100000 }, true], [{ comprar: true, flujo: -100000, aporte: 100000 }, false], [{ comprar: true, flujo: -100001, aporte: 100000 }, true],
    [{ comprar: true, flujo: -78000, aporte: 100000 }, false], [{ comprar: true, flujo: 50000, aporte: 0 }, false], [{ comprar: true, flujo: -1, aporte: 0 }, true],
    [{ comprar: true, flujo: -120000, aporte: null }, false], [{ comprar: true, flujo: -120000, aporte: 100000, todos: true }, false],
    [{ comprar: false, flujo: -900000, aporte: 100000 }, false], [{ comprar: true, flujo: null, aporte: 100000 }, false],
  ];
  for (const [c, e] of grises) if (grisPorAporte(c) !== e) F(`6 · grisPorAporte(${JSON.stringify(c)}) da ${!e}`);
  const tGris = titularComprar({ flujo: -120000, aporte: 100000 });
  if (tGris?.titular !== "Tendrías que poner más de lo que quieres al mes." || tGris.linea !== "Tu perfil dice hasta $100.000." || tGris.gris !== true) F(`6 · la razón del gris no es la de la lámina 19a: ${JSON.stringify(tGris)}`);
  const tDentro = titularComprar({ flujo: -78000, aporte: 100000 });
  if (tDentro?.titular !== "Conviene y pones plata al mes." || tDentro.linea !== "Está dentro de lo que pondrías: hasta $100.000." || tDentro.gris) F(`6 · el titular de un Comprar dentro no es el de la lámina 19: ${JSON.stringify(tDentro)}`);
  if (titularComprar({ flujo: -120000, aporte: null }) !== null) F("6 · sin perfil, la tarjeta lleva titular de perfil");
  if (titularComprar({ flujo: -120000, aporte: 100000, todos: true })?.gris !== false) F("6 · con «Muéstrame todos», la tarjeta va en gris");
  // ⚠ ACTA 14-dic-2026 (revisión de la tanda 3): los titulares del que se paga solo y del que deja plata quedaron aprobados y se muestran,
  // sin segunda línea; lo que redondea a $0 al mes es «no pones plata».
  const tCero = titularComprar({ flujo: -400, aporte: 100000 }), tSobra = titularComprar({ flujo: 40000, aporte: 100000 });
  if (TITULAR_SE_PAGA.cero !== "Conviene y no pones plata al mes." || TITULAR_SE_PAGA.sobra !== "Conviene y te sobra plata al mes.") F("6 · los titulares del que se paga solo no son los aprobados");
  if (tCero?.titular !== TITULAR_SE_PAGA.cero || tCero.linea !== "" || tCero.gris || tSobra?.titular !== TITULAR_SE_PAGA.sobra || tSobra.linea !== "" || tSobra.gris)
    F(`6 · un Comprar que se paga solo o deja plata no lleva su titular aprobado: ${JSON.stringify([tCero, tSobra])}`);
  if (titularComprar({ flujo: 40000, aporte: null }) !== null) F("6 · un Comprar que deja plata, sin perfil, lleva titular");
  if (!/\{tit\.linea && <span data-explorar="regla-linea">\{tit\.linea\}<\/span>\}/.test(tarjeta)) F("6 · la tarjeta dibuja una segunda línea vacía en el que se paga solo");
  if (JSON.stringify(grisGuardado(guardadoDeFilas(filas({ nivel: "Comprar", flujo: -150000, regla: { aporte: 100000 } })))) !== JSON.stringify({ titular: "Tendrías que poner más de lo que quieres al mes.", linea: "Tu perfil dice hasta $100.000." })) F("6 · un guardado que pasa el aporte no va en gris con su razón");
  if (grisGuardado(guardadoDeFilas(filas({ nivel: "Comprar", flujo: -150000, regla: { aporte: null } }))) !== null || grisGuardado(gHoy) !== null) F("6 · un guardado sin perfil (o con la regla apagada) va en gris");
  const cliente = codigo("src/app/explorar/explorar-cliente.tsx");
  if (!/if \(!reglaMapa \|\| reglaMapa\.aporte == null \|\| sinCuenta \|\| !p \|\| filtroAsesoria\?\.todos\) return false;/.test(cliente)
    || !/return grisPorAporte\(\{ comprar: claseDePin\(p\) === "comprar", flujo: p\.flujo, aporte: reglaMapa\.aporte \}\);/.test(cliente)
    || !/\.map\(\(it, i\) => \(filtroAsesoria\?\.grises\?\.has\(it\.id\) \|\| \(it\.clase === "comprar" && esGrisAporte\(todos\[i\]\)\)/.test(cliente))
    F("6 · los pines no van en gris por aporte con la misma regla (o van en gris sin perfil, sin regla o con «Muéstrame todos»)");
  if (!/const tit = regla && clase === "comprar" && !sinCuenta && !analizadoAqui \? titularComprar\(\{ flujo: flujoVisto, aporte: regla\.aporte, todos: regla\.todos \}\) : null;/.test(tarjeta)) F("6 · la tarjeta no arma el titular con el aporte del perfil y «Muéstrame todos»");

  // ── 7 · «Pones al mes» sin signo, «Te sobran» con «+» ──
  // ⚠ ACTA 14-dic-2026: las cifras de cada mes, a miles («+$79.081» se dice «+$79.000»; lo que redondea a cero, «$0» sin signo).
  const m7: Array<[number, string, string]> = [[-78000, "Pones al mes", "$78.000"], [-1234567, "Pones al mes", "$1.235.000"], [79081, "Te sobran al mes", "+$79.000"], [0, "Te sobran al mes", "$0"], [-499, "Te sobran al mes", "$0"], [-77600, "Pones al mes", "$78.000"]];
  for (const [f, et, tx] of m7) { const c = cifraMesRegla(f); if (c?.etiqueta !== et || c.texto !== tx) F(`7 · el mes de ${f} dice «${c?.etiqueta} ${c?.texto}», no «${et} ${tx}»`); }
  if (cifraMesRegla(null) !== null) F("7 · sin flujo, la celda inventa una cifra");
  if (REGLA_TARJETA_COPY.publicado !== "Publicado" || REGLA_TARJETA_COPY.arriendo !== "Arriendo estimado" || REGLA_TARJETA_COPY.rinde !== "Rinde al año (bruto)") F("7 · los nombres de las celdas no son los de la lámina 19");
  if (rindeBrutoRegla(620000, 3250, 39500) !== "5,8 %") F(`7 · «Rinde al año (bruto)» no es el arriendo de un año sobre el precio: ${rindeBrutoRegla(620000, 3250, 39500)}`);
  const franjaRegla = tarjeta.slice(tarjeta.indexOf('data-regla="1" data-n='), tarjeta.indexOf('data-regla="1" data-n=') + 3000);
  // La secuencia entera de rótulos de la franja (sin cuenta, borrosa; con cuenta, con cifras): las dos ramas en el orden de la lámina.
  const rotulos = (franjaRegla.slice(0, franjaRegla.indexOf("</div>\n                  ) : (") > 0 ? franjaRegla.indexOf("</div>\n                  ) : (") : undefined).match(/REGLA_TARJETA_COPY\.(publicado|arriendo|rinde|pones)/g) ?? []).join(",");
  if (rotulos !== "REGLA_TARJETA_COPY.publicado,REGLA_TARJETA_COPY.arriendo,REGLA_TARJETA_COPY.rinde,REGLA_TARJETA_COPY.pones,REGLA_TARJETA_COPY.arriendo,REGLA_TARJETA_COPY.rinde,REGLA_TARJETA_COPY.pones")
    F(`7 · las cuatro celdas de la regla no van en el orden de la lámina: ${rotulos}`);
  if (!/\{flujoVisto === undefined \? "…" : cifraRegla\?\.texto \?\? "—"\}/.test(franjaRegla) || /Math\.abs/.test(franjaRegla)) F("7 · la cuarta celda de la regla no usa cifraMesRegla");

  // ── 8 · el precio objetivo solo con rebaja de 15 % o menos ──
  const m8: Array<[number, number | null, number | null]> = [[3250, 5.8, precioRecomendadoUF(3250, 5.8)], [3250, 15, precioRecomendadoUF(3250, 15)], [3250, 0.3, precioRecomendadoUF(3250, 0.3)], [3250, 15.1, null], [3250, 40, null], [3250, null, null], [3250, 0, null]];
  for (const [p, d, e] of m8) if (precioObjetivoUF(p, d) !== e) F(`8 · precioObjetivoUF(${p}, ${d}) da ${precioObjetivoUF(p, d)}, no ${e}`);
  if (REGLA_TARJETA_COPY.convieneDesde(3062) !== "Conviene desde UF 3.062") F("8 · el texto no es «Conviene desde UF X»");
  const gAj = guardadoDeFilas(filas({ veredicto: "AJUSTA SUPUESTOS", nivel: "Ajustar", rebajaPct: 5.8, regla: { aporte: 100000 } }));
  const gAjSin = guardadoDeFilas(filas({ veredicto: "AJUSTA SUPUESTOS", nivel: "Ajustar", rebajaPct: null, regla: { aporte: 100000 } }));
  if (lineaGuardado(gAj) !== `Ajustar · Conviene desde UF ${precioRecomendadoUF(3250, 5.8).toLocaleString("es-CL")} · Pones al mes $78.000` || /Conviene desde/.test(lineaGuardado(gAjSin))) F(`8 · Guardados no dice el precio objetivo solo con rebaja de 15 % o menos: «${lineaGuardado(gAj)}» / «${lineaGuardado(gAjSin)}»`);
  const cl = clasesDeLaRegla({ pines: [{ avisoId: "c" }], negociados: [{ avisoId: "a", neg: { d: 5.8, p: 3062 } }], noConviene: [{ avisoId: "n" }] } as never);
  if (cl.get("c")?.clase !== "comprar" || cl.get("a")?.clase !== "ajustar" || cl.get("n")?.clase !== "no") F(`8 · las clases de la noche con la regla no salen de sus tres listas: ${JSON.stringify([...cl])}`);
  if (!/const objetivo = conCifrasNegociado\(p\) \? precioObjetivoUF\(p\.precioUF, p\.neg\.d\) : null;\s*if \(objetivo == null && conCifrasNegociado\(p\)\) return null;/.test(tarjeta)) F("8 · la tarjeta muestra un precio objetivo sin pasar por el tope de 15 %");

  // ── 9 · sin «pide» ni «piden» en el texto nuevo ──
  const frases = [
    quienGanaRegla([{ nombre: "Ñuñoa", clase: "comprar", flujo: -50000, precioUF: 3000 }, { nombre: "Macul", clase: "comprar", flujo: -90000, precioUF: 3100 }] as DeptoCmpRegla[]),
    quienGanaRegla([{ nombre: "Ñuñoa", clase: "comprar", flujo: -50000, precioUF: 3000 }, { nombre: "Macul", clase: "ajustar", flujo: -20000, precioUF: 3100, convieneDesdeUF: 2900 }] as DeptoCmpRegla[]),
    quienGanaRegla([{ nombre: "Ñuñoa", clase: "ajustar", flujo: -50000, precioUF: 3000 }, { nombre: "Macul", clase: "no", flujo: null, precioUF: 3100 }] as DeptoCmpRegla[]),
    quienGanaRegla([{ nombre: "Ñuñoa", clase: "comprar", flujo: -50000, precioUF: 3000 }, { nombre: "Macul", clase: "comprar", flujo: -52000, precioUF: 3100 }] as DeptoCmpRegla[]),
  ];
  if (!/con el que pones menos al mes/.test(frases[0]) || !/^El de Ñuñoa/.test(frases[0])) F(`9 · la frase a igual nivel no es «con el que pones menos al mes»: «${frases[0]}»`);
  // ⚠ RETOQUE A3 (14-dic-2026): «pones $50.000 al mes, contra $90.000», sin repetir «pones»; con signos distintos, cada uno con su verbo.
  if (frases[0] !== "El de Ñuñoa, con el que pones menos al mes: pones $50.000 al mes, contra $90.000 en el de Macul.") F(`9 · la frase a igual nivel repite el verbo o cambió: «${frases[0]}»`);
  const signos = quienGanaRegla([{ nombre: "Ñuñoa", clase: "comprar", flujo: 30000, precioUF: 3000 }, { nombre: "Macul", clase: "comprar", flujo: -40000, precioUF: 3100 }] as DeptoCmpRegla[]);
  if (!/te sobran \$30\.000 al mes, contra pones \$40\.000 al mes en el de Macul/.test(signos)) F(`9 · con signos distintos la frase no dice el verbo de cada uno: «${signos}»`);
  // ⚠ ACTA 14-dic-2026: un depto no «dice»: «El de X conviene al precio publicado; el de Y, desde UF Z.»
  if (frases[1] !== "El de Ñuñoa conviene al precio publicado; el de Macul, desde UF 2.900.") F(`9 · en la comparación no gana primero el nivel (o la frase no es la aprobada): «${frases[1]}»`);
  if (frases[2] !== "El de Ñuñoa conviene solo con un precio bastante menor; el de Macul no conviene a ese precio.") F(`9 · la frase entre un Ajustar y un No conviene es «${frases[2]}»`);
  for (const s of frases) if (/\b[Ee]l de [^;,.]+ dice\b/.test(s)) F(`9 · la frase de la comparación dice que un depto «dice»: «${s}»`);
  const nuevos = [codigo("src/lib/regla-comprar/tarjeta.ts"), codigo("src/lib/regla-comprar/mapa.ts"), ...frases, lineaGuardado(gRegla), lineaGuardado(gAj),
    ...[tGris, tDentro].flatMap((t) => (t ? [t.titular, t.linea] : [])), ...Object.values(TITULAR_SE_PAGA)];
  for (const s of nuevos) if (/\bpiden?\b/i.test(s)) F(`9 · texto nuevo con «pide»: «${s.match(/.{0,40}\bpiden?\b.{0,40}/i)?.[0]}»`);

  // ── 9b · el flujo al plazo del perfil no se pide sin ids (14-dic-2026: comparar pasa [] y la ruta responde 400 en la consola) ──
  {
    const hook = codigo("src/app/explorar/tarjeta-pin.tsx").match(/export function useFlujoPlazo[^]*?\r?\n}\r?\n/)?.[0] ?? "";
    if (!hook || !/const clave = [^;\n]*ids\.length > 0[^;\n]*;/.test(hook) || !/if \(!clave\) return;/.test(hook)) F("9b · useFlujoPlazo pide el flujo al plazo con la lista de ids vacía (400 en la consola)");
  }

  // ── 10 · LA REVISIÓN DEL 14-DIC-2026 (tanda 3, correcciones 1 a 8) ──
  // 1 · «Pones al mes» nunca en rojo con la regla: ni en la tarjeta, ni en la lista, ni en la comparación, ni en Guardados.
  if (/ex-neg/.test(franjaRegla.slice(0, franjaRegla.indexOf(") : ("))) || /cifraRegla\?\.pones \?/.test(tarjeta)) F("10 · la cuarta celda de la regla va en rojo");
  const lista = codigo("src/app/explorar/lista-portal.tsx");
  // (15-dic-2026: el rótulo lleva el plazo si no es 30, §12) Sigue sin rojo: la etiqueta y la cifra, sin `ex-neg`.
  if (!/\{conPlazo\(c\.etiqueta, plazo\)\} <b>\{c\.texto\}<\/b>/.test(lista)) F("10 · «Pones al mes» de la lista va en rojo (o no usa cifraMesRegla)");
  // 2 · «Rinde al año (bruto)» también en la comparación y en Guardados, con la regla
  const cmpVista = codigo("src/app/explorar/comparar-mapa-vista.tsx");
  if (!/<dt>\{regla \? REGLA_TARJETA_COPY\.rinde : K\.rinde\}<\/dt>/.test(cmpVista)) F("10 · la comparación con la regla no dice «Rinde al año (bruto)»");
  if (!/const m = regla \? cifraMesRegla\(c\.flujo\) : null;/.test(cmpVista)) F("10 · la comparación con la regla no redondea lo del mes a miles (cifraMesRegla)");
  const tablaG = tablaComparacion([gRegla], 39500);
  if (!tablaG.some((f) => f.dato === "Rinde al año (bruto)") || tablaG.find((f) => f.dato === "Al mes")?.valores[0] !== celdaMesRegla(gRegla.flujo)) F(`10 · la tabla de Guardados con la regla no dice «Rinde al año (bruto)» o no redondea el mes: ${JSON.stringify(tablaG)}`);
  // 3 · las cifras de una fila, a la misma altura
  const css = codigo("src/app/explorar/explorar.css");
  if (!/\.ex-franja\[data-regla\] \.ex-cifra \{ justify-content: space-between; \}/.test(css) || !/\.ex-franja\[data-regla\] \{ align-items: stretch; \}/.test(css)) F("10 · las cifras de la franja de la regla no quedan alineadas en la fila");
  // 7 · un Ajustar sin precio objetivo (rebaja de más de 15 %) es «No conviene» también en Guardados, como en el mapa
  if (gAjSin.veredicto !== "BUSCAR OTRA" || lineaGuardado(gAjSin) !== "No conviene") F(`10 · un Ajustar con rebaja de más de 15 % en Guardados no es «No conviene»: ${gAjSin.veredicto} / «${lineaGuardado(gAjSin)}»`);
  if (gAj.veredicto !== "AJUSTA SUPUESTOS") F("10 · un Ajustar con rebaja de 15 % o menos dejó de ser Ajustar en Guardados");

  // ── 11 · FRANCO CON LA REGLA (tanda 4) ──
  const OPC = { str: false, pie: 20, plazo: 30, puntoMuertoS: 0 };
  const charla = (cols: DeptoCmpMapa[], texto: string, regla: boolean, cond: { pie: number; plazo: number } = OPC) => {
    const e = estadoInicial({ cuenta: true });
    const ids = cols.map((d) => d.avisoId);
    // La comparación ya abierta en el hilo (con sus nombres, para «el de Ñuble»), como queda tras el evento «comparo».
    e.cmpMapa = { ids, turno: e.turno, ultimo: null, nombres: cols.map((d) => d.nombre) };
    const plan = planComparar({ tipo: "dice", texto }, e, ids, [], regla);
    return { plan, r: plan ? respuestaComparar(plan, e, cols, { ...OPC, ...cond }) : null };
  };
  const textoMsjs = (ms: readonly MensajeFranco[]) => ms.map((m) => ("texto" in m ? m.texto : "")).join(" ");
  const dichos: string[] = [];
  for (const c of CASOS_REGLA) {
    const { plan, r } = charla(c.cols, c.texto, true, c.cond);
    if (!plan || !r) { F(`11 · ${c.id} «${c.texto}» no se contesta sobre la comparación`); continue; }
    if (c.tabla) {
      // Corrección A4 (14-dic-2026): primero la línea que dice qué se mira, después la tabla, sin texto debajo.
      const [l0, t] = r.mensajes;
      const g = c.cols[0].regla!.ganancias!;
      if (r.mensajes.length !== 2 || l0?.tipo !== "texto" || t?.tipo !== "comparacion" || t.texto !== "") { F(`11 · ${c.id} «${c.texto}» no responde con la línea y después la tabla: ${JSON.stringify(r.mensajes)}`); continue; }
      if (t.titulo !== "Si el depto sube de valor" || t.columnas.join("|") !== "Del depto|De tu plata") F(`11 · ${c.id} la tabla no es la de la lámina 20a: «${t.titulo}» ${t.columnas.join("|")}`);
      if (t.filas.map((f) => f.k).join("|") !== "sube 1 %|sube 3 %|sube 5 %") F(`11 · ${c.id} las filas no van 1 %, 3 %, 5 % (el 1 % primero): ${t.filas.map((f) => f.k).join("|")}`);
      const p1 = (x: number | null) => (x == null ? "—" : `${(Math.round(x * 10) / 10).toLocaleString("es-CL", { minimumFractionDigits: 1 })} %`);
      if (t.filas.map((f) => `${f.a}/${f.b}`).join("|") !== [g.depto.g1, g.depto.g3, g.depto.g5].map((x, i) => `${p1(x)}/${p1([g.plata.g1, g.plata.g3, g.plata.g5][i])}`).join("|")) F(`11 · ${c.id} las cifras no son las de cada columna: ${JSON.stringify(t.filas)}`);
      // Corrección A2: una sola condición por conversación — el pie y el plazo de la tarjeta de comparación, y lo del mes es su cifra.
      const cond = c.cond ?? OPC;
      const pon = (Math.round(-(c.cols[0].flujo ?? 0) / 1000) * 1000).toLocaleString("es-CL");
      const linea = `Lo que ganaría al año el de ${c.cols[0].nombre}, con pie ${cond.pie} % a ${cond.plazo} años: pones $${pon} al mes.`;
      const tjC = tarjetaCmpMapa(c.cols, { str: false, ...cond });
      const mesTarjeta = tjC.filas.find((f) => f.k === "Pones al mes")?.v[0];
      if (!("texto" in l0) || l0.texto !== linea) F(`11 · ${c.id} la línea no es «${linea}»: «${"texto" in l0 ? l0.texto : ""}»`);
      if (mesTarjeta !== `$${pon}` || !tjC.nota?.includes(`pie ${cond.pie} % a ${cond.plazo} años`)) F(`11 · ${c.id} la tabla y la tarjeta de arriba no dicen la misma condición: ${mesTarjeta} · ${tjC.nota}`);
      dichos.push("texto" in l0 ? l0.texto : "", t.titulo, ...t.filas.map((f) => f.k));
      continue;
    }
    const txt = textoMsjs(r.mensajes);
    dichos.push(txt);
    // ⚠ RETOQUES A1 y A2 (14-dic-2026): Franco habla en primera persona, y «¿cuál me conviene?» va en UN globo (el «ninguno» salía en dos).
    if (/\bFranco (?:supone|no tiene|cree|calcula|usa|estima|mira)\b/.test(txt)) F(`11 · ${c.id} Franco se nombra en tercera persona: «${txt}»`);
    if (/cu[aá]l me conviene/i.test(c.texto) && r.mensajes.filter((m) => m.tipo === "texto").length !== 1) F(`11 · ${c.id} «${c.texto}» no va en un solo globo: ${JSON.stringify(r.mensajes)}`);
    for (const re of c.si) if (!re.test(txt) && !r.mensajes.some((m) => "texto" in m && re.test(m.texto))) F(`11 · ${c.id} (${c.nota}) no dice ${re}: «${txt}»`);
    for (const re of c.no) if (re.test(txt)) F(`11 · ${c.id} (${c.nota}) dice ${re}: «${txt}»`);
  }
  // Con la regla la tarjeta del hilo: «Rinde al año (bruto)», lo del mes sin signo y el veredicto sin puntaje.
  const tj = tarjetaCmpMapa([R_A, R_B], OPC);
  const kTj = tj.filas.map((f) => f.k).join("|");
  if (kTj !== "Publicado|Arriendo estimado|Rinde al año (bruto)|Pones al mes|Veredicto" || tj.filas[3].v.join("|") !== "$95.000|$180.000" || tj.filas[4].v.join("|") !== "Comprar|Ajustar") F(`11 · la tarjeta del hilo con la regla no es la de la vista: ${JSON.stringify(tj.filas)}`);
  // Sus 3 con la regla: «pones», nunca «pide» ni el puntaje; el tema «qué es convenir», sin la nota. Y apagado, el texto de hoy.
  for (const regla of [true, false]) {
    const ctx = { ...ctxBanco(), ...(regla ? { regla: true } : {}) };
    const cs = ctx.universo.filter((x) => (x.flujo[30] ?? 0) < 0).slice(0, 3);
    const e = estadoInicial({ cuenta: true });
    e.mirando = { ...e.mirando, tres: cs.map((x) => x.id), porQue: { [cs[0].id]: "pide_menos", [cs[1].id]: "otro" } };
    const maxF = cs.reduce((a, b) => ((b.flujo[30] ?? -1e9) > (a.flujo[30] ?? -1e9) ? b : a));
    const tres = [razonTres(e, ctx, cs, cs[0]) ?? "", razonTres(e, ctx, cs, cs[1]) ?? "", razonCorta("pide_menos", cs[0], cs, 30, regla), razonCorta("otro", cs[0], cs, 30, regla), ...razonesEntre(e, ctx, cs, maxF)];
    const tv = decidir(estadoInicial({ cuenta: true }), { tipo: "dice", texto: "¿Cómo se calcula si un depto conviene?" }, ctx);
    const tema = tv.decision.partes.map((x) => textoDe(x, tv.estado.turno)).join(" ");
    if (regla) {
      dichos.push(...tres, tema);
      if (!/pones menos al mes/.test(tres[0]) || !/pones menos al mes/.test(tres[2]) || !/pones menos al mes/.test(tres[4] ?? "")) F(`11 · sus 3 con la regla no dicen «pones menos al mes»: ${JSON.stringify(tres)}`);
      if (tres.some((s) => /puntaje|\bnota\b/.test(s))) F(`11 · sus 3 con la regla hablan del puntaje: ${JSON.stringify(tres)}`);
      if (!tv.decision.partes.some((x) => x.p === "tema_conviene_regla") || /nota|de 1 a 100|pie 20/.test(tema)) F(`11 · «qué es convenir» con la regla no es el de la regla: «${tema.slice(0, 160)}»`);
    } else {
      if (tres[0] !== "es de los que menos te piden al mes ($160.000 al mes)" || tres[1] !== "tiene el mejor puntaje de los que quedaban" || tres[2] !== "el que menos te pide al mes" || tres[3] !== "otro con buen puntaje") F(`11 · apagada, sus 3 cambiaron de texto: ${JSON.stringify(tres)}`);
      if (!tv.decision.partes.some((x) => x.p === "tema_conviene")) F("11 · apagada, «qué es convenir» dejó de ser el de hoy");
    }
  }
  for (const s of dichos) { const p = pideAlMes(s); if (p) F(`11 · con la regla Franco dice «${p}» de lo que cuesta un depto al mes: «${s.slice(0, 140)}»`); }
  if (!pideAlMes("es el que menos te pide al mes") || pideAlMes("los usados piden el pie al contado")) F("11 · pideAlMes no distingue «te pide al mes» de «piden el pie al contado»");
  // Apagada: «muéstrame las ganancias» no es una pregunta de la comparación, «¿por qué conviene…?» se lee como hoy y la tarjeta lleva el puntaje.
  if (preguntaCmp("muéstrame las ganancias") !== null || preguntaCmp("¿por qué conviene el de Ñuble?") !== "conviene" || preguntaCmp("¿por qué no llega?") !== null) F("11 · apagada, el clasificador de la comparación cambió");
  if (preguntaCmp("muéstrame las ganancias", true) !== "ganancias" || preguntaCmp("¿por qué conviene el de Ñuble?", true) !== "conviene_por") F("11 · con la regla, el clasificador no reconoce la tabla o el porqué");
  const tjHoy = tarjetaCmpMapa([COL_A, COL_B], OPC);
  if (tjHoy.filas[4].v.join("|") !== "Comprar · 74|Ajustar · 58" || tjHoy.filas[3].v.join("|") !== "−$95.000|−$180.000") F(`11 · apagada, la tarjeta del hilo cambió: ${JSON.stringify(tjHoy.filas)}`);
  const hoy = charla([COL_A, COL_B], "muéstrame las ganancias", false);
  if (hoy.plan?.tipo === "pregunta" && hoy.plan.q === "ganancias") F("11 · apagada, «muéstrame las ganancias» arma la tabla de la regla");
  // El texto de «qué es convenir», el de la corrección A3 (14-dic-2026), tal cual.
  // ⚠ ACTA 15-dic-2026 (el margen en el arriendo, texto aprobado por Fabrizio): suma una frase al final, «Y tiene que seguir conviniendo
  // aunque el arriendo salga 10 % más bajo.». El resto del texto de la A3 no cambia.
  // ⚠ ACTA 15-dic-2026 (revisión de la tanda 5, orden aprobado por Fabrizio): la frase del margen va DESPUÉS de la prueba y ANTES de
  // «No depende de tu pie ni de tu plazo.», que cierra.
  const TEMA_A3 = "Un depto conviene cuando deja ganancia aunque suba poco de valor. La prueba: si sube solo lo esperable en su comuna, tiene que ganar al año más que la tasa del crédito más medio punto. Y tiene que seguir conviniendo aunque el arriendo salga 10 % más bajo. No depende de tu pie ni de tu plazo.";
  { const tv = decidir(estadoInicial({ cuenta: true }), { tipo: "dice", texto: "¿Cómo se calcula si un depto conviene?" }, { ...ctxBanco(), regla: true });
    const tema = tv.decision.partes.filter((x) => x.p === "tema_conviene_regla").map((x) => textoDe(x, tv.estado.turno)).join(" ");
    if (tema !== TEMA_A3) F(`11 · «qué es convenir» no es el texto de la corrección A3: «${tema}»`); }
  // La tabla va sin burbuja debajo (su línea va antes): la conversación no dibuja un texto vacío.
  if (!/<TarjetaComparacion m=\{x\.m\} \/>[^<]{0,40}\{texto \? <p className="as-bf"/.test(codigo("src/app/explorar/asesoria/conversacion.tsx"))) F("11 · la comparación en la conversación dibuja una burbuja vacía bajo la tabla");
  // «De tu plata» en vivo, con el pie y el plazo de la vista (corrección A2): el servidor los toma de la tarjeta, no del perfil.
  const srvCmp = codigo("src/lib/franco-conversa/comparar-mapa-servidor.ts");
  // ⚠ ACTA 16-dic-2026 (tanda 9, la tasa del mapa; docs/motor/regla-comprar-tanda-9.md): las condiciones de la tabla suman la tasa del mapa con finConTasa (sin
  // tasa devuelve el mismo objeto de antes: lo prueba §22 con la llamada exacta).
  if (!/const fin = finConTasa\(\{ piePct: condVista\.pie, plazo: condVista\.plazo \}, p\.tasa\);/.test(srvCmp) || !/return \{ cols, \.\.\.condVista \};/.test(srvCmp)) F("11 · la tabla no se calcula con el pie y el plazo que dice la tarjeta de comparación");
  if (/finDelPerfil|inv_perfiles/.test(codigo("src/lib/activo/vivo-servidor.ts"))) F("11 · «De tu plata» vuelve a leer el pie del perfil (dos condiciones en una conversación)");
  // «Pones al mes» coherente con el mapa: con pie 20 % la columna del plazo que lee el mapa (flujo-plazo-servidor.ts), y la noche manda.
  for (const p of [30, 25, 20, 15]) if (columnaFlujo(20, p) !== COLUMNA_FLUJO_PLAZO[p]) F(`11 · con pie 20 % a ${p} años la tabla no lee la columna del mapa`);
  if (columnaFlujo(10, 30) !== "flujo_10" || columnaFlujo(10, 25) !== null) F("11 · la columna de la noche con otro pie no es la que guarda la noche");
  const vivoSrc = codigo("src/lib/activo/vivo-servidor.ts");
  if (!/return \{ depto, plata: tir, flujo: noche \?\? flujo, flujoVivo: flujo, fin \};/.test(vivoSrc)) F("11 · gananciasVivo (el informe, tanda 7) no dice el «Pones al mes» de la noche cuando lo tiene");
  // ⚠ ACTA 16-dic-2026 (tanda 9, la tasa del mapa; docs/motor/regla-comprar-tanda-9.md): «De tu plata» corre con insumosConTasa(a.x, fin.tasa), que sin tasa
  // devuelve los mismos insumos (§22). Sigue siendo la misma corrida que el cron: plataYFlujo.
  if (!/const \{ tir, flujo \} = plataYFlujo\(insumosConTasa\(a\.x, fin\.tasa\), a\.baseUF, fin\.piePct, fin\.plazo\);/.test(vivoSrc)) F("11 · «De tu plata» no sale de la misma corrida que el cron (plataYFlujo)");
  const ra = codigo("src/lib/activo/regla-activo.ts");
  if (!/export function tirPlataPropia\([^)]*\): TirPlata \{\s*return plataYFlujo\(x, baseUF, pie, plazo\)\.tir;/.test(ra)) F("11 · el cron y la tabla no usan la misma función (tirPlataPropia ≠ plataYFlujo)");

  // ── 12 · CORRECCIONES DEL 15-DIC-2026 (tras la tanda 4) ──
  // (a) AJUSTAR HASTA 15 %: con la regla, la capa llega a la rebaja de la regla (15 %) en el mapa, la lista, la barra y el total —con el
  // tope viejo de 10 %, 2.538 Ajustar con rebaja de 10 a 15 % no se veían ni se contaban—. Apagada, el descuento máximo de siempre.
  {
    const ahora = new Date();
    const alta = Math.floor(ahora.getTime() / 1000) - 3600;
    const neg = (id: string, d: number) => negociadoDeFila([id, "Ñuñoa", -33.45, -70.6, 50, 2, 1, 3000, null, -50000, 600000, "usado", alta, d, Math.round(3000 * (1 - d / 100)), null, null]);
    const capa = [neg("00000000-0000-4000-8000-000000000004", 4), neg("00000000-0000-4000-8000-000000000008", 8), neg("00000000-0000-4000-8000-000000000012", 12), neg("00000000-0000-4000-8000-000000000015", 15)];
    const sinR = negociadosVisibles(capa, FILTROS_GLOBALES, new Set(), ahora).length, conR = negociadosVisibles(capa, FILTROS_GLOBALES, new Set(), ahora, true).length;
    if (sinR !== 2) F(`12 · apagada, la capa no es la de siempre (hasta ${FILTROS_GLOBALES.negociar} %): ${sinR} de 4`);
    if (conR !== 4) F(`12 · con la regla, la capa no llega a los Ajustar con rebaja de hasta 15 %: ${conR} de 4`);
    if (topeVisible(FILTROS_GLOBALES, true) !== REBAJA_MAX_OBJETIVO_PCT || topeVisible(FILTROS_GLOBALES, false) !== FILTROS_GLOBALES.negociar || topeVisible({ ...FILTROS_GLOBALES, modalidad: "str" }, true) !== FILTROS_GLOBALES.negociar) F("12 · topeVisible no es 15 con la regla en renta larga y el de los filtros en los demás casos");
    const noche = { universo: compactar([]), negociados: compactarNegociados(capa) };
    const c0 = cifrasDeLaNoche(noche, FILTROS_GLOBALES, ahora), c1 = cifrasDeLaNoche(noche, FILTROS_GLOBALES, ahora, true);
    if (c0.nAjustar !== 2 || c0.negociadosGlobal !== 2 || c1.nAjustar !== 4 || c1.negociadosGlobal !== 4) F(`12 · el conteo del servidor no sigue el tope de la regla: apagada ${c0.nAjustar}/${c0.negociadosGlobal}, con la regla ${c1.nAjustar}/${c1.negociadosGlobal}`);
    const pagina = codigo("src/app/explorar/page.tsx");
    if (!/cifrasDeLaNoche\(noche, filtros, undefined, reglaAbierta\)/.test(pagina) || !/cifrasDeLaNoche\(noche, filtros, undefined, regla\)/.test(pagina)) F("12 · la página no le pasa la regla al conteo del primer pintado");
    const cli = codigo("src/app/explorar/explorar-cliente.tsx");
    // Cada llamada a negociadosVisibles (fuera del import) va con la regla, en su misma línea.
    const llamadas = cli.split("\n").filter((l) => /negociadosVisibles\(/.test(l));
    const sinRegla = llamadas.filter((l) => !/, undefined, conRegla\)/.test(l)).length;
    if (!/const conRegla = !!regla;/.test(cli) || sinRegla !== 0 || llamadas.length < 3) F(`12 · alguna capa del cliente no le pasa la regla a negociadosVisibles (${sinRegla} sin ella)`);
    if (!/desgloseBarra\(total, nAjustar, capa \? topeVisible\(filtros, conRegla\) : null\)/.test(cli) || !/tope=\{capa \? topeVisible\(filtros, conRegla\) : null\}/.test(cli)) F("12 · la barra o la lista dicen el tope de los filtros con la regla");
    if (!/regla=\{conRegla && filtros\.modalidad !== "str"\}/.test(cli) || !/hasta 15 % menos/.test(textoComoSeCalcula(4.1, false, true).clases[1].texto) || !/hasta 10 % menos/.test(textoComoSeCalcula(4.1, false).clases[1].texto)) F("12 · «¿Cómo se calcula?» no dice 15 % con la regla y 10 % sin ella");
    // Ver detalles de un Ajustar con rebaja de 10 a 15 %: al precio publicado (la ruta del informe negociado llega a 10 %); los demás, como hoy.
    if (topeDelInforme(10, 12) !== null || topeDelInforme(10, 7) !== 10 || topeDelInforme(5, 7) !== 10 || topeDelInforme(5, 4) !== 5) F("12 · topeDelInforme no lleva al publicado los de 10 a 15 % o cambia el tope de los demás");
    if (!/topeNegociar: topeDelInforme\(filtros\.negociar, it\.neg\.d\)/.test(cli) || !/conCifrasNegociado\(confirmar\.it\) && topeDelInforme\(filtros\.negociar, confirmar\.it\.neg\.d\) != null/.test(cli)) F("12 · el pedido del informe o el pop-up no usan topeDelInforme");
  }
  // (b) EL PLAZO EN EL RÓTULO: «Pones al mes · 20 años» si no es 30; a 30, como está. En la tarjeta (con el plazo del perfil o el del mapa) y la lista.
  if (conPlazo(REGLA_TARJETA_COPY.pones, 20) !== "Pones al mes · 20 años" || conPlazo(REGLA_TARJETA_COPY.sobran, 25) !== "Te sobran al mes · 25 años" || conPlazo(REGLA_TARJETA_COPY.pones, 30) !== "Pones al mes" || conPlazo(REGLA_TARJETA_COPY.pones, null) !== "Pones al mes") F("12 · conPlazo no dice el plazo distinto de 30 o lo dice a 30");
  if (!/data-explorar="flujo-etiqueta">\{conPlazo\(cifraRegla\?\.etiqueta \?\? REGLA_TARJETA_COPY\.pones, plazo != null && plazo < 30 \? plazo : plazoMapa\)\}/.test(codigo("src/app/explorar/tarjeta-pin.tsx"))) F("12 · la tarjeta con la regla no dice el plazo en el rótulo");
  if (!/\{conPlazo\(c\.etiqueta, plazo\)\} <b>\{c\.texto\}<\/b>/.test(codigo("src/app/explorar/lista-portal.tsx")) || !/plazo=\{filtros\.plazo\}/.test(codigo("src/app/explorar/explorar-cliente.tsx"))) F("12 · la lista con la regla no dice el plazo del mapa en el rótulo");
  // (c) LA COMPARACIÓN DE GUARDADOS: «Al mes» con el verbo en cada celda y sin signo; en el celular, una tarjeta por depto.
  if (celdaMesRegla(-268000) !== "Pones $268.000" || celdaMesRegla(41000) !== "Te sobran $41.000" || celdaMesRegla(null) !== null) F(`12 · la celda «Al mes» no lleva su verbo sin signo: «${celdaMesRegla(-268000)}», «${celdaMesRegla(41000)}»`);
  {
    const base = { comuna: "Ñuñoa", m2: 50, tipologia: "2D1B", activo: true, informeId: null, resumen: null };
    const gA = guardadoDeFilas({ ...base, avisoId: "a", evaluacion: { precioUF: 3000, veredicto: "COMPRAR", score: 80, flujo: -268000, arriendo: 600000, nivel: "Comprar" }, regla: { aporte: null } });
    const gB = guardadoDeFilas({ ...base, avisoId: "b", evaluacion: { precioUF: 2500, veredicto: "COMPRAR", score: 80, flujo: 41000, arriendo: 600000, nivel: "Comprar" }, regla: { aporte: null } });
    const conR = tablaComparacion([gA, gB], 41542).find((f) => /mes/i.test(f.dato));
    if (conR?.dato !== "Al mes" || conR.valores.join("|") !== "Pones $268.000|Te sobran $41.000") F(`12 · Guardados con la regla no dice «Al mes» con el verbo: ${JSON.stringify(conR)}`);
    const hA = guardadoDeFilas({ ...base, avisoId: "a", evaluacion: { precioUF: 3000, veredicto: "COMPRAR", score: 80, flujo: -268000, arriendo: 600000 } });
    if (!tablaComparacion([hA, hA], 41542).some((f) => f.dato === "Flujo mensual")) F("12 · apagada, la comparación de Guardados cambió de rótulo");
  }
  if (!/className="ca-comparar-tarjetas"[^]*?tabla\.slice\(1\)\.map/.test(codigo("src/app/dashboard/guardados-casa.tsx"))) F("12 · Guardados no dibuja una tarjeta por depto para el celular");
  { const css = readFileSync(join(RAIZ, "src/app/dashboard/casa.css"), "utf8").replace(/\/\*[^]*?\*\//g, "");
    const m = css.match(/@media \(max-width: 479px\) \{([^]*?)\n\}/);
    if (!/^\.ca-comparar-tarjetas \{ display: none; \}/m.test(css) || !m || !/\.ca-comparar-scroll \{ display: none; \}/.test(m[1]) || !/\.ca-comparar-tarjetas \{ display: flex;/.test(m[1])) F("12 · bajo 480 px la tabla de Guardados no cambia por las tarjetas"); }

  // (d) LA COMPARACIÓN DEL MAPA dice el mismo «conviene desde» que la tarjeta, la lista y Guardados (revisión del 15-dic-2026: la noche
  //     guardó 2.592, calculado con el precio exacto 3.000,52, y la tarjeta dice 2.593 con el redondeado). Apagada, el de la noche.
  {
    const pin = { avisoId: "x", comuna: "Ñuñoa", lat: NaN, lng: NaN, m2: 34, dormitorios: 1, banos: 1, precioUF: 3001, score: null, flujo: -124000, arriendo: 420000, tipologia: "1D1B", veredicto: "AJUSTA SUPUESTOS", neg: { d: 13.6, p: 2592, s: null, f: null } } as unknown as PinMapa;
    const con = columnasComparar([pin], { uf: 41542, flujo: (p) => p.flujo, lugar: () => null, regla: true })[0];
    const sin = columnasComparar([pin], { uf: 41542, flujo: (p) => p.flujo, lugar: () => null })[0];
    if (con?.convieneDesdeUF !== precioObjetivoUF(3001, 13.6) || con?.convieneDesdeUF !== 2593 || sin?.convieneDesdeUF !== 2592) F(`12 · la comparación del mapa no dice el «conviene desde» de la tarjeta con la regla, o cambió apagada: ${con?.convieneDesdeUF} / ${sin?.convieneDesdeUF}`);
    if (!/columnasComparar\(pines, \{ uf, flujo, lugar: lugarDe, codigos, regla \}\)/.test(codigo("src/app/explorar/comparar-mapa-vista.tsx"))) F("12 · la vista de comparar no le pasa la regla a las columnas");
  }

  // ── 13 · GUARDADOS AL PLAZO DEL MAPA (16-dic-2026, decisión de Fabrizio): con la regla, lo que pones al mes de Guardados va al pie y al
  //     plazo de la tarjeta del mapa para esa persona (el plazo de su perfil), lo dice el encabezado y, si no es 30, cada rótulo. Antes el
  //     mismo depto decía «Pones al mes · 20 años $74.000» en la tarjeta y «Te sobran $15.000» en Guardados.
  {
    const base = { avisoId: "f", comuna: "Ñuñoa", m2: 50, tipologia: "2D1B", activo: true, informeId: null, resumen: null };
    const ev = { precioUF: 3000, veredicto: "COMPRAR", score: 80, flujo: -74000, arriendo: 600000, nivel: "Comprar" };
    const g20 = guardadoDeFilas({ ...base, evaluacion: ev, regla: { aporte: null, plazo: 20 } });
    const g30 = guardadoDeFilas({ ...base, evaluacion: ev, regla: { aporte: null, plazo: 30 } });
    if (lineaGuardado(g20) !== "Comprar · Pones al mes · 20 años $74.000") F(`13 · Guardados a 20 años no dice el plazo en el rótulo: «${lineaGuardado(g20)}»`);
    if (lineaGuardado(g30) !== "Comprar · Pones al mes $74.000") F(`13 · Guardados a 30 años cambió de rótulo: «${lineaGuardado(g30)}»`);
    if (tablaComparacion([g20, g20], 41542).find((x) => /mes/i.test(x.dato))?.dato !== "Al mes · 20 años" || tablaComparacion([g30, g30], 41542).find((x) => /mes/i.test(x.dato))?.dato !== "Al mes") F("13 · la comparación de Guardados no dice el plazo cuando no es 30 (o lo dice a 30)");
    // ⚠ ACTA 16-dic-2026 (tanda 9, la tasa del mapa; docs/motor/regla-comprar-tanda-9.md): decisión 2: Guardados no toma la tasa del mapa y su línea con la
    // regla dice «la tasa de hoy», para que no se lea como contradicción con la tarjeta. La de sin regla (C.sub) no cambia.
    if (GUARDADOS_COPY.subConPlazo(20) !== "Con pie 20 %, 20 años y la tasa de hoy, arriendo tradicional" || GUARDADOS_COPY.subConPlazo(null) !== "Con pie 20 %, 30 años y la tasa de hoy, arriendo tradicional") F(`13 · el encabezado de Guardados no dice el plazo: «${GUARDADOS_COPY.subConPlazo(20)}»`);
    const srv = codigo("src/lib/explorar/guardados-servidor.ts");
    if (!/const colFlujo = regla \? COLUMNA_FLUJO_PLAZO\[plazo\] \?\? COLS\.f : COLS\.f;/.test(srv) || !/flujo: num\(e\[colFlujo\]\)/.test(srv) || !/regla: \{ aporte: regla\.aporte, plazo \}/.test(srv)) F("13 · la lectura de Guardados no toma lo que pones al mes de la columna del plazo de la persona");
    if (!/plazo: await plazoDelPerfil\(admin, user\.id\)/.test(codigo("src/app/dashboard/page.tsx"))) F("13 · el dashboard no le pasa a Guardados el plazo del perfil (el de la tarjeta del mapa)");
    if (!/sub=\{plazoRegla != null \? C\.subConPlazo\(plazoRegla\) : C\.sub\}/.test(codigo("src/app/dashboard/guardados-casa.tsx"))) F("13 · el encabezado de Guardados no usa el plazo de la regla");
  }

  // ── 14 · UN SOLO ESTADO DE LA REGLA POR CARGA (16-dic-2026, pedido de Fabrizio): la página decide una vez y el navegador manda esa decisión
  //     (`r`) en cada pedido del mapa; la API la sigue sin volver a leer la caché del interruptor. Apagar siempre se respeta; encender, solo
  //     para una cuenta de prueba (o la regla ya para todos). Sin `r`, el lector de siempre.
  {
    const cacheEncendida = async () => "encendida" as EstadoRegla, cacheApagada = async () => "apagada" as EstadoRegla;
    const ad = adminDeMentira({ pruebas: ["qa"] });
    if (reglaPedidaDe("1") !== true || reglaPedidaDe("0") !== false || reglaPedidaDe(null) !== null || reglaPedidaDe("si") !== null) F("14 · reglaPedidaDe no lee r=1/r=0");
    if (await reglaDelPedido(ad, "qa", false, cacheEncendida)) F("14 · con r=0 la API enciende la regla porque la caché dice encendida (la carga se mezcla)");
    if (!(await reglaDelPedido(ad, "qa", true, cacheApagada))) F("14 · con r=1 y una cuenta de prueba la API apaga la regla porque la caché dice apagada (la carga se mezcla)");
    if (await reglaDelPedido(ad, "persona", true, cacheEncendida) || await reglaDelPedido(ad, null, true, cacheEncendida)) F("14 · r=1 enciende la regla para alguien que no es cuenta de prueba");
    if ((await reglaDelPedido(ad, "qa", null, cacheApagada)) !== false || (await reglaDelPedido(ad, "qa", null, async () => "prueba" as EstadoRegla)) !== true) F("14 · sin r la API no usa el lector de siempre");
    const url = conReglaPedida(conSello(conParteBase("/api/explorar?m=ltr&p=20&z=30"), "123.abcdefghijkl"), true);
    if (url !== "/api/explorar?m=ltr&p=20&z=30&parte=base&s=123.abcdefghijkl&r=1" || conReglaPedida("/x", false) !== "/x?r=0" || conReglaPedida("/x", null) !== "/x") F(`14 · conReglaPedida no arma la dirección: ${url}`);
    // ⚠ ACTA 16-dic-2026 (tanda 9): un pedido más del mapa, los grises al plazo del perfil con la tasa elegida (/api/explorar/grises-tasa),
    // que también sigue el estado de la carga: la ruta entra en la lista y los pedidos del navegador pasan de 8 a 9.
    for (const ruta of ["src/app/api/explorar/route.ts", "src/app/api/explorar/abierto/route.ts", "src/app/api/explorar/abierto/negociar/route.ts", "src/app/api/explorar/negociar/route.ts", "src/app/api/explorar/recalcular/route.ts", "src/app/api/explorar/pines/route.ts", "src/app/api/explorar/grises-tasa/route.ts"]) {
      const c = codigo(ruta);
      if (/reglaEncendida\(/.test(c) || !/reglaDelPedido\([^;]*reglaPedidaDe\([^;]*get\("r"\)\)/.test(c)) F(`14 · ${ruta} vuelve a leer el interruptor en vez de seguir el estado de la carga (\`r\`)`);
    }
    const cli = codigo("src/app/explorar/explorar-cliente.tsx");
    const pedidos = (cli.match(/fetch\(conReglaPedida\(/g) ?? []).length;
    if (!/const reglaCarga = useRef\(!!regla\);/.test(cli) || pedidos !== 9 || /fetch\((?:conSello\(|`\$\{base\}|"\/api\/explorar\/(?:pines|recalcular)")/.test(cli)) F(`14 · el navegador no manda el estado de la carga en todos los pedidos del mapa (${pedidos} de 9)`);
    const pag = codigo("src/app/explorar/page.tsx");
    if (!/preload\(conReglaPedida\(conSello\(conParteBase\(urlUniverso\(filtros, sinCuenta\)\), sello\), regla\)/.test(pag) || !/precargarNoche\(filtros, true, noche\?\.sello, reglaAbierta\)/.test(pag) || !/precargarNoche\(filtros, false, noche\?\.sello, regla\)/.test(pag)) F("14 · la precarga de la página no pide la misma dirección que el navegador (con el estado de la carga)");
  }

  // ── 15 · LA TANDA 5 (16-dic-2026, respuestas de Fabrizio): /deptos, el dashboard, la landing y el enlace compartido con la regla. ──
  {
    // 15a · El número grande sale de UN solo lugar: con la regla, su fila y ninguna otra (sin ella, null; nunca el número de hoy).
    const filas: Record<string, string> = { [CLAVE_CONVIENEN_MAPA]: JSON.stringify({ convienenMapa: 4200 }) };
    const adm = { from: () => ({ select: () => ({ eq: (_k: string, v: string) => ({ maybeSingle: async () => ({ data: filas[v] ? { value: filas[v] } : null, error: null }) }) }) }) } as unknown as SupabaseClient;
    if ((await leerConvienenMapa(adm, true)) !== null) F("15a · con la regla y sin su fila, el número grande cae al de hoy (4.200)");
    if ((await leerConvienenMapa(adm, false)) !== 4200) F("15a · sin la regla el número grande no es el de hoy");
    filas[CLAVE_CONVIENEN_MAPA_REGLA] = JSON.stringify({ convienenMapa: 2089 });
    if ((await leerConvienenMapa(adm, true)) !== 2089) F("15a · con la regla no se lee la fila de la regla");
    const portada = codigo("src/lib/deptos/portada.ts");
    if (!/leerConvienenMapa\(admin, regla\)/.test(portada) || !/nocheDeptos\(admin, conRegla\)/.test(portada) || /void regla/.test(portada)) F("15a · la portada de /deptos no lee el número grande con la regla de la carga");
    // 15b · /deptos sin «pie 30 %» con la regla (respuesta 2).
    const v = validarElecciones({ comunas: ["Ñuñoa"], tipologias: ["2"], rango: "3000-4000" });
    if (v.ok) {
      const c = (comuna: string, total: number, c20: number, c30: number) => ({ comuna, total, comprar20: c20, comprar30: c30 });
      const hoy = respuestaDeptos(v, [c("Ñuñoa", 143, 0, 4)], []);
      const conR = respuestaDeptos(v, [c("Ñuñoa", 143, 0, 4)], [], true);
      if (!/pie 30/.test(hoy.alternativa ?? "")) F("15b · sin la regla /deptos dejó de ofrecer pie 30 %");
      if (/pie 30/.test(conR.alternativa ?? "") || conR.conPie30 != null || conR.alternativa !== DEPTOS_COPY.tampocoVecinas) F(`15b · con la regla /deptos sigue nombrando el pie 30 %: «${conR.alternativa}»`);
      const vec = respuestaDeptos(v, [c("Ñuñoa", 143, 0, 4)], [c("Macul", 171, 3, 3)], true);
      if (!/Macul/.test(vec.alternativa ?? "")) F("15b · con la regla /deptos no ofrece la comuna vecina");
    } else F("15b · la elección de prueba no valida");
    // 15c · el aviso sin oferta con la regla: sin la salida «Con pie 30 %» y sin «ni con pie 30 %».
    const cs = (comuna: string, total: number, c20: number, c30: number) => ({ comuna, total, comprar20: c20, comprar30: c30 });
    const av = avisoSinOferta({ piePct: 20, comunas: ["Ñuñoa"] }, [cs("Ñuñoa", 90, 0, 6)], [], null, true);
    const avHoy = avisoSinOferta({ piePct: 20, comunas: ["Ñuñoa"] }, [cs("Ñuñoa", 90, 0, 6)], [], null);
    if (!av || av.salidas.some((x) => x.ajuste.tipo === "pie") || !av.conPie30 || /pie 30/.test(SIN_OFERTA.revisados(av.revisados, av.conPie30))) F("15c · con la regla el aviso sin oferta ofrece o nombra el pie 30 %");
    if (!avHoy || !avHoy.salidas.some((x) => x.ajuste.tipo === "pie")) F("15c · sin la regla el aviso sin oferta perdió la salida del pie 30 %");
    // 15d · el conteo de /deptos con la regla va en su propia fila y caduca a las seis horas.
    const t2 = { id: "2" }, r34 = { id: "3000-4000" };
    if (claveConteo([t2], r34, true) !== `${PREFIJO_CONTEO_REGLA}2|3000-4000` || claveConteo([t2], r34) !== `${PREFIJO_CONTEO}2|3000-4000` || PREFIJO_CONTEO_REGLA.startsWith(PREFIJO_CONTEO)) F("15d · el conteo con la regla no tiene su propia fila (o la noche lo pisaría con su like)");
    const ahora = new Date("2026-12-16T15:00:00Z");
    if (!conteoCaducado(JSON.stringify({ comunas: {}, calculadoAt: "2026-12-16T08:00:00Z" }), ahora) || conteoCaducado(JSON.stringify({ comunas: {}, calculadoAt: "2026-12-16T13:00:00Z" }), ahora) || !conteoCaducado(null, ahora)) F("15d · el conteo con la regla no caduca a las seis horas");
    const srv = codigo("src/lib/deptos/servidor.ts");
    if (!/regla && conteoCaducado\(valor, ahora\) \? null : conteoGuardado\(valor\)/.test(srv) || !/\.\.\.\(regla \? \{ regla: true \} : \{\}\)/.test(srv) || !/respuestaDeptos\(v, [^;]*, regla\)/.test(srv)) F("15d · conteoDeptos/responderDeptos no usan la regla");
    const ruta = codigo("src/app/api/deptos/respuesta/route.ts");
    if (!/get\("rg"\)/.test(ruta) || !/regla \? "private, no-store" : "public, s-maxage=600/.test(ruta)) F("15d · la respuesta de /deptos con la regla queda pública en el borde (o no lee `rg`)");
    if (!/rg: "1"/.test(codigo("src/app/deptos/deptos-cliente.tsx")) || !/portadaDeptos\(comunaDeLaUrl\(searchParams\?\.comuna\), regla\)/.test(codigo("src/app/deptos/page.tsx"))) F("15d · /deptos no decide la regla una vez y la manda en cada respuesta");
    // 15e · el dashboard: un solo booleano para el número grande, el aviso sin oferta y los grises.
    const dash = codigo("src/app/dashboard/page.tsx");
    if ((dash.match(/reglaEncendida\(/g) ?? []).length !== 1 || !/portadaDeptos\(null, regla\)/.test(dash) || !/leerAvisoSinOferta\([^;]*, regla\)/.test(dash) || !/datosMapaCasa\([^;]*\{ regla \}\)/.test(dash)) F("15e · el dashboard no usa un solo estado de la regla para el número, el aviso sin oferta y el mapa");
    if (!/pinesExplorar\(admin, filtros, [^;]*opts\.regla === true\)/.test(codigo("src/lib/casa/mapa-casa-servidor.ts")) || !/regla \? \{ regla: true \} : \{\}/.test(codigo("src/lib/explorar/servidor.ts"))) F("15e · los grises del mapa del dashboard no van con la regla");
    // 15f · el enlace compartido: sin puntaje, «Conviene desde UF X, según Franco» sin porcentaje, y hasta 15 %.
    const d = { comuna: "Ñuñoa", tipologia: "2D2B", m2: 58, condicion: "usado" as const, precioUF: 3080 };
    const tNeg = textoCompartir(d, { comprar: false, score: null, negociado: { p: 2950, d: 4.2 } }, true);
    if (tNeg !== `Ñuñoa · 2D2B · 58 m² · Usado · UF 3.080 · ${COMPARTIR_COPY.regla.convieneDesde(2950)}` || /%/.test(tNeg) || !/según Franco$/.test(tNeg)) F(`15f · el Ajustar compartido con la regla no dice «Conviene desde UF X, según Franco»: «${tNeg}»`);
    const tCom = textoCompartir(d, { comprar: true, score: 84 }, true);
    if (/84/.test(tCom) || !/✓ Comprar al precio publicado, según Franco$/.test(tCom)) F(`15f · el Comprar compartido con la regla lleva el puntaje: «${tCom}»`);
    if (!/✓ Comprar 84/.test(textoCompartir(d, { comprar: true, score: 84 })) || !/−4,2 %/.test(textoCompartir(d, { comprar: false, score: null, negociado: { p: 2950, d: 4.2 } }))) F("15f · sin la regla el texto compartido cambió");
    const pin = { veredicto: "COMPRAR", score: 84 } as unknown as PinMapa;
    if (veredictoDelPin(pin, true).score !== null || veredictoDelPin(pin).score !== 84) F("15f · el veredicto del pin con la regla lleva el puntaje (o sin ella lo perdió)");
    if (topeDelEnlace(10, 12.5, true) !== 15 || topeDelEnlace(null, 3, true) !== 15 || topeDelEnlace(5, 7) !== 10) F("15f · el tope del enlace con la regla no es 15 % (o sin ella cambió)");
    if (esTopeDelEnlace(15) || !esTopeDelEnlace(15, true) || !esTopeDelEnlace(10) || esTopeDelEnlace(20, true)) F("15f · el enlace no acepta 15 % solo con la regla");
    const ficha = codigo("src/lib/explorar/compartir-servidor.ts");
    if (!/if \(o\.regla && modalidad === "ltr" && cond !== "nuevo"\)/.test(ficha) || !/nivel_activo === "Comprar"\) return \{ \.\.\.base, estado: "comprar", depto, score: null \}/.test(ficha) || !/precioObjetivoUF\(precio, d\)/.test(ficha) || !/fichaCompartida\(createServiceClient\(\), avisoId, modalidad, \{ veredicto: true, tope, regla: regla === true \}\)/.test(ficha)) F("15f · la ficha compartida no dice el nivel de la regla");
    const cli = codigo("src/app/explorar/explorar-cliente.tsx");
    if (!/veredictoDelPin\(p, regla\)/.test(cli) || !/topeDelEnlace\(filtros\.negociar, ver\.negociado\.d, regla\)/.test(cli) || !/textoCompartir\(deptoDePin\(p\), ver, regla\)/.test(cli) || !/r: reglaCarga\.current \? "1" : "0"/.test(cli)) F("15f · quien comparte no usa la regla de su carga");
    const caido = codigo("src/app/explorar/compartido-caido.tsx");
    if (!/regla=\{regla\} \/>/.test(codigo("src/app/explorar/compartido-hoja.tsx").slice(codigo("src/app/explorar/compartido-hoja.tsx").indexOf("<CompartidoCaido"))) || !/regla \? etiquetaRegla\(p\.veredicto\) \?\? veredictoConPuntaje\(p\) : veredictoConPuntaje\(p\)/.test(caido) || !/const m = cifraMesRegla\(p\.flujo\);/.test(caido)) F("15f · los parecidos del enlace caído llevan el puntaje con la regla");
    if (!/<VeredictoDelPin p=\{p\} regla=\{regla\} \/>/.test(codigo("src/app/explorar/compartido-hoja.tsx")) || !/<VeredictosNegociado p=\{p\} regla=\{regla\} \/>/.test(codigo("src/app/explorar/compartido-hoja.tsx"))) F("15f · la hoja del enlace compartido no dibuja la regla");
  }

  // 16 · EL MARGEN EN EL ARRIENDO (15-dic-2026, textos aprobados por Fabrizio): «conviene por poco» solo cuando el depto es Comprar sin margen
  //      y Ajustar con él, con su precio con holgura; si le sobra plata, lo dice primero; el que convenía y con el margen pasa del 15 % lo
  //      dice; sin el nivel sin margen (la columna sin migrar), el texto de antes. La frase de «Qué es convenir» y de «¿Cómo se calcula?»; el
  //      número de los textos es el del cálculo; el nivel sin margen se lee aparte y una falla no corta. Los casos del banco son RC-13 a RC-15.
  {
    if (MARGEN_ARRIENDO_TEXTO_PCT !== 10) F(`16 · los textos dicen un margen de ${MARGEN_ARRIENDO_TEXTO_PCT} %, no 10 %`);
    const delCalculo = (ReglaActivo as Record<string, unknown>).MARGEN_ARRIENDO_PCT;
    if (delCalculo !== undefined && delCalculo !== MARGEN_ARRIENDO_TEXTO_PCT) F(`16 · el margen de los textos (${MARGEN_ARRIENDO_TEXTO_PCT}) no es el del cálculo (${String(delCalculo)})`);
    const porPoco = porQueRegla(R_G), sobra = porQueRegla(R_H), sobre = porQueRegla(R_I);
    if (porPoco !== "El de Metro Zapadores conviene por poco: si el arriendo sale algo más bajo, deja de convenir. Con holgura, conviene desde UF 7.300.") F(`16 · el «conviene por poco» dice «${porPoco}»`);
    if (sobra !== "Con el de Metro Manquehue te sobran $170.000 al mes, pero conviene por poco: si el arriendo sale algo más bajo, deja de convenir. Con holgura, conviene desde UF 16.345.") F(`16 · el que le sobra plata dice «${sobra}»`);
    // ⚠ ACTA 15-dic-2026 (revisión de la tanda 5): «Para convenir con holgura, el precio tendría que bajar más de 15 %.»
    if (!/Para convenir con holgura, el precio tendría que bajar más de 15 %\.$/.test(sobre) || /Ni con 15 %/.test(sobre)) F(`16 · el que con el margen pasa del 15 % dice «${sobre}»`);
    // sin el nivel sin margen (la columna sin migrar, o un aviso que era Ajustar), el porqué de antes
    const antes = porQueRegla({ ...R_G, regla: { ...R_G.regla!, nivelSinMargen: null } }), deAjustar = porQueRegla({ ...R_G, regla: { ...R_G.regla!, nivelSinMargen: "Ajustar" } });
    for (const [t, q] of [[antes, "sin el nivel sin margen"], [deAjustar, "si sin margen ya era Ajustar"]] as const)
      if (/por poco/.test(t) || !/^El de Metro Zapadores no llega a Comprar: .* Conviene desde UF 7\.300\.$/.test(t)) F(`16 · ${q}, el porqué es «${t}»`);
    if (/Para convenir con holgura/.test(porQueRegla({ ...R_I, regla: { ...R_I.regla!, nivelSinMargen: null } }))) F("16 · sin el nivel sin margen, el que pasa del 15 % habla de holgura");
    // ningún texto del margen con «pide», asesoría, ni el origen del 10 % (los avisos publicados contra lo pagado)
    const textos = [MARGEN_COPY.porPoco, MARGEN_COPY.conHolgura("7.300"), MARGEN_COPY.sobre15, MARGEN_COPY.queEsConvenir, MARGEN_COPY.comoSeCalcula, porPoco, sobra, sobre].join(" ");
    if (/\bpiden?\b|asesor[ií]a|publicad[oa]s? (y|contra) (lo )?pagad|brecha|estudio|margen/i.test(textos.replace("al precio publicado", ""))) F(`16 · un texto del margen dice de dónde sale o usa una palabra prohibida: «${textos}»`);
    const como = textoComoSeCalcula(4.1, false, true), comoHoy = textoComoSeCalcula(4.1, false);
    if (como.clases[0].texto !== "conviene al precio publicado, aunque el arriendo salga 10 % más bajo." || comoHoy.clases[0].texto !== "conviene al precio publicado.") F(`16 · «¿Cómo se calcula?» dice «${como.clases[0].texto}» con la regla y «${comoHoy.clases[0].texto}» sin ella`);
    // el servidor lee el nivel sin margen aparte, sin cortar si la columna no está
    const srv = codigo("src/lib/franco-conversa/comparar-mapa-servidor.ts");
    if (!/const \{ data, error \} = await admin\.from\("avisos_evaluados"\)\.select\("aviso_id, nivel_sin_margen"\)\.in\("aviso_id", p\.ids\);\s*if \(!error\)/.test(srv) || !/nivelSinMargen: nivelDeTexto\(sinMargen\.get\(id\)\),/.test(srv)) F("16 · la comparación no lee el nivel sin margen aparte (o una falla la corta)");
    if (/"nivel_sin_margen"/.test(/const sel = \[[^\n]*/.exec(srv)?.[0] ?? "")) F("16 · el nivel sin margen va en la lectura principal: sin la migración, la comparación entera fallaría");
  }

  // 17 · LA REVISIÓN DE LA TANDA 5 (15-dic-2026, Claude en el preview): (1) con la regla, el botón del enlace compartido dice «Ver este depto»
  // sin precio en todos los niveles (ACTA 16-dic-2026, Fabrizio: era «Ver el depto», un error de la tanda 5; la regla de toda la app es
  // «Ver este depto» donde abrirlo gasta un análisis y «Ver el depto» donde ya está pagado, y abrir un depto compartido gasta uno); (2) el enlace caído titula «Mira estos parecidos:», pone los Comprar primero y cada Ajustar dice su
  // «Conviene desde UF X» en ciruela; (3) el código F- va sin cifras tabulares (con ellas, Inter se ve monoespaciada); (4) el orden de
  // «Qué es convenir» lo fija TEMA_A3 en §11. Se dibujan las piezas de verdad (renderToStaticMarkup), no se lee su fuente.
  {
    const base17 = (n: number, o: Partial<PinMapa>): PinMapa => ({ avisoId: `00000000-0000-4000-8000-0000000017${String(n).padStart(2, "0")}`, comuna: "Macul", lat: -33.49, lng: -70.6, m2: 52, dormitorios: 2, banos: 2, tipologia: "2D2B", precioUF: 3180, veredicto: "COMPRAR", score: 80, flujo: -90_000, arriendo: 620_000, condicion: "usado", alta: null, ...o });
    const AJ = { ...base17(1, { veredicto: "AJUSTA SUPUESTOS", score: 71 }), neg: { d: 5.8, p: 2996, s: null, f: null } } as PinMapa;
    const CO = base17(2, { comuna: "Ñuñoa", precioUF: 3250 });
    const nada = () => undefined;
    const hoja = (pin: PinMapa, regla: boolean) => renderToStaticMarkup(createElement(HojaCompartida, { caso: { tipo: "pin", pin }, regla, tope: 15, sinCuenta: false, alAnalizar: nada, alAbrirParecido: nada, alCerrar: nada }));
    const boton = (h: string) => /data-explorar="compartido-analizar"[^>]*>([^<]*)</.exec(h)?.[1] ?? null;
    for (const [nom, pin] of [["Ajustar", AJ], ["Comprar", CO]] as const) {
      const b = boton(hoja(pin, true));
      if (b !== COMPARTIR_COPY.hoja.verDepto || b !== "Ver este depto") F(`17 · con la regla, el botón del enlace de un ${nom} dice «${b}», no «Ver este depto» (sin precio)`);
    }
    if (!/Conviene desde UF 2\.996/.test(hoja(AJ, true))) F("17 · el enlace de un Ajustar ya no dice «Conviene desde UF 2.996»");
    if (boton(hoja(AJ, false)) !== "Ver este depto a UF 2.996") F(`17 · apagada, el botón del Ajustar cambió: «${boton(hoja(AJ, false))}»`);
    const caido = (regla: boolean) => renderToStaticMarkup(createElement(CompartidoCaido, { estado: "no-da", depto: null, parecidos: [AJ, CO], sinCuenta: false, alAbrir: nada, regla }));
    const cr = caido(true);
    const tit = /data-explorar="parecidos-titulo"[^>]*>([^<]*)</.exec(cr)?.[1];
    if (tit !== "Mira estos parecidos:") F(`17 · con la regla, el título de los parecidos es «${tit}»`);
    const orden = [...cr.matchAll(/data-explorar="parecido" data-aviso="([^"]+)"/g)].map((m) => m[1]);
    if (orden.join(",") !== [CO.avisoId, AJ.avisoId].join(",")) F(`17 · los parecidos no van con los Comprar primero: ${orden.join(", ")}`);
    const filaAj = cr.slice(cr.indexOf(`data-aviso="${AJ.avisoId}"`));
    if (!/class="ex-conviene-desde" data-explorar="parecido-conviene-desde">Conviene desde UF 2\.996</.test(filaAj)) F("17 · el Ajustar de los parecidos no dice su «Conviene desde UF 2.996» con la clase de la ciruela");
    if ((cr.match(/parecido-conviene-desde/g) ?? []).length !== 1) F("17 · un Comprar de los parecidos dice «Conviene desde»");
    const ch = caido(false);
    if (!/Estos parecidos sí convienen:/.test(ch) || /parecido-conviene-desde/.test(ch)) F("17 · apagada, los parecidos cambiaron");
    // el código, sin cifras tabulares: la regla y la de la tabla del chat, leídas del CSS sin comentarios
    const sinCom = (p: string) => readFileSync(join(RAIZ, p), "utf8").replace(/\/\*[^]*?\*\//g, "");
    const regla17 = (css: string, sel: string) => new RegExp(`(^|\\n)${sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`).exec(css)?.[2] ?? null;
    const fc = regla17(sinCom("src/app/globals.css"), ".f-codigo");
    if (!fc || !/font-variant-numeric:\s*normal/.test(fc)) F(`17 · .f-codigo no apaga las cifras tabulares: «${fc}»`);
    const tc = regla17(sinCom("src/components/franco/tarjeta-sim.css"), ".fs-cmp-tabla .fs-cmp-codigos td");
    if (!tc || !/font-variant-numeric:\s*normal/.test(tc)) F(`17 · el código de la tabla del chat hereda las cifras tabulares: «${tc}»`);
    // (la tabla del chat importa su CSS y no se dibuja en Node: se exige que su celda del código lleve .f-codigo)
    if (!/<td key={i} className="f-codigo" data-franco-cmp="codigo">/.test(codigo("src/components/franco/TarjetaComparacion.tsx"))) F("17 · el código de la tabla del chat no va en una celda .f-codigo");
  }

  // ── §18 · LA REGLA EN EL SEMANAL, EL INMEDIATO, LA GUÍA, LA SELECCIÓN DEL INICIO E INVIERTE (tanda 6, 15-dic-2026). Acta: lo que manda
  //    un mensaje usa la regla SOLO encendida para todos (regla-comprar/correos.ts › reglaEnLosMensajesDe); con el interruptor en
  //    «prueba» o con el candado, el semanal, el del día y el inmediato salen BYTE A BYTE como hoy, y la vigilancia de Invierte sigue
  //    comparando veredictos. Las pantallas de la persona (la guía, la selección ya armada, Invierte) usan `reglaEncendida`. Cada depto
  //    lleva la marca de su regla; lo guardado sin marca es de la regla vieja y el cobro (mostrado) no lo cruza con un nivel.
  {
    const { reglaEnLosMensajesDe, veredictoParaElegir, reglaDeLoGuardado, itemConNivelDeHoy, lineaRegla } = await import("../../../src/lib/regla-comprar/correos");
    const { reglaEnLosMensajes } = await import("../../../src/lib/regla-comprar/nivel-servidor");
    const { correoSemanal, tarjetaSemanal } = await import("../../../src/lib/email/correo-semanal");
    const { detectarCambios, vigenteTras, lineaCambio } = await import("../../../src/lib/invierte-v2/cambios");
    const { puntajeDelChip } = await import("../../../src/components/invierte-v2/PuntajeInvierte");
    // (a) los mensajes no se prenden en «prueba» ni con el candado
    if (reglaEnLosMensajesDe("prueba", true) || reglaEnLosMensajesDe("prueba", false) || reglaEnLosMensajesDe("encendida", false) || reglaEnLosMensajesDe("apagada", true)) F("18 · la regla de los mensajes se prende sin estar encendida para todos");
    if (!reglaEnLosMensajesDe("encendida", true)) F("18 · encendida para todos, los mensajes no usan la regla");
    // con el candado puesto (ENCENDIDA_PARA_TODOS = false), ni siquiera lee el interruptor
    let leyo = false;
    const conCandado = await reglaEnLosMensajes(async () => { leyo = true; return "encendida" as EstadoRegla; });
    if (!ENCENDIDA_PARA_TODOS && (conCandado || leyo)) F(`18 · con el candado, reglaEnLosMensajes dio ${conCandado} y ${leyo ? "leyó" : "no leyó"} el interruptor`);
    // (b) los correos de hoy, byte a byte: sin marca y con la marca «motor», el mismo HTML
    const base = { comuna: "Ñuñoa", tipologia: "2D1B", m2: 52, precioUF: 3980, veredicto: "COMPRAR", score: 79, flujo: -21000, url: "https://refranco.ai/semanal" };
    const datos = (deptos: unknown[]) => ({ variante: "tarjetas" as const, nombre: "Camila", busca: "2 dormitorios, Ñuñoa", piePct: 20, plazoAnios: 30, deptos: deptos as never, saldo: 1, conRegalo: false, urlBoton: "https://refranco.ai/semanal", urlTres: "https://refranco.ai/checkout", urlBaja: "https://refranco.ai/semanal/baja" });
    const sinMarca = correoSemanal(datos([base])).html;
    if (correoSemanal(datos([{ ...base, regla: "motor" }])).html !== sinMarca) F("18 · el semanal con la marca «motor» no es el de hoy");
    if (tarjetaSemanal({ ...base, regla: "motor" } as never) !== tarjetaSemanal(base as never)) F("18 · la tarjeta del inmediato con la marca «motor» no es la de hoy");
    if (!/· 79/.test(tarjetaSemanal(base as never)) && !/79</.test(tarjetaSemanal(base as never))) F("18 · la tarjeta de hoy ya no dice su puntaje (la muestra no mide)");
    // (c) con la regla, la tarjeta del correo: sin puntaje, «Pones al mes» sin rojo y a miles, «Conviene desde» en ciruela
    const aj = tarjetaSemanal({ ...base, veredicto: "AJUSTA SUPUESTOS", score: 71, flujo: -132400, regla: "activo", nivel: "Ajustar", rebajaPct: 8.2 } as never);
    const nivelTxt = /data-regla="nivel"[^>]*>([^<]*)</.exec(aj)?.[1] ?? "";
    if (!nivelTxt || /\d/.test(nivelTxt)) F(`18 · con la regla, la etiqueta del correo es «${nivelTxt}» (sin puntaje)`);
    if (/\b71\b/.test(aj)) F("18 · con la regla, el puntaje aparece en la tarjeta del correo");
    const mes = /data-regla="mes"[^>]*>([^<]*)</.exec(aj);
    if (!mes || mes[1] !== "$132.000") F(`18 · «Pones al mes» del correo es «${mes?.[1]}» (sin signo, a miles)`);
    const etiquetaMes = /<[^>]*style="([^"]*)"[^>]*data-regla="mes"/.exec(aj)?.[1] ?? /data-regla="mes"[^>]*style="([^"]*)"/.exec(aj)?.[1] ?? "";
    if (/#C8323C/i.test(etiquetaMes)) F("18 · «Pones al mes» va en rojo en el correo");
    const cd = /<[^>]*data-regla="conviene-desde"[^>]*>([^<]*)</.exec(aj);
    if (!cd || cd[1] !== `Conviene desde UF ${Math.round(3980 * (1 - 0.082)).toLocaleString("es-CL")}`) F(`18 · el Ajustar del correo dice «${cd?.[1]}»`);
    if (!/data-regla="conviene-desde"[^>]*#6E4560|#6E4560[^>]*data-regla="conviene-desde"/i.test(aj)) F("18 · «Conviene desde» del correo no va en ciruela");
    if (/\bpide\b/i.test(aj)) F("18 · la tarjeta del correo dice «pide»");
    // (d) el nivel como veredicto para elegir, con el borde de 15 %
    const casos: Array<[unknown, number | null, string | null]> = [["Comprar", null, "COMPRAR"], ["Ajustar", 15, "AJUSTA SUPUESTOS"], ["Ajustar", 15.01, "BUSCAR OTRA"], ["Ajustar", 0.4, "AJUSTA SUPUESTOS"], ["Ajustar", null, "BUSCAR OTRA"], ["No conviene", 3, "BUSCAR OTRA"], [null, null, null]];
    for (const [n, r, v] of casos) if (veredictoParaElegir(n, r) !== v) F(`18 · veredictoParaElegir(${n}, ${r}) = ${veredictoParaElegir(n, r)}, debía ${v}`);
    if (reglaDeLoGuardado({}) !== "motor" || reglaDeLoGuardado(null) !== "motor" || reglaDeLoGuardado({ regla: "activo" }) !== "activo") F("18 · lo guardado sin marca no se lee como regla vieja");
    // (e) la selección del inicio con el nivel de hoy: sin puntaje; lo que hoy no es Comprar ni Ajustar ≤ 15 % queda como se guardó
    const it: { avisoId: string; veredicto: string | null; score: number | null; flujo: number; precioUF: number; regla?: "activo" | "motor" } = { avisoId: "x", veredicto: "COMPRAR", score: 80, flujo: -50000, precioUF: 3000 };
    const hoyC = itemConNivelDeHoy(it, { nivel: "Comprar", rebajaPct: null });
    if (hoyC.score !== null || hoyC.veredicto !== "COMPRAR" || hoyC.regla !== "activo") F("18 · un Comprar de la selección no queda sin puntaje y marcado");
    const hoyA = itemConNivelDeHoy(it, { nivel: "Ajustar", rebajaPct: 10 });
    if (hoyA.veredicto !== "AJUSTA SUPUESTOS" || lineaRegla(hoyA).convieneDesde !== "Conviene desde UF 2.700") F(`18 · un Ajustar de la selección dice «${lineaRegla(hoyA).convieneDesde}»`);
    // ACTA (corrección de la tanda 6, 15-dic-2026, decisión de Fabrizio): este chequeo exigía que lo que hoy no conviene quedara como se
    // guardó, a la espera de la decisión. La decisión llegó: se marca «Ya no conviene», sin puntaje y sin botón; no se reemplaza. Lo
    // nuevo lo fija §18b (6). Lo que sigue igual: sin nivel de hoy, el depto queda como se guardó.
    if (itemConNivelDeHoy(it, undefined) !== it) F("18 · un depto sin nivel de hoy cambió en la selección");
    // (f) la vigilancia de Invierte: sin la regla, el cambio de veredicto como hoy; con la regla, el de nivel, y la primera noche, sin aviso
    const v0 = { precioUF: 3000, publicado: true, veredicto: "COMPRAR", flujoCLP: 10000, alcanza: true, publicadorId: null };
    const hoyV = { precioUF: 2900, publicado: true, veredicto: "AJUSTA SUPUESTOS", flujoCLP: 10000, alcanza: true, publicadorId: null };
    const tipos = (c: { tipo: string }[]) => c.map((x) => x.tipo).sort().join(",");
    if (tipos(detectarCambios(v0, hoyV)) !== "precio_baja,veredicto") F(`18 · apagada, la vigilancia cambió: ${tipos(detectarCambios(v0, hoyV))}`);
    if (tipos(detectarCambios(v0, { ...hoyV, nivel: "Ajustar" })) !== "precio_baja") F("18 · la primera noche con la regla, la vigilancia avisa un nivel contra un veredicto");
    const v1 = vigenteTras(v0, { ...hoyV, nivel: "Comprar" });
    if (v1.nivel !== "Comprar") F("18 · la vigilancia no guarda el nivel que la persona ya sabe");
    const conNivel = detectarCambios(v1, { ...hoyV, precioUF: 2800, veredicto: "COMPRAR", nivel: "Ajustar" });
    if (tipos(conNivel) !== "nivel,precio_baja") F(`18 · con la regla, la vigilancia no avisa el cambio de nivel: ${tipos(conNivel)}`);
    const ln = conNivel.find((c) => c.tipo === "nivel");
    if (!ln || !/conviene si negocias/.test(lineaCambio(ln, "2026-12-15") ?? "")) F(`18 · el cambio de nivel se dice «${ln && lineaCambio(ln, "2026-12-15")}»`);
    if (vigenteTras(v0, hoyV).nivel !== undefined) F("18 · apagada, lo que la persona sabe ganó un nivel");
    // (g) sin puntaje en los chips de Invierte con la regla
    if (puntajeDelChip("COMPRAR", 84, true) !== null || puntajeDelChip("COMPRAR", 84, false) !== 84 || puntajeDelChip("AJUSTA SUPUESTOS", 70, false) !== null) F("18 · el chip de Invierte no saca el puntaje con la regla");
    // (h) el cableado: cada servidor lee lo que dice leer
    const sem = codigo("src/lib/guia/semanal-servidor.ts");
    if (!/opts\.regla \?\? \(?await reglaEnLosMensajes\(\)/.test(sem) || /reglaEncendida|reglaDelPedido/.test(sem)) F("18 · el semanal no decide la regla por reglaEnLosMensajes (o la decide por persona)");
    if (/reglaEncendida|reglaDelPedido/.test(codigo("src/lib/guia/inmediato-servidor.ts"))) F("18 · el inmediato decide la regla por persona");
    const vig = codigo("src/lib/invierte-v2/vigilancia-servidor.ts");
    if (!/const conNivel = opts\.regla \?\? \(await reglaEnLosMensajes\(\)\)/.test(vig) || !/\.\.\.\(conNivel \? \{ nivel: e\?\.nivel_activo \?\? null \} : \{\}\)/.test(vig)) F("18 · la vigilancia no lee el nivel solo con la regla de los mensajes");
    const ns = codigo("src/lib/regla-comprar/nivel-servidor.ts");
    if (!/if \(!ENCENDIDA_PARA_TODOS\) return false;/.test(ns)) F("18 · reglaEnLosMensajes no corta con el candado antes de leer");
    const mo = codigo("src/lib/guia/mostrado-servidor.ts");
    // ACTA (tanda 7, 15-dic-2026): hasta la tanda 6 el cobro DEJABA FUERA lo marcado con la regla («activo»), porque todavía no había nivel
    // de hoy con qué compararlo. Desde la tanda 7 el cobro compara nivel con nivel (diseño §E): lo marcado cuenta con la regla encendida para
    // la persona, y lo que se deja fuera es lo de la OTRA regla (un ítem «activo» sin la regla, o uno del motor con ella). La regla que
    // protege la guarda es la misma —nunca una regla contra la otra—; cambia la forma, y el detalle lo prueba §19.
    if ((mo.match(/if \(deOtraRegla\(reglaDeLoGuardado\((it|r)\), opts\.regla === true\)\) return null;/g) ?? []).length !== 2 || !/const deOtraRegla = \(marcado: "activo" \| "motor", regla: boolean\) => \(marcado === "activo"\) !== regla;/.test(mo)) F("18 · el cobro compara lo marcado con una regla contra la otra (en el correo o en la guía)");
    const gs = codigo("src/lib/guia/guia-servidor.ts");
    if (!/if \(reglaDeLoGuardado\(resultado as \{ regla\?: unknown \}\) !== hoy\) return null;/.test(gs)) F("18 · la guía guardada con otra regla no se rearma");
    if (!/const g = await guiaPara\(admin, o, cfg, regla\);/.test(gs) || !/respuestaGuia\(o, g, cfg\.uf, regla \? "activo" : "motor"\)/.test(gs)) F("18 · la guía no se arma ni se marca con la regla de su dueño");
    const lay = codigo("src/app/invierte/layout.tsx");
    if (!/<PuntajeInvierte sinPuntaje=\{sinPuntaje\}>/.test(lay) || !/reglaEncendida\(createServiceClient\(\), user\.id\)/.test(lay)) F("18 · /invierte no dice a sus chips si va sin puntaje");
    for (const p of ["ContactoForm", "DetallesInvierte", "ResultadoOpciones", "TarjetaDepto", "VistaDepto"]) if (/puntaje=/.test(codigo(`src/components/invierte-v2/${p}.tsx`))) F(`18 · ${p} dibuja el chip con puntaje sin pasar por ChipInvierte`);
    if (/puntaje=/.test(codigo("src/app/invierte/[avisoId]/sumar/page.tsx"))) F("18 · sumar dibuja el chip con puntaje sin pasar por ChipInvierte");
    if (!/!sinPuntaje && d\.datos\.score != null/.test(codigo("src/components/invierte-v2/VistaActualizado.tsx"))) F("18 · el perfil actualizado dice el puntaje con la regla");
    const pf = codigo("src/lib/invierte-v2/perfil-servidor.ts");
    if (!/\.\.\.\(regla \? \{ regla: true \} : \{\}\)/.test(pf) || !/\.\.\.\(p\.regla \? \{ p_regla: true \} : \{\}\)/.test(pf)) F("18 · las opciones de Invierte no piden los candidatos y las alternativas con la regla");
    for (const [f, re] of [["src/lib/guia/seleccion-pagina-servidor.ts", /reglaEncendida\(admin, userId\)[^;]*\? await conNivelDeHoy\(admin, filas\)/], ["src/app/api/deptos/primeros/route.ts", /items: leidos\.items\.map\(\(i\) => itemConNivelDeHoy\(i, niveles\.get\(i\.avisoId\)\)\)/]] as const) if (!re.test(codigo(f))) F(`18 · ${f} no muestra la selección con el nivel de hoy`);
  }

  // ── §18b · LAS CORRECCIONES DE LA TANDA 6 (revisión de Claude, 15-dic-2026). Acta: (1) un correo con Ajustar nunca dice «N que te
  //    convienen» a secas: «… y M para negociar», o «M para negociar», con singular y plural, en el asunto, el titular y el cuerpo; (2) el
  //    número de la franja cuenta solo los Comprar y, con la regla, es el número de la regla; (3) «Conviene desde» va debajo de la línea
  //    del nivel; (4) en la guía, el rótulo y la cifra en su línea; (5) en Invierte, el tercer nivel se llama «No conviene», también en
  //    la vigilancia; (6) lo que hoy no conviene se marca «Ya no conviene», sin puntaje y sin botón.
  {
    const { itemConNivelDeHoy, lineaRegla, YA_NO_CONVIENE } = await import("../../../src/lib/regla-comprar/correos");
    const { correoSemanal } = await import("../../../src/lib/email/correo-semanal");
    const { correoInmediato } = await import("../../../src/lib/email/correo-inmediato");
    const { INMEDIATO } = await import("../../../src/lib/guia/inmediato");
    const { convienenEnSeleccion } = await import("../../../src/lib/explorar/puerta-correos");
    const { CeldasRegla } = await import("../../../src/components/regla-comprar/CeldasRegla");
    const { ChipInvierte, PuntajeInvierte } = await import("../../../src/components/invierte-v2/PuntajeInvierte");
    const { lineaCambio, textoVeredicto } = await import("../../../src/lib/invierte-v2/cambios");
    const dep = (veredicto: string, regla: "activo" | "motor" | null = "activo") => ({ comuna: "Ñuñoa", tipologia: "2D1B", m2: 52, precioUF: 3980, veredicto, score: null, flujo: -21000, url: "https://refranco.ai/semanal", ...(regla ? { regla } : {}), ...(veredicto === "AJUSTA SUPUESTOS" ? { nivel: "Ajustar", rebajaPct: 8 } : { nivel: "Comprar" }) });
    const datos = (deptos: unknown[]) => ({ variante: "tarjetas" as const, nombre: "Camila", busca: "2 dormitorios, Ñuñoa", piePct: 20, plazoAnios: 30, deptos: deptos as never, saldo: 1, conRegalo: false, urlBoton: "https://refranco.ai/semanal", urlTres: "https://refranco.ai/checkout", urlBaja: "https://refranco.ai/semanal/baja" });
    const C = "COMPRAR", A = "AJUSTA SUPUESTOS";
    // (1) el semanal: asunto, titular y cuerpo
    const semanal: Array<[string[], string, string]> = [
      [[C, C, C], "Encontré 3 que te convienen", "encontré 3 que te convienen."],
      [[C], "Encontré 1 que te conviene", "encontré 1 que te conviene."],
      [[C, C, A], "Encontré 2 que te convienen y 1 para negociar", "encontré 2 que te convienen y 1 para negociar."],
      [[C, A, A], "Encontré 1 que te conviene y 2 para negociar", "encontré 1 que te conviene y 2 para negociar."],
      [[A], "Encontré 1 para negociar", "encontré 1 para negociar."],
      [[A, A], "Encontré 2 para negociar", "encontré 2 para negociar."],
    ];
    for (const [vs, asunto, cuerpo] of semanal) {
      const c = correoSemanal(datos(vs.map((v) => dep(v))));
      if (c.subject !== asunto) F(`18b · el semanal con [${vs.join(", ")}] tiene el asunto «${c.subject}», debía «${asunto}»`);
      if (!c.html.includes(`>${asunto}</td>`)) F(`18b · el titular del semanal con [${vs.join(", ")}] no es «${asunto}»`);
      if (!c.html.includes(cuerpo)) F(`18b · el cuerpo del semanal con [${vs.join(", ")}] no dice «${cuerpo}»`);
      if (vs.includes(A) && /\d+ que te convienen?(?! y)[.<]/.test(c.html.replace(/<title>[^<]*<\/title>/, ""))) F(`18b · el semanal con Ajustar dice «que te convienen» sin «para negociar»`);
    }
    // sin la regla, los textos de hoy
    const hoy = correoSemanal(datos([dep(C, null), dep(C, null)]));
    if (hoy.subject !== "Encontré 2 que te convienen" || !hoy.html.includes("resultan con tu pie de 20% y tu plazo de 30 años")) F(`18b · sin la regla, el semanal cambió: «${hoy.subject}»`);
    // el inmediato
    const inm = (vs: string[], regla: "activo" | null = "activo") => correoInmediato({ nombre: "Camila", busca: "2 dormitorios, Ñuñoa", piePct: 20, plazoAnios: 30, deptos: vs.map((v) => dep(v, regla)) as never, urlBoton: "https://refranco.ai/semanal", urlComprar: "https://refranco.ai/checkout", urlBaja: "https://refranco.ai/baja", saldo: 1 } as never);
    // ⚠ ACTA (15-dic-2026, ajuste a de la tanda 6, revisión de Claude: «cuando el primer número es 1, el verbo va en singular») · el
    // verbo concuerda con el PRIMER número de la frase, no con la suma. Se prueban todas las combinaciones.
    for (const [vs, asunto] of [[[C, C, A], "Aparecieron 2 que te convienen y 1 para negociar"], [[A], "Apareció 1 para negociar"], [[C], "Apareció 1 que te conviene"], [[C, C], "Aparecieron 2 que te convienen"],
      [[C, A], "Apareció 1 que te conviene y 1 para negociar"], [[C, A, A, A], "Apareció 1 que te conviene y 3 para negociar"], [[A, A], "Aparecieron 2 para negociar"], [[C, C, A, A], "Aparecieron 2 que te convienen y 2 para negociar"]] as Array<[string[], string]>) {
      const c = inm(vs);
      if (c.subject !== asunto || !c.html.includes(`${asunto}</td>`)) F(`18b · el inmediato con [${vs.join(", ")}] dice «${c.subject}», debía «${asunto}»`);
    }
    if (inm([C, A]).html.includes("deptos que convienen con lo que buscas")) F("18b · el inmediato con Ajustar dice «deptos que convienen»");
    const inmHoy = inm([C, C], null);
    if (inmHoy.subject !== INMEDIATO.asunto || !inmHoy.html.includes(INMEDIATO.titularVarios(2))) F("18b · sin la regla, el inmediato cambió");
    // (2) la franja cuenta solo los Comprar
    if (convienenEnSeleccion([dep(C), dep(A), dep(C)]) !== 2) F(`18b · la franja cuenta ${convienenEnSeleccion([dep(C), dep(A), dep(C)])} con [Comprar, Ajustar, Comprar], debía 2`);
    if (convienenEnSeleccion([{ tramo: "negociar" }, {}, { veredicto: A }]) !== 2) F("18b · sin la regla, la franja cambió");
    // ⚠ ACTA (15-dic-2026, ajuste b de la tanda 6, decisión de Fabrizio) · con un Ajustar en la lista, la franja dice solo «Hoy convienen
    // N deptos en Gran Santiago.» (N, los Comprar de la noche); sin Ajustar, «Estos son N de los…» como siempre.
    {
      const { lineaConvienen, traeAjustar } = await import("../../../src/lib/explorar/puerta-correos");
      const { puertaExplorarCorreo } = await import("../../../src/lib/explorar/puerta-correos-servidor");
      if (lineaConvienen(2, 6695, true) !== "Hoy convienen 6.695 deptos en Gran Santiago.") F(`18b · la franja con Ajustar dice «${lineaConvienen(2, 6695, true)}»`);
      if (lineaConvienen(2, 6695) !== "Estos son 2 de los 6.695 deptos que convienen hoy en Gran Santiago.") F("18b · la franja sin Ajustar cambió");
      if (!traeAjustar([dep(C), dep(A)]) || traeAjustar([dep(C), dep(C)]) || traeAjustar([{ veredicto: A }])) F("18b · traeAjustar no distingue un Ajustar de la regla");
      const p = await puertaExplorarCorreo({ baseClic: "https://refranco.ai/api/semanal/clic?t=x", de: "semanal", n: 2, regla: true, conAjustar: true }, { convienen: async () => 6695 });
      if (p?.linea !== "Hoy convienen 6.695 deptos en Gran Santiago.") F(`18b · el correo con Ajustar lleva la franja «${p?.linea}»`);
      for (const [g, re] of [["src/lib/guia/semanal-servidor.ts", /regla: correoConRegla\(deptos\), conAjustar: traeAjustar\(deptos\),/], ["src/lib/guia/del-dia-servidor.ts", /regla: correoConRegla\(deptos\), conAjustar: traeAjustar\(deptos\),/], ["src/lib/guia/inmediato-servidor.ts", /regla: correoConRegla\(items\), conAjustar: traeAjustar\(items\),/], ["src/components/deptos/PrimeraSeleccion.tsx", /lineaConvienen\(convienenEnSeleccion\(items\), datos\.totalNoche, traeAjustar\(items\)\)/], ["src/app/dashboard/page.tsx", /lineaConvienen\(convienenEnSeleccion\(filasPuerta\), totalNoche, traeAjustar\(filasPuerta\)\)/]] as Array<[string, RegExp]>)
        if (!re.test(codigo(g))) F(`18b · ${g} no le dice a la franja si la lista trae Ajustar`);
    }
    const pcs = codigo("src/lib/explorar/puerta-correos-servidor.ts");
    if (!/convienenGuardado\(p\.regla === true\)/.test(pcs)) F("18b · la franja de un correo con la regla no lee el número de la regla");
    for (const [g, re] of [["src/lib/guia/semanal-servidor.ts", /de: "semanal", n: convienenEnSeleccion\(\[\.\.\.deptos, \.\.\.deptosCortos\]\), regla: correoConRegla\(deptos\)/], ["src/lib/guia/del-dia-servidor.ts", /de: "del_dia", n: convienenEnSeleccion\(\[\.\.\.deptos, \.\.\.cortos\]\), regla: correoConRegla\(deptos\)/], ["src/lib/guia/inmediato-servidor.ts", /de: "inmediato", n: convienenEnSeleccion\(items\), regla: correoConRegla\(items\)/]] as const) if (!re.test(codigo(g))) F(`18b · ${g} no pide la franja con la regla del correo`);
    // (3) «Conviene desde» debajo de la línea del nivel
    const aj = correoSemanal(datos([dep(A)])).html;
    const iN = aj.indexOf('data-regla="nivel"'), iC = aj.indexOf('data-regla="conviene-desde"');
    if (iN < 0 || iC < 0 || iC < iN) F(`18b · en el correo, «Conviene desde» no va debajo de la línea del nivel (${iN}, ${iC})`);
    // (4) la guía: el rótulo y la cifra, cada uno en su línea
    const g = renderToStaticMarkup(createElement(CeldasRegla, { it: { veredicto: C, flujo: -61000, precioUF: 3000 }, cls: { dos: "guia-dos", k: "guia-k", v: "guia-ver", mes: "guia-flujo" } }));
    if (!/<div class="guia-k">Veredicto<\/div>/.test(g) || !/<div class="guia-k">Pones al mes<\/div><div class="guia-flujo" data-regla="mes">\$61\.000<\/div>/.test(g)) F(`18b · en la guía, el rótulo y la cifra salen pegados: ${g.replace(/<[^>]+>/g, "|")}`);
    // (5) Invierte: el tercer nivel se llama «No conviene»
    const chip = (sin: boolean, v: string) => renderToStaticMarkup(createElement(PuntajeInvierte as never, { sinPuntaje: sin } as never, createElement(ChipInvierte, { v: v as never, score: 40 })));
    if (!/No conviene/.test(chip(true, "BUSCAR OTRA")) || /Buscar/.test(chip(true, "BUSCAR OTRA"))) F(`18b · con la regla, el chip del tercer nivel dice «${chip(true, "BUSCAR OTRA").replace(/<[^>]+>/g, "")}»`);
    if (!/Ajustar/.test(chip(true, A)) || !/Comprar/.test(chip(true, C))) F("18b · con la regla, el chip no dice el nombre del nivel");
    if (/No conviene/.test(chip(false, "BUSCAR OTRA"))) F("18b · sin la regla, el chip del tercer nivel cambió");
    const caida = lineaCambio({ tipo: "nivel", antes: { nivel: "Comprar" }, despues: { nivel: "No conviene" } }, "2026-12-15") ?? "";
    if (/Buscar/i.test(caida) || !/ya no conviene/.test(caida) || /no conviene.*no conviene/i.test(caida)) F(`18b · la vigilancia dice el cambio a No conviene como «${caida}»`);
    if (!/Buscar otr/.test(textoVeredicto("COMPRAR", "BUSCAR OTRA"))) F("18b · sin la regla, la vigilancia cambió su frase");
    if (!/!sinPuntaje && datos\.score != null/.test(codigo("src/components/invierte-v2/TarjetaDepto.tsx"))) F("18b · TarjetaOtra dice el puntaje con la regla");
    if (!/!sinPuntaje && o\.score != null/.test(codigo("src/app/invierte/[avisoId]/sumar/page.tsx"))) F("18b · los parecidos de sumar dicen el puntaje con la regla");
    // (6) lo que hoy no conviene: «Ya no conviene», sin puntaje, sin la cifra y sin botón
    const it = { avisoId: "x", veredicto: "COMPRAR" as string | null, score: 80 as number | null, flujo: -50000, precioUF: 3000 };
    for (const n of [{ nivel: "No conviene" as const, rebajaPct: null }, { nivel: "Ajustar" as const, rebajaPct: 22 }]) {
      const x = itemConNivelDeHoy(it, n);
      if (!(x as { yaNoConviene?: boolean }).yaNoConviene || x.score !== null || x.veredicto === "COMPRAR") F(`18b · ${n.nivel} ${n.rebajaPct ?? ""} no queda «Ya no conviene» sin puntaje`);
      const l = lineaRegla(x);
      if (l.etiqueta !== YA_NO_CONVIENE || l.mes !== null || l.convieneDesde !== null) F(`18b · lo que ya no conviene dice «${l.etiqueta}» con ${l.mes ? "la cifra" : "—"}`);
    }
    if ((itemConNivelDeHoy(it, { nivel: "Comprar", rebajaPct: null }) as { yaNoConviene?: boolean }).yaNoConviene) F("18b · un Comprar quedó «Ya no conviene»");
    const sl = codigo("src/app/semanal/semanal-lista.tsx");
    if (!/if \(it\.yaNoConviene\) return <><\/>;/.test(sl) || !/!it\.yaNoConviene && puedeInvertir\(/.test(sl)) F("18b · en la selección, lo que ya no conviene tiene botón");
    const { puedeAnalizarPrimero } = await import("../../../src/lib/guia/del-dia");
    const pa = { token: "t", combinacion: { piePct: 20, plazoAnios: 30 } };
    if (puedeAnalizarPrimero(pa, { enSeleccion: true, yaNoConviene: true }) || !puedeAnalizarPrimero(pa, { enSeleccion: true })) F("18b · en la primera selección, lo que ya no conviene tiene botón");
  }

  // ── §19 · EL INFORME CON LA REGLA (tanda 7, 15-dic-2026; láminas 20 y 20a) ─────────────────────────────────────────────────────────
  // ACTA: el informe que nace de un aviso con la regla encendida para la persona guarda `results.regla` (informe-servidor.ts) y su portada
  // dice el NIVEL: chip, titular, cifra grande, «Esto es lo que pesa» con tres filas (flecha arriba azul, abajo ciruela, nunca rojo) y la
  // segunda capa «Con tu crédito» con la TIR y el Franco Score. El nivel es el de la noche si el precio y el arriendo son los de la noche y
  // la versión del cálculo es la de hoy; si no, se recalcula. Los informes de antes no se tocan. El cobro compara nivel con nivel; el pop-up
  // no recalcula el veredicto con el pie ni el plazo; Franco dice «conviene» y da el puntaje solo si se lo preguntan.
  {
    const I = await import("../../../src/lib/regla-comprar/informe");
    const S = await import("../../../src/lib/regla-comprar/informe-servidor");
    const base = { version: ReglaActivo.VERSION_ACTIVO, nivel: "Comprar", nivelSinMargen: null, rebajaPct: null, rebajaSobre15: null, precioUF: 4000, objetivoUF: null, gEsperable: 1, gNormal: 3, gEmpate: 0.6, tirDepto: 6.1, tirObjetivo: null, valorMedioUF: 4000, testigo: "precio", tirPlata: 9.5, piePct: 20, plazo: 30, cambio: null, fuente: "noche", insumos: { tasa: 4.1, uf: 39600, at: "2026-12-15T05:00:00Z" } } as const;
    type RI = Parameters<typeof I.portadaRegla>[0];
    const P = (r: Partial<RI>, flujo = -78000) => I.portadaRegla({ ...base, ...r } as RI, { flujo, score: 68, comuna: "Ñuñoa", codigo: "F-48210" });
    // (a) Comprar: la lámina 20
    const c = P({});
    if (c.linea !== "Ñuñoa · Renta larga · F-48210" || c.chip !== "✓ COMPRAR" || c.clase !== "c") F(`19 · Comprar: línea «${c.linea}» o chip «${c.chip}» no son los de la lámina 20`);
    if (c.titular !== "Conviene: deja ganancia aunque el depto suba poco de valor." || c.cifra !== "$78.000 que pones al mes" || c.subtitulo !== "Compra. Esto es lo que pesa:") F(`19 · Comprar: «${c.titular}» / «${c.cifra}» / «${c.subtitulo}»`);
    if (c.filas.length !== 3 || c.filas[0].dir !== "arriba" || c.filas[0].cifra !== "6,1 %" || !/sube solo 1 % al año/.test(c.filas[0].texto) || c.filas[2].dir !== "abajo" || c.filas[2].cifra !== "$78.000") F(`19 · Comprar: las filas no son las de la lámina (${JSON.stringify(c.filas)})`);
    if (c.capa.titulo !== "Con tu crédito: pie 20 % a 30 años" || c.capa.tir !== "9,5 %" || c.capa.score !== "68 de 100" || c.cifraNota !== null) F(`19 · Comprar: la segunda capa «${JSON.stringify(c.capa)}» o una línea chica bajo la cifra`);
    if (P({ gEsperable: 1.8 }).filas[0].texto.indexOf("1,8 %") < 0) F("19 · la primera fila de un Comprar no usa lo esperable de su comuna (dice un 1 % fijo)");
    // (b) Ajustar: la lámina 20a, en ciruela
    const a = P({ nivel: "Ajustar", nivelSinMargen: "Ajustar", rebajaPct: 8, rebajaSobre15: false, objetivoUF: 3680, tirDepto: 3.9, tirObjetivo: 5.0 }, 24000);
    if (a.chip !== "− AJUSTAR" || a.clase !== "a" || a.titular !== "Conviene si lo consigues en UF 3.680." || a.cifra !== "8 % menos que el precio publicado" || a.subtitulo !== "Negocia. Esto es lo que pesa:") F(`19 · Ajustar: «${a.chip}» «${a.titular}» «${a.cifra}»`);
    if (a.filas[0].dir !== "abajo" || a.filas[1].texto !== "A UF 3.680 pasa a Comprar." || a.filas[1].cifra !== "5,0 %" || a.filas[2].texto !== "El arriendo cubre la cuota." || a.filas[2].cifra !== "+$24.000") F(`19 · Ajustar: las filas no son las de la lámina 20a (${JSON.stringify(a.filas)})`);
    // (c) por poco: el texto aprobado
    const pp = P({ nivel: "Ajustar", nivelSinMargen: "Comprar", rebajaPct: 2.8, rebajaSobre15: false, objetivoUF: 3888 });
    if (pp.titular !== "Conviene por poco: si el arriendo sale algo más bajo, deja de convenir. Con holgura, conviene desde UF 3.888.") F(`19 · por poco: «${pp.titular}»`);
    // (d) más de 15 % y No conviene: se muestran como No conviene, sin precio objetivo
    // ⚠ ACTA (15-dic-2026, revisión de la tanda 7 por Claude en Chrome) · el subtítulo es «No conviene. Esto es lo que pesa:» (ni «Busca
    // otro» ni «No lo compres»); LA CIFRA GRANDE ES LA RAZÓN —«Tendría que subir X % al año», con la línea chica «lo esperable en [comuna] es
    // Y %»; sobre 15 %, «Ni con 15 % menos llega a convenir»— y lo del mes pasa a ser la TERCERA fila; ninguna fila repite la cifra de
    // arriba; la caja del Franco Score no va (queda solo la TIR de tu plata). Antes: subtítulo «No lo compres…», la cifra era lo del mes y
    // la segunda fila «Para convenir tendría que subir 4,6 % al año · 4,6 %».
    for (const [n, r, cifra, nota] of [
      ["Ajustar sobre 15 %", { nivel: "Ajustar", nivelSinMargen: "Ajustar", rebajaSobre15: true, objetivoUF: null, gEmpate: 2.4, valorMedioUF: 3700 }, "Ni con 15 % menos llega a convenir", "Tendría que subir 2,4 % al año; lo esperable en Ñuñoa es 1 %"],
      ["No conviene", { nivel: "No conviene", nivelSinMargen: "No conviene", gEmpate: 4.6, valorMedioUF: 3700 }, "Tendría que subir 4,6 % al año", "lo esperable en Ñuñoa es 1 %"],
      ["No conviene sin empate", { nivel: "No conviene", nivelSinMargen: "No conviene", gEmpate: null, valorMedioUF: 3700 }, "Ni subiendo mucho de valor llega a convenir", "lo esperable en Ñuñoa es 1 %"],
    ] as const) {
      const p = P(r as Partial<RI>);
      if (p.chip !== "✕ NO CONVIENE" || p.clase !== "b" || /UF \d/.test(p.titular) || p.subtitulo !== "No conviene. Esto es lo que pesa:") F(`19 · ${n}: no se muestra como No conviene («${p.chip}» «${p.titular}» «${p.subtitulo}»)`);
      if (/Ajustar/i.test(JSON.stringify(p)) || /Busca otro|No lo compres/.test(JSON.stringify(p))) F(`19 · ${n}: nombra «Ajustar», «Busca otro» o «No lo compres»`);
      if (p.cifra !== cifra || p.cifraNota !== nota) F(`19 · ${n}: la cifra grande es «${p.cifra}» / «${p.cifraNota}», debía «${cifra}» / «${nota}»`);
      if (p.filas.length !== 3 || p.filas[2].texto !== "El arriendo no cubre la cuota: pones plata cada mes." || p.filas[2].cifra !== "$78.000") F(`19 · ${n}: lo del mes no es la tercera fila (${JSON.stringify(p.filas)})`);
      const deArriba: string[] = [...(p.cifra.match(/\d+(,\d+)? %/g) ?? []), ...((p.cifraNota ?? "").match(/\d+(,\d+)? %(?= al año)/g) ?? [])];
      for (const f of p.filas) if (deArriba.some((x) => f.cifra === x || f.texto.includes(x))) F(`19 · ${n}: una fila repite la cifra de arriba («${f.texto}» ${f.cifra})`);
      if (p.capa.score !== null || p.capa.tir == null) F(`19 · ${n}: la portada muestra la caja del Franco Score («${p.capa.score}») o pierde la TIR`);
    }
    if (P({ nivel: "Ajustar", nivelSinMargen: "Ajustar", rebajaPct: 8, rebajaSobre15: false, objetivoUF: 3680 }).capa.score !== "68 de 100") F("19 · un Ajustar perdió la caja del Franco Score");
    if (I.nivelVisible({ nivel: "Ajustar", rebajaSobre15: true, objetivoUF: 3400 }) !== "No conviene" || I.nivelVisible({ nivel: "Ajustar", rebajaSobre15: false, objetivoUF: 3400 }) !== "Ajustar") F("19 · un Ajustar con más de 15 % no se muestra como No conviene (o uno con precio objetivo deja de ser Ajustar)");
    if (I.veredictoDeRegla({ ...base, nivel: "Ajustar", rebajaSobre15: true, objetivoUF: null } as RI) !== "BUSCAR OTRA" || I.veredictoDeRegla({ ...base, nivel: "Ajustar", rebajaPct: 8, objetivoUF: 3680 } as RI) !== "AJUSTA SUPUESTOS") F("19 · el veredicto del informe no sigue al nivel visible");
    // (e) nunca rojo, montos en miles
    for (const p of [c, a, pp]) for (const f of p.filas) if (f.cifra && /\$\d{1,3}\.\d{3}\.\d{3}|\$\d+\.\d{3}(?!$)/.test(f.cifra) && !/000$/.test(f.cifra)) F(`19 · un monto no va a miles: «${f.cifra}»`);
    // (f) el cambio, con «conviene» y nunca el nivel como verbo
    const cam = (r: Partial<RI>) => I.lineaCambio({ ...base, ...r } as RI) ?? "";
    if (cam({ cambio: "arriendo", nivel: "Ajustar", rebajaPct: 6, objetivoUF: 3760 }) !== "Con el arriendo que pusiste, conviene desde UF 3.760.") F(`19 · cambio de arriendo: «${cam({ cambio: "arriendo", nivel: "Ajustar", rebajaPct: 6, objetivoUF: 3760 })}»`);
    if (cam({ cambio: "precio", precioUF: 3700 }) !== "Con UF 3.700, conviene.") F(`19 · cambio de precio: «${cam({ cambio: "precio", precioUF: 3700 })}»`);
    if (cam({}) !== "") F("19 · sin cambio, el informe dice una línea de cambio");
    if (I.avisoCambioRegla({ ...base, nivel: "Ajustar", rebajaPct: 6, objetivoUF: 3760 } as RI) !== "Cambió desde que lo viste: ahora conviene desde UF 3.760.") F("19 · el aviso del cobro con la regla no es el aprobado");
    for (const t of [c, a, pp].flatMap((p) => [p.titular, ...p.filas.map((f) => f.texto)])) if (/\b(compra|ajusta|ajustar)\b(?! esto)/i.test(t) && !/pasa a Comprar/.test(t)) F(`19 · un texto usa el nivel como verbo: «${t}»`);
    // (g) el pop-up: sin «Con pie 10 % cambia a…», solo lo que se pone al mes
    // ⚠ ACTA (15-dic-2026, revisión de la tanda 7) · lo del mes va EN LA LÍNEA DEL CHIP: «Te sobran al mes +$12.000» o «Pones al mes
    // $120.000», a miles y sin rojo (antes «flujo +$12.383 te queda» y una línea aparte «Con pie 10 % a 30 años, pones…», que repetía la
    // cifra); «Retorno bruto» pasa a «Rinde al año (bruto)»; el dividendo, a miles; y el chip se queda visible al cambiar el pie o el plazo.
    if (I.POPUP_REGLA.mes(-45120) !== "Pones al mes $45.000" || I.POPUP_REGLA.mes(12383) !== "Te sobran al mes +$12.000" || I.POPUP_REGLA.mes(-300) !== "Te sobran al mes +$0") F(`19 · el pop-up dice lo del mes «${I.POPUP_REGLA.mes(-45120)}» / «${I.POPUP_REGLA.mes(12383)}»`);
    if (I.POPUP_REGLA.derivado({ label: "Retorno bruto", valor: "6,7% anual" }).label !== "Rinde al año (bruto)" || I.POPUP_REGLA.derivado({ label: "Dividendo", valor: "$412.345/mes" }).valor !== "$412.000/mes") F("19 · el pop-up con la regla dice «Retorno bruto» o el dividendo no va a miles");
    {
      const popR = codigo("src/components/guia/AvisoAntesDeAnalizar.tsx");
      if (!/\.map\(\(x\) => \(regla \? POPUP_REGLA\.derivado\(x\) : x\)\)/.test(popR)) F("19 · el pop-up no pasa los derivados por la regla");
      if (!/const enTarjeta = regla && cambio\s*\? \{ \.\.\.cambio\.base, flujo:/.test(popR)) F("19 · con la regla, el chip del pop-up se va al cambiar el pie o el plazo");
      const lineaR = popR.slice(popR.indexOf('data-aviso="veredicto-regla" aria-label={POPUP_REGLA.frase(enTarjeta'), popR.indexOf("negociado && siConsigues ?"));
      if (!/<span data-aviso="mes">\{POPUP_REGLA\.mes\(enTarjeta\.flujo\)\}<\/span>/.test(lineaR) || /textoFlujo|flujo \{/.test(lineaR)) F("19 · la línea del chip con la regla no dice «Te sobran al mes» / «Pones al mes»");
      if (/data-aviso="pones"/.test(popR)) F("19 · el pop-up repite lo del mes en una línea aparte");
    }
    if (I.POPUP_REGLA.frase("AJUSTA SUPUESTOS", 3010) !== "conviene desde UF 3.010" || I.POPUP_REGLA.frase("BUSCAR OTRA", null) !== "no conviene" || I.POPUP_REGLA.frase("COMPRAR", null) !== "conviene") F("19 · la frase del pop-up no dice «conviene»");
    const pop = codigo("src/components/guia/AvisoAntesDeAnalizar.tsx");
    if (!/const da = !regla && cambio && cambiada && recal \? textoCambio\(/.test(pop)) F("19 · con la regla, el pop-up todavía dice «Con pie 10 % cambia a…»");
    if (!/const bloqueado = regla \? false : bloqueaAnalizar\(/.test(pop)) F("19 · con la regla, el pop-up frena «Analizar» esperando un veredicto que no cambia");
    if (!/<ChipVeredicto v=\{enTarjeta\.veredicto as Veredicto\} etiqueta=\{etiquetaRegla\(enTarjeta\.veredicto\)\} \/> \{POPUP_REGLA\.frase\(enTarjeta\.veredicto, regla\.objetivoUF\)\}/.test(pop)) F("19 · el chip del pop-up con la regla lleva puntaje o no dice «conviene»");
    // (h) el cálculo: la noche solo con el mismo precio, el mismo arriendo y la versión de hoy
    const xFalso = { aviso: { precioUF: 4000, condicion: "usado" }, candidato: { precioUF: 4000 }, arriendoMensual: 750000, frenoPct: 0, cfg: { tasa: 4.1, uf: 39600 }, asOf: new Date() } as unknown as ReglaActivo.Insumos;
    const vivo = (o: Record<string, unknown>) => ({ x: xFalso, baseUF: null, nivel: "Comprar", gEmpate: 0.6, gPesimista: 1, frenoConDato: true, guardado: {} as never, flujosNoche: {}, rebajaPct: null, rebajaSobre15: null, nivelSinMargen: "Comprar", testigo: "precio", at: "2026-12-15T05:00:00Z", version: ReglaActivo.VERSION_ACTIVO, ...o }) as unknown as Awaited<ReturnType<typeof import("../../../src/lib/activo/vivo-servidor").avisoVivo>>;
    const noche = S.reglaDelAviso(vivo({})!, { precioUF: 4000, arriendo: 750000, piePct: 20, plazo: 30 });
    if (noche?.fuente !== "noche" || noche.nivel !== "Comprar" || noche.cambio !== null) F("19 · con los datos de la noche, el nivel no es el guardado");
    if (S.cambioContraNoche(xFalso, { precioUF: 4000, arriendo: 700000 }) !== "arriendo" || S.cambioContraNoche(xFalso, { precioUF: 3900, arriendo: 750000 }) !== "precio" || S.cambioContraNoche(xFalso, { precioUF: 3900, arriendo: 1 }) !== "ambos") F("19 · cambioContraNoche no distingue precio, arriendo y ambos");
    const otra = await S.reglaParaInforme({} as SupabaseClient, { userId: "u", avisoId: "a", precioUF: 4000, arriendo: 750000, piePct: 20, plazo: 30 }, { encendida: async () => true, vivo: async () => vivo({ version: "otra-version" }) });
    if (otra?.fuente === "noche") F("19 · una fila de otra versión del cálculo da el nivel guardado (no se recalcula)");
    let leyo = false;
    const apagada = await S.reglaParaInforme({} as SupabaseClient, { userId: "u", avisoId: "a", precioUF: 4000, arriendo: 750000, piePct: 20, plazo: 30 }, { encendida: async () => false, vivo: async () => { leyo = true; return vivo({}); } });
    if (apagada !== null || leyo) F("19 · con la regla apagada para la persona, el informe calcula (o lee) el nivel");
    const revienta = await S.reglaParaInforme({} as SupabaseClient, { userId: "u", avisoId: "a", precioUF: 4000, arriendo: 750000, piePct: 20, plazo: 30 }, { encendida: async () => true, vivo: async () => { throw new Error("x"); } });
    if (revienta !== null) F("19 · si la lectura revienta, el informe no sale con el motor");
    // (i) el cableado: la ruta guarda la regla y compara nivel con nivel; el informe la lee de la fila guardada
    const ruta = codigo("src/app/api/lo-que-sigue/guia/analizar/route.ts");
    if (!/const regla = reglaHoy !== undefined \? reglaHoy : await reglaParaInforme\(admin, \{ userId: user\.id, avisoId: aviso\.avisoId, precioUF: body\.precio, arriendo: body\.arriendo, piePct: body\.piePct, plazo: body\.plazoCredito \}\);\s*const result = regla \? \{ \.\.\.runAnalysis\(body, ufValue, medianaComuna\), regla \} : runAnalysis\(body, ufValue, medianaComuna\);/.test(ruta)) F("19 · la ruta no guarda results.regla al crear el informe");
    if (!/const mostrado = reglaPersona\s*\?\s*\(reglaHoy \? \(desdeCorreo \? mostradoCorreo : mostradoGuia \?\? await mostradoDeNivel\(admin, aviso\.avisoId\)/.test(ruta)) F("19 · con la regla, lo mostrado no es el nivel (o se coteja sin el nivel de hoy)");
    if (!/const hoy: VeredictoHoy = reglaHoy\s*\?\s*\{ veredicto: veredictoDeRegla\(reglaHoy\), score: null, frase: avisoCambioRegla\(reglaHoy\) \}/.test(ruta)) F("19 · con la regla, lo de hoy no es el nivel (o el aviso no dice «conviene»)");
    if (!/delInforme = regla \? \{ veredicto: veredictoDeRegla\(regla\), score: null \}/.test(ruta)) F("19 · el pop-up compara el informe con la regla contra un puntaje");
    const ms = codigo("src/lib/guia/mostrado-servidor.ts");
    if ((ms.match(/if \(deOtraRegla\(reglaDeLoGuardado\((it|r)\), opts\.regla === true\)\) return null;/g) ?? []).length !== 2) F("19 · el correo o la guía se comparan contra la otra regla");
    const ltr = codigo("src/app/analisis/[id]/informe-ltr.tsx");
    if (!/const reglaGuardada = reglaDeResults\(\(data as \{ results\?: unknown \}\)\.results\);/.test(ltr) || !/reglaGuardada && analisis\.user_id && \(await reglaEncendida\(createServiceClient\(\), analisis\.user_id\)\) \? reglaGuardada : null/.test(ltr)) F("19 · el informe no lee la regla de la fila guardada con la regla encendida para su dueño");
    const grid = codigo("src/components/analysis/SubjectCardGrid.tsx");
    if (!/!portadaRegla && hallazgosOrdenados\.length > 0/.test(grid) || !/\{portadaRegla \? despuesDeLaCard : \(/.test(grid)) F("19 · con la regla, el informe repite los hallazgos o la recomendación del motor");
    // (j) Franco dentro del depto
    const { CASOS_DEPTO_REGLA } = await import("../banco/situaciones/regla-comprar");
    const { respuestaConviene } = await import("../../../src/lib/franco-conversa/depto/dudas-codigo");
    const { respuestaPuntaje } = await import("../../../src/lib/franco-conversa/depto/responder");
    // RD-07 (la plusvalía) corre en §23.
    for (const k of CASOS_DEPTO_REGLA.filter((x) => x.pregunta !== "plusvalia")) {
      const t = (k.pregunta === "conviene" ? respuestaConviene({ veredicto: "COMPRAR", score: null, aFavor: null, enContra: null, regla: k.regla }) : respuestaPuntaje({ score: null, regla: k.regla })) ?? "";
      if (!k.si.every((re) => re.test(t)) || k.no.some((re) => re.test(t))) F(`19 · banco ${k.id} (${k.nota}): «${t}»`);
    }
    if (respuestaPuntaje({ score: 74 }) !== "El informe le da 74 de 100.") F("19 · sin la regla, Franco cambió cómo da el puntaje");
    const ds = codigo("src/lib/franco-conversa/depto/datos-servidor.ts");
    if (!/rf \? \{ \.\.\.d, veredicto: rf\.veredicto, score: null, regla: \{ \.\.\.rf\.regla, score: d\.score \?\? null \} \} : d/.test(ds) || (ds.match(/conRegla\(/g) ?? []).length < 2) F("19 · Franco no lee el nivel del informe (o dice el puntaje sin que se lo pregunten)");
    // (k) «Lo que ve Franco»: el nivel solo con la regla para todos, y sin rehacer lecturas
    if (!/const nivelRegla = \(await reglaEnLosMensajes\(\)\) \?/.test(codigo("src/lib/invierte-v2/lectura-franco-servidor.ts"))) F("19 · «Lo que ve Franco» lee el nivel con la regla solo en prueba (la lectura la ven todos)");
    // (l) la portada con la regla (revisión de la tanda 7): toda en Inter, «74 de 100» en una línea, sin la frase del motor y, con
    // No conviene, sin la caja del Franco Score.
    {
      const por = codigo("src/components/analysis/portada/PortadaInforme.tsx");
      if (!/<h1 className="doc-headline doc-regla-titular" data-regla="titular">/.test(por) || !/\.doc-dictamen \.doc-hero \.doc-headline\.doc-regla-titular,\s*\.doc-dictamen \.doc-hero \.doc-regla-chip\{font-family:var\(--font-ui/.test(por)) F("19 · el titular (o el chip) de la portada con la regla no va en Inter");
      if (!/\.doc-dictamen \.doc-regla-caja-v\{[^}]*white-space:nowrap/.test(por)) F("19 · «74 de 100» puede partirse en dos líneas");
      if (!/\{!regla && titular && <span className="sr-only">/.test(por)) F("19 · con la regla, la portada sigue dibujando la frase del motor");
      if (!/\{regla\.capa\.score && <div className="doc-regla-caja" data-regla="score">/.test(por)) F("19 · la caja del Franco Score se dibuja aunque no tenga puntaje");
      if (!/\{regla\.cifraNota && <p className="doc-regla-nota" data-regla="cifra-nota">\{conPctPegado\(regla\.cifraNota\)\}<\/p>\}/.test(por)) F("19 · la línea chica bajo la cifra no se dibuja");
      if (!/<span className="doc-keyfig-fig">\{conPctPegado\(regla\.cifra\)\}<\/span>/.test(por) || I.conPctPegado("subir 4 % al año") !== "subir 4\u00a0% al año") F("19 · el «%» de la cifra grande se puede separar de su número");
    }
    // (m) lo esperable sale de la comuna del depto: el g pesimista de la noche o 1 % más el freno de la comuna
    {
      const pes = S.reglaDelAviso(vivo({ gPesimista: 0.39 })!, { precioUF: 4000, arriendo: 750000, piePct: 20, plazo: 30 });
      const frenoX = { ...xFalso, frenoPct: -0.61 } as ReglaActivo.Insumos;
      const fre = S.reglaDelAviso(vivo({ gPesimista: null, x: frenoX })!, { precioUF: 4000, arriendo: 750000, piePct: 20, plazo: 30 });
      if (pes?.gEsperable !== 0.39 || fre?.gEsperable !== 0.39) F(`19 · lo esperable del informe no sale de la comuna (${pes?.gEsperable} / ${fre?.gEsperable}, debía 0,39 con el freno de Santiago)`);
      if (!P({ gEsperable: 0.39 }).filas[0].texto.includes("sube solo 0,4 % al año")) F("19 · con freno, la primera fila del Comprar no dice lo esperable de su comuna");
    }
    // (n) los casos de prueba son avisos reales y coherentes: el nivel del caso, y la cifra del mes con el signo de lo que se pone
    {
      const M = (await import("../../../src/app/dev/regla-comprar/muestras-t7.json")).default as unknown as Record<string, { comuna: string; flujo2030: number | null; regla: RI }>;
      const esperado: Record<string, string> = { "t7-comprar": "Comprar", "t7-ajustar": "Ajustar", "t7-por-poco": "Ajustar", "t7-no": "No conviene", "t7-no-15": "No conviene", "t7-freno": "Comprar" };
      for (const [k, n] of Object.entries(esperado)) {
        const m = M[k];
        if (!m || I.nivelVisible(m.regla) !== n) { F(`19 · el caso ${k} no es un ${n} real`); continue; }
        if (k === "t7-por-poco" && !I.porPoco(m.regla)) F("19 · el caso por poco no conviene por poco");
        if (m.flujo2030 != null && m.regla.tirPlata != null && m.flujo2030 < -150000 && m.regla.tirPlata > 6) F(`19 · el caso ${k} pone ${m.flujo2030} al mes y su plata gana ${m.regla.tirPlata} %`);
      }
      if (!(M["t7-freno"] && M["t7-freno"].regla.gEsperable < 1 && M["t7-freno"].comuna === "Santiago")) F("19 · falta el caso con freno (una comuna donde lo esperable no es 1 %)");
      // ⚠ ACTA (15-dic-2026, tanda 7 segunda parte) · el informe de cada caso se arma en muestra-t7.ts (lo comparten la página, el panel de
      // muestra y la imagen para compartir); antes, tanda7.tsx importaba el JSON. La regla es la misma: las cifras salen de los avisos reales.
      const t7 = codigo("src/app/dev/regla-comprar/tanda7.tsx"), mt7 = codigo("src/app/dev/regla-comprar/muestra-t7.ts");
      if (/tirPlata:\s*-?\d/.test(t7 + mt7) || !/import muestras from "\.\/muestras-t7\.json";/.test(mt7) || !/const \{ fix, m, input, uf, snap, results, regla, comuna \} = informeDeMuestra\(caso\);/.test(t7)) F("19 · la página de prueba inventa las cifras de la regla en vez de usar los avisos reales");
    }
  }

  // ── §20 · EL INTERIOR DEL INFORME CON LA REGLA (tanda 7, segunda parte, 15-dic-2026; lámina 19b) ──────────────────────────────────────
  // ACTA: con la regla, nada dentro del informe ni alrededor contradice a la portada.
  //   (a) «Si el depto sube de valor» reemplaza a la TIR suelta a 10 años y a su «bajo 6 % conviene más otra inversión»: filas 1, 3 y 5 %,
  //       columnas «Del depto» (sin crédito) y «De tu plata» (con el pie y el plazo del informe), con la misma función que usa la regla
  //       (tirConG). La fila de lo esperable reusa tirDepto y tirPlata: la caja de la portada y la tabla dicen el mismo número. Si lo
  //       esperable no es 1, 3 ni 5 %, entra como cuarta fila, en su orden, marcada «lo esperable en [comuna]».
  //   (b) La caja «Ganancia de tu plata (TIR)» lleva la línea chica «si sube lo esperable»; la fila de la portada va sin los dos puntos.
  //   (c) «A qué precio cerrar» dice el precio de la regla, sin «pie 25 %», sin «✓ Comprar» del motor y sin el otro umbral de «Hasta dónde».
  //   (d) «Plusvalía» dice que Franco decide con lo esperable de la comuna, no con 3 % para todas; «Tu resultado a 10 años» queda como
  //       escenario rotulado «si sube 3 % al año», sin la TIR del motor (que a 3 % no coincide con la fila de 3 % de la tabla: t7-no da 7,8
  //       contra 5,9); la planilla del cálculo tampoco la muestra, y «la cifra que usa la TIR» pasa a «Escenario: si sube 3 % al año».
  //   (e) El panel, la línea «tu informe» de las tarjetas, la imagen para compartir y la vista previa del enlace dicen el nivel, sin puntaje.
  //       La vista del panel cuenta y filtra con el nivel (migración 20261216_panel_nivel_regla). El PDF de renta larga no existe desde T5.
  //   Los informes de antes y los del asistente no cambian: sin results.regla, todo lo de siempre.
  {
    const I = await import("../../../src/lib/regla-comprar/informe");
    const base = { version: ReglaActivo.VERSION_ACTIVO, nivel: "Comprar", nivelSinMargen: null, rebajaPct: null, rebajaSobre15: null, precioUF: 4000, objetivoUF: null, gEsperable: 1, gNormal: 3, gEmpate: 0.6, tirDepto: 6.1, tirObjetivo: null, valorMedioUF: 4000, testigo: "precio", tirPlata: 9.5, piePct: 20, plazo: 30, cambio: null, fuente: "noche", insumos: { tasa: 4.1, uf: 39600, at: "2026-12-15T05:00:00Z" },
      tabla: [{ g: 1, depto: 6.1, plata: 9.5, esperable: true }, { g: 3, depto: 8.1, plata: 14.2, esperable: false }, { g: 5, depto: 10.1, plata: 18.9, esperable: false }] } as const;
    type RI = Parameters<typeof I.portadaRegla>[0];
    const P = (r: Partial<RI>) => I.portadaRegla({ ...base, ...r } as RI, { flujo: -78000, score: 68, comuna: "Ñuñoa", codigo: "F-48210" });
    // (a) la tabla
    {
      const c = P({});
      const t = c.interior.tabla;
      if (!t || t.titulo !== "Si el depto sube de valor" || t.cols.join("|") !== "Del depto|De tu plata" || t.nota !== "Del depto: sin crédito. De tu plata: con pie 20 % a 30 años.") F(`20 · la tabla no es la de la lámina 19b (${JSON.stringify(t)})`);
      else {
        if (t.filas.map((x) => x.sube).join("|") !== "Sube 1 % al año|Sube 3 % al año|Sube 5 % al año") F(`20 · las filas de la tabla no son 1, 3 y 5 % (${t.filas.map((x) => x.sube).join(" / ")})`);
        const esp = t.filas.filter((x) => x.esperable);
        if (esp.length !== 1 || esp[0].esperable !== "lo esperable en Ñuñoa" || esp[0].plata !== c.capa.tir || esp[0].depto !== c.filas[0].cifra) F(`20 · la fila de lo esperable no dice el mismo número que la portada (${JSON.stringify(esp)} contra ${c.capa.tir} / ${c.filas[0].cifra})`);
      }
      const neg = P({ tirPlata: -0.47, tabla: [{ g: 1, depto: 2.73, plata: -0.47, esperable: true }, { g: 3, depto: 4.73, plata: 5.92, esperable: false }] });
      if (neg.capa.tir !== neg.interior.tabla?.filas[0].plata) F(`20 · negativa, la caja («${neg.capa.tir}») y la tabla («${neg.interior.tabla?.filas[0].plata}») no dicen lo mismo`);
      if (P({ tabla: undefined }).interior.tabla !== null) F("20 · un informe sin tabla guardada inventa una");
      // los casos reales: la fila de lo esperable es la de la regla, y Santiago (0,4 %) suma una cuarta fila en su orden
      const M = (await import("../../../src/app/dev/regla-comprar/muestras-t7.json")).default as unknown as Record<string, { regla: RI }>;
      for (const [k, m] of Object.entries(M)) {
        const tb = m.regla.tabla ?? [];
        const e = tb.filter((x) => x.esperable);
        if (e.length !== 1 || e[0].g !== m.regla.gEsperable || e[0].depto !== m.regla.tirDepto || e[0].plata !== m.regla.tirPlata) F(`20 · ${k}: la fila de lo esperable no es la TIR de la regla`);
        if (tb.map((x) => x.g).join() !== [...tb.map((x) => x.g)].sort((a, b) => a - b).join() || ![1, 3, 5].every((g) => tb.some((x) => x.g === g))) F(`20 · ${k}: la tabla no trae 1, 3 y 5 % en orden`);
        for (let i = 1; i < tb.length; i++) if ((tb[i].plata ?? 0) <= (tb[i - 1].plata ?? 0) || (tb[i].depto ?? 0) <= (tb[i - 1].depto ?? 0)) F(`20 · ${k}: la ganancia no crece con lo que sube el depto`);
      }
      if ((M["t7-freno"]?.regla.tabla ?? []).length !== 4) F("20 · con lo esperable fuera de 1, 3 y 5 % (Santiago), la tabla no suma la cuarta fila");
      const srv = codigo("src/lib/regla-comprar/informe-servidor.ts");
      if (!/\.map\(\(gg\) => \(gg === gPes \? \{ g: gg, depto: tirDepto, plata: tirPlata, esperable: true \} : \{ g: gg, depto: tg\(cDepto, gg\), plata: tg\(cPlata, gg\), esperable: false \}\)\)/.test(srv) || !/tirPlata, tabla, piePct: p\.piePct/.test(srv) || !/const tabla: FilaGanancia\[\] = \[\.\.\.G_TABLA, gPes\]\.filter\(\(v, i, a\) => a\.indexOf\(v\) === i\)\.sort\(\(a, b\) => a - b\)/.test(srv)) F("20 · la tabla no se calcula con la función de la regla (o no se guarda)");
      const ln = codigo("src/components/analysis/LosNumeros.tsx");
      if (!/<SeisCifras cifras=\{conTabla \? cifras\.filter\(\(c\) => c\.glosa !== "tir"\) : cifras\} onCalculo=\{onCalculo\} despues=\{conTabla \? <TablaGanancias t=\{conTabla\} \/> : undefined\} \/>/.test(ln)) F("20 · con la tabla, la TIR suelta a 10 años se sigue dibujando (o la tabla no)");
      if (!/despues != null|\{despues\}/.test(codigo("src/components/analysis/shared/SeisCifras.tsx"))) F("20 · las seis cifras no dibujan lo que va después (la tabla)");
    }
    // (b) la caja y la fila de la portada
    {
      const c = P({});
      if (c.capa.tirNota !== "si sube lo esperable" || P({ tirPlata: null }).capa.tirNota !== null) F(`20 · la caja de la TIR no dice con qué supuesto está («${c.capa.tirNota}»)`);
      if (!/\{regla\.capa\.tirNota && <span className="doc-regla-caja-n" data-regla="tir-nota">\{regla\.capa\.tirNota\}<\/span>\}/.test(codigo("src/components/analysis/portada/PortadaInforme.tsx"))) F("20 · la portada no dibuja «si sube lo esperable»");
      const fila = P({ nivel: "No conviene", nivelSinMargen: "No conviene", gEmpate: 4 }).filas[0].texto;
      if (fila !== "Si sube lo esperable, el depto gana al año (sin crédito)") F(`20 · la fila de la portada es «${fila}» (va sin los dos puntos)`);
    }
    // (c) a qué precio cerrar
    {
      const casos: Array<[string, Partial<RI>, string, string[]]> = [
        ["Comprar", {}, "Conviene al precio publicado", ["Conviene a UF 4.000, el precio publicado: deja ganancia aunque el depto suba solo 1 % al año.", "No necesita rebaja para convenir."]],
        ["Ajustar", { nivel: "Ajustar", nivelSinMargen: "Ajustar", rebajaPct: 10, rebajaSobre15: false, objetivoUF: 3600, tirObjetivo: 5.4 }, "Conviene desde UF 3.600", ["Conviene desde UF 3.600, 10 % menos que el precio publicado (UF 4.000).", "A ese precio, si sube lo esperable en Ñuñoa (1 % al año), el depto gana 5,4 % al año sin crédito."]],
        ["por poco", { nivel: "Ajustar", nivelSinMargen: "Comprar", rebajaPct: 3, rebajaSobre15: false, objetivoUF: 3880 }, "Conviene desde UF 3.880", ["Al precio publicado (UF 4.000) conviene por poco: si el arriendo sale algo más bajo, deja de convenir.", "Con holgura, conviene desde UF 3.880, 3 % menos."]],
        ["sobre 15 %", { nivel: "Ajustar", nivelSinMargen: "Ajustar", rebajaSobre15: true, objetivoUF: null, gEmpate: 2.4 }, "Sin precio objetivo", ["Ni con 15 % menos llega a convenir: no hay un precio objetivo.", "Para convenir tendría que subir 2,4 % al año; lo esperable en Ñuñoa es 1 %."]],
        ["No conviene", { nivel: "No conviene", nivelSinMargen: "No conviene", gEmpate: 4 }, "Sin precio objetivo", ["No hay un precio objetivo: para convenir tendría que subir 4 % al año, y lo esperable en Ñuñoa es 1 %."]],
        ["No conviene sin empate", { nivel: "No conviene", nivelSinMargen: "No conviene", gEmpate: null }, "Sin precio objetivo", ["No hay un precio objetivo: ni subiendo mucho de valor llega a convenir."]],
      ];
      for (const [n, r, valor, texto] of casos) {
        const p = P(r).interior.precio;
        if (p.valor !== valor || p.texto.join(" ¦ ") !== texto.join(" ¦ ")) F(`20 · «A qué precio cerrar» con ${n}: «${p.valor}» / «${p.texto.join(" ¦ ")}»`);
      }
      // Lo que dice el capítulo III y la plusvalía (la tabla sí nombra el pie del informe, en su nota): ni el «pie 25 %» del motor, ni su
      // «✓ Comprar», ni «Hasta dónde», ni lo «pedido».
      for (const n of casos.map((c) => { const it = P(c[1]).interior; return JSON.stringify([it.precio, it.plusvalia, it.escenario, it.zona]); })) if (/pie \d|✓|Hasta dónde|\bpid(e|es|o)\b|pedido|Comprar/.test(n)) F(`20 · el interior con la regla nombra el pie, el «✓ Comprar» del motor, «Hasta dónde» o lo «pedido»: ${n.slice(0, 160)}`);
      const cap = codigo("src/components/analysis/CapitulosInversion.tsx");
      const iii = cap.slice(cap.indexOf("const filaIII: FilaHallazgo = {"), cap.indexOf("const filaIII: FilaHallazgo = {") + 900);
      if (!/valor: regla\.precio\.valor,/.test(iii) || !/<div data-regla="precio-cerrar">\s*\{regla\.precio\.texto\.map\(\(t\) => <VProsa key=\{t\}>\{conPctPegado\(t\)\}<\/VProsa>\)\}/.test(iii)) F("20 · «A qué precio cerrar» con la regla no dibuja el precio de la regla (o el «%» se separa de su número)");
      if (!/const pp = !regla && dist && /.test(cap) || !/\{sens && arriendo > 0 && !regla && \(/.test(cap)) F("20 · el capítulo I con la regla dice el veredicto del motor («el caso ya es COMPRAR» o «cambie el veredicto»)");
    }
    // (d) plusvalía, el escenario a 10 años, la planilla y la zona
    {
      const it = P({}).interior;
      if (it.plusvalia.entra !== "Para decidir si conviene, Franco usa lo esperable en Ñuñoa: 1 % al año. El 3 % es solo el escenario de «Tu resultado a 10 años»: proyecta sobre lo que vale el depto en el mercado, no sobre lo que pagaste." || it.plusvalia.valor !== "1 % al año" || it.plusvalia.apellido !== "Lo esperable") F(`20 · la plusvalía no dice lo que hace la regla («${it.plusvalia.entra}»)`);
      if (/para todas/.test(JSON.stringify(it))) F("20 · el interior con la regla dice «3 % para todas las comunas»");
      if (it.escenario !== "si sube 3 % al año" || it.escenarioValor !== "Si sube 3 % al año" || it.zona !== "el escenario a 10 años usa 3 %") F(`20 · el escenario no va rotulado («${it.escenario}» / «${it.escenarioValor}» / «${it.zona}»)`);
      const cap = codigo("src/components/analysis/CapitulosInversion.tsx");
      if (!/<b>Lo que entra al informe\.<\/b> \{regla \? conPctPegado\(regla\.plusvalia\.entra\) : /.test(cap) || !/<span data-regla="plusvalia-significa">\{conPctPegado\(INTERIOR_REGLA_COPY\.plusvalia\.significa\(/.test(cap) || !/valorRojo: !regla && plus\.direccion === "adverso"/.test(cap)) F("20 · el capítulo de plusvalía con la regla dice el 3 % para todas (o la pinta en rojo)");
      if (!/valor: conApellido\(regla \? regla\.escenarioValor : "Resultado", compact\(patrimonio\)\)/.test(cap) || !/tir != null && !regla \? `TIR \$\{pct1\(tir\)\}%` : ""/.test(cap) || !/\{tir != null && !regla && <> · TIR/.test(cap)) F("20 · «Tu resultado a 10 años» con la regla no va rotulado como escenario (o dice la TIR del motor)");
      const mc = codigo("src/components/analysis/ModalCalculo.tsx");
      if (!/\{!sinTir && <Indicador/.test(mc) || !/escenario=\{escenario\} \/>/.test(mc)) F("20 · la planilla del cálculo con la regla muestra la TIR del motor (o no rotula el escenario)");
      if (!/\{escenario \? ` Escenario: \$\{escenario\}\.` : " Es la cifra que usa la TIR\."\}/.test(codigo("src/components/analysis/shared/PlanillaCalculo.tsx"))) F("20 · con la regla, la planilla dice «Es la cifra que usa la TIR»");
      if (!/const usa = escenario \?\? `tu proyección usa \$\{PROY_PCT\}`;/.test(codigo("src/components/analysis/zona/ZonaLtr.tsx"))) F("20 · la zona con la regla dice «tu proyección usa 3%»");
      { const z = codigo("src/components/analysis/zona/ZonaLtr.tsx"); if ((z.match(/<ZonaCeldasLtrR2 zona=\{(zonaR2|zona)\} currency=\{currency\} valorUF=\{valorUF\} escenario=\{escenario\} \/>/g) ?? []).length !== 2 || !/comuna=\{comuna\}\s*escenario=\{escenario\}\s*\/>/.test(z)) F("20 · la ventana «Ver los comparables» con la regla dice «tu proyección usa 3%»"); }
      const g = codigo("src/components/analysis/SubjectCardGrid.tsx");
      if ((g.match(/regla=\{portadaRegla\?\.interior \?\? null\}/g) ?? []).length !== 2 || !/sinTir=\{!!portadaRegla\?\.interior\.tabla\}/.test(g) || !/escenario=\{portadaRegla\?\.interior\.tabla \? portadaRegla\.interior\.escenario : null\}/.test(g) || !/escenario=\{portadaRegla\?\.interior\.zona \?\? null\}/.test(g)) F("20 · el informe no le pasa el interior de la regla a las cifras, los capítulos, la planilla o la zona");
    }
    // (e) alrededor del informe: el panel, las tarjetas, la imagen y la vista previa
    {
      const H = await import("../../../src/app/dashboard/dashboard-helpers");
      if (H.veredictoDisplay({ veredicto: "AJUSTA SUPUESTOS", veredicto_norm: "AJUSTA SUPUESTOS", regla_nivel: "No conviene" }) !== "BUSCAR OTRA" || H.veredictoDisplay({ veredicto: "AJUSTA SUPUESTOS", veredicto_norm: "AJUSTA SUPUESTOS" }) !== "AJUSTA SUPUESTOS") F("20 · el panel pinta el veredicto del motor en un informe con la regla (o cambió los de antes)");
      const PS = await import("../../../src/lib/regla-comprar/panel-servidor");
      const fila = { id: "x" } as { id: string; regla_nivel?: string };
      if (PS.conNivel([fila], { x: "Ajustar" })[0].regla_nivel !== "Ajustar" || "regla_nivel" in PS.conNivel([fila], {})[0]) F("20 · el panel no le pone su nivel a la fila (o se lo pone a una sin regla)");
      const consultas: string[] = [];
      const adminFalso = { from: () => { const q = { select: (c: string) => { consultas.push(c); return q; }, eq: () => q, in: () => Promise.resolve({ data: [{ id: "a", regla: { ...base, nivel: "Ajustar", rebajaSobre15: true, objetivoUF: null } }, { id: "b", regla: null }], error: null }) }; return q; } } as unknown as SupabaseClient;
      const nv = await PS.nivelesDeRegla(adminFalso, "u", ["a", "b"]);
      if (nv.a !== "No conviene" || "b" in nv || consultas[0] !== "id, regla:results->regla") F(`20 · los niveles del panel no son el nivel visible de results.regla (${JSON.stringify(nv)})`);
      const pg = codigo("src/app/dashboard/page.tsx");
      if (!/const nivelesRegla = regla && \(todasMotor \|\| planoMotor\) \? await nivelesDeRegla\(admin, user\.id, /.test(pg) || !/const todas = todasMotor \? conNivel\(todasMotor, nivelesRegla\) : null;/.test(pg) || !/rows: conNivel\(planoMotor\.rows, nivelesRegla\)/.test(pg) || !/conRegla=\{regla\}/.test(pg)) F("20 · el panel no lee el nivel con la regla encendida para la persona");
      const ar = codigo("src/app/dashboard/archive.tsx");
      if (!/\{row\.regla_nivel \? \(\s*<span[^>]*data-panel="sin-puntaje">—<\/span>/.test(ar) || (ar.match(/<ChipVeredicto v=\{veredictoDisplay\(row\)\} etiqueta=\{row\.regla_nivel \?\? null\} \/>/g) ?? []).length !== 2 || !/\{conRegla \? NIVEL_DE_VEREDICTO_FILTRO\[v\] : etiquetaVeredicto\(v\)\}/.test(ar)) F("20 · el panel muestra el puntaje o el nombre del motor en un informe con la regla");
      const IP = await import("../../../src/lib/informe-propio");
      const rs = { veredicto: "BUSCAR OTRA", score: null, fecha: "2026-12-15T15:00:00Z", nivel: "No conviene" as const };
      if (IP.chipInforme(rs) !== "✕ No conviene · en tu cuenta desde el 15-dic" || IP.lineaNoche(rs, { veredicto: "AJUSTA SUPUESTOS", score: 61 }) !== null) F(`20 · la línea «tu informe» con la regla dice «${IP.chipInforme(rs)}» o compara con la noche del motor`);
      if (IP.chipInforme({ veredicto: "COMPRAR", score: 79, fecha: "2026-12-15T15:00:00Z" }) !== "✓ Comprar · 79 · en tu cuenta desde el 15-dic") F("20 · sin la regla, la línea «tu informe» cambió");
      if (!/<ChipVeredicto v=\{v\} puntaje=\{resumen\.nivel \? null : resumen\.score\} etiqueta=\{resumen\.nivel \?\? null\} \/>/.test(codigo("src/components/guia/ChipInformePropio.tsx"))) F("20 · el chip «tu informe» con la regla lleva puntaje");
      const ips = codigo("src/lib/informe-propio-servidor.ts");
      if (!/const regla = conRegla \? reglaDeResults\(f\.results\) : null;/.test(ips) || !/\? \{ veredicto: veredictoDeRegla\(regla\), score: null, fecha: f\.created_at, nivel: nivelVisible\(regla\) \}/.test(ips) || !/await reglaEncendida\(admin, userId\)/.test(ips)) F("20 · el resumen del informe propio no lee la regla (con la regla encendida para la persona)");
      // la imagen: con la regla, el nivel y el titular; nunca «Franco Score» ni el puntaje
      const OG = await import("../../../src/lib/og/imagen-informe");
      const datos = { creador: null, nombre: "Depto", comuna: "Ñuñoa", score: 57, verdict: "AJUSTA SUPUESTOS", verdictColor: "#C8323C", flujo: -168000, rent: 4.5 };
      const conR = JSON.stringify(OG.elementoImagenInforme({ ...datos, regla: { ...base, nivel: "No conviene", nivelSinMargen: "No conviene", gEmpate: 4 } as unknown as RI }));
      const sinR = JSON.stringify(OG.elementoImagenInforme({ ...datos, regla: null }));
      if (/Franco Score|"57"|:57[,}]/.test(conR) || !/NO CONVIENE/.test(conR) || !/El veredicto de Franco/.test(conR) || !/#C8323C/.test(conR)) F("20 · la imagen para compartir con la regla muestra el puntaje (o no dice el nivel en su color)");
      if (!/Franco Score/.test(sinR)) F("20 · sin la regla, la imagen para compartir cambió");
      if (/#C8323C/.test(JSON.stringify(OG.elementoImagenInforme({ ...datos, regla: { ...base } as unknown as RI })))) F("20 · la imagen pinta de rojo un Comprar (el rojo es solo para No conviene)");
      const ogr = codigo("src/app/api/og/route.tsx");
      if (!/const regla = await reglaVisibleDeFila\(supabase, /.test(ogr) || !/return imagenInforme\(\{[^}]*regla \}\);/.test(ogr)) F("20 · /api/og no lee la regla de la fila");
      const meta = codigo("src/app/analisis/[id]/page.tsx");
      if (!/const description = regla\s*\? COMPARTIR_REGLA\.descripcion\(creatorText, regla, data\.comuna\)/.test(meta)) F("20 · la vista previa del enlace con la regla dice el Franco Score");
      if (/Franco Score|\d+\/100/.test(I.COMPARTIR_REGLA.descripcion("", { ...base, nivel: "No conviene", gEmpate: 4 } as unknown as RI, "Ñuñoa"))) F("20 · la descripción con la regla lleva puntaje");
      const cs = codigo("src/lib/regla-comprar/compartir-servidor.ts");
      if (!/return \(await reglaEncendida\(admin, fila\.user_id\)\.catch\(\(\) => false\)\) \? r : null;/.test(cs)) F("20 · lo que se comparte lee la regla aunque esté apagada para el dueño");
      const mig = codigo("supabase/migrations/20261216_panel_nivel_regla.sql");
      if (!/WHEN a\.tipo_analisis IS DISTINCT FROM 'short-term'::text AND jsonb_typeof\(a\.results -> 'regla'::text\) = 'object'::text THEN/.test(mig) || !/OR \(\(a\.results -> 'regla'::text\) ->> 'rebajaSobre15'::text\) = 'true'::text THEN 'BUSCAR OTRA'::text/.test(mig)) F("20 · la vista del panel no cuenta con el nivel de la regla");
    }
  }

  // 21 · TANDA 8: PUBLICADORES Y BAJAS (16-dic-2026, decisión de Fabrizio). «Los que convienen» del relleno y del recuento de publicadores
  // son los Comprar de la regla solo con la regla encendida para todos (`reglaEnLosMensajes`, como los correos); apagada o en prueba,
  // la llamada es EXACTAMENTE la de antes (sin `p_regla`). La tabla de inscripciones de /admin/invierte, encendida, dice el nivel de hoy
  // sin puntaje; apagada, «Comprar · 84» como siempre. Al encender no se recalcula en el acto: lo hace la corrida siguiente (no hay otro
  // llamador). El cierre de bajas (lugar 21) ya copia el nivel desde la tanda 0, sin parámetro: no cambia.
  // Se prueba con las funciones de verdad sobre una base falsa que anota cada `rpc` (nombre y argumentos tal cual).
  {
    type Llamada = { fn: string; args: unknown; n: number };
    const baseQueAnota = () => {
      const llamadas: Llamada[] = [];
      const cadena: Record<string, unknown> = {};
      for (const m of ["select", "order", "range", "eq", "in", "gt", "maybeSingle"]) cadena[m] = () => cadena;
      (cadena as { then: unknown }).then = (ok: (x: unknown) => unknown) => ok({ data: [], error: null });
      const sb = { rpc: (...a: unknown[]) => { llamadas.push({ fn: String(a[0]), args: a[1], n: a.length }); return Promise.resolve({ data: [], error: null }); }, from: () => cadena } as unknown as SupabaseClient;
      return { sb, llamadas };
    };
    const PS = await import("../../../src/lib/publicadores/publicadores-servidor");
    const RS = await import("../../../src/lib/publicadores/relleno-servidor");
    for (const regla of [false, true]) {
      const a = baseQueAnota();
      await PS.recontarPublicadores(a.sb, regla);
      const r = a.llamadas.find((l) => l.fn === "recontar_publicadores");
      if (!r) F(`21 · el recuento no llama recontar_publicadores (regla ${regla})`);
      else if (!regla && (r.n !== 1 || r.args !== undefined)) F(`21 · apagada, el recuento no es la llamada de antes: ${JSON.stringify(r)}`);
      else if (regla && JSON.stringify(r.args) !== JSON.stringify({ p_regla: true })) F(`21 · encendida, el recuento no pasa p_regla: ${JSON.stringify(r.args)}`);
      const b = baseQueAnota();
      await RS.depsRelleno(b.sb, regla).candidatos(7);
      const c = b.llamadas.find((l) => l.fn === "relleno_publicadores_candidatos");
      const debe = regla ? { p_limite: 7, p_regla: true } : { p_limite: 7 };
      if (!c || JSON.stringify(c.args) !== JSON.stringify(debe)) F(`21 · el relleno (regla ${regla}) pide ${JSON.stringify(c?.args)}, no ${JSON.stringify(debe)}`);
    }
    // Sin argumento, apagada (los llamadores que no saben de la regla siguen como hoy).
    { const a = baseQueAnota(); await PS.recontarPublicadores(a.sb); if (a.llamadas[0]?.n !== 1) F("21 · el recuento sin argumento no es el de antes"); }
    // La ruta: un solo estado por corrida, de reglaEnLosMensajes, a las tres llamadas; ningún otro llamador.
    const ruta = codigo("src/app/api/cron/relleno-publicadores/route.ts");
    const iR = ruta.indexOf("const regla = await reglaEnLosMensajes();");
    if (iR < 0 || iR > ruta.indexOf("if (!proxyRelleno())")) F("21 · la ruta del relleno no decide la regla con reglaEnLosMensajes antes de leer");
    if ((ruta.match(/recontarPublicadores\(admin, regla\)/g) ?? []).length !== 2 || (ruta.match(/recontarPublicadores\(/g) ?? []).length !== 2) F("21 · el recuento de la ruta no recibe la regla en sus dos llamadas");
    if (!/correrRelleno\(depsRelleno\(admin, regla\)\)/.test(ruta)) F("21 · el relleno de la ruta no recibe la regla");
    for (const f of ["src/app/admin/invierte/page.tsx", "src/lib/regla-comprar/interruptor.ts", "src/lib/regla-comprar/nivel-servidor.ts"]) {
      if (/recontarPublicadores\(|depsRelleno\(/.test(codigo(f))) F(`21 · ${f} recalcula los publicadores en el acto (espera la corrida siguiente)`);
    }
    // «En prueba», nada: la regla de los mensajes es solo «encendida» con el candado abierto.
    const { reglaEnLosMensajesDe } = await import("../../../src/lib/regla-comprar/correos");
    if (reglaEnLosMensajesDe("prueba", true) || reglaEnLosMensajesDe("apagada", true) || reglaEnLosMensajesDe("encendida", false) || !reglaEnLosMensajesDe("encendida", true)) F("21 · la regla de los mensajes no es «encendida para todos»");
    // La tabla de inscripciones.
    const { celdaVeredictoInscripcion: celda } = await import("../../../src/lib/regla-comprar/admin-invierte");
    const { etiquetaVeredicto } = await import("../../../src/lib/veredicto-etiqueta");
    const ins = { veredicto: "COMPRAR", score: 84 };
    if (celda(ins, false) !== `${etiquetaVeredicto("COMPRAR", "frase")} · 84` || celda({ veredicto: null, score: null }, false) !== "—") F(`21 · apagada, la columna cambió: «${celda(ins, false)}»`);
    if (celda(ins, false, { nivel: "No conviene", rebajaPct: null }) !== celda(ins, false)) F("21 · apagada, la columna lee el nivel de hoy");
    const casos21: Array<[{ nivel: "Comprar" | "Ajustar" | "No conviene"; rebajaPct: number | null } | undefined, string]> = [
      [{ nivel: "Comprar", rebajaPct: null }, "Comprar"], [{ nivel: "Ajustar", rebajaPct: 8 }, "Ajustar"], [{ nivel: "Ajustar", rebajaPct: 20 }, "No conviene"],
      [{ nivel: "Ajustar", rebajaPct: null }, "No conviene"], [{ nivel: "No conviene", rebajaPct: null }, "No conviene"], [undefined, "Comprar"],
    ];
    for (const [n, debe] of casos21) { const t = celda(ins, true, n); if (t !== debe) F(`21 · encendida, la columna con ${JSON.stringify(n)} dice «${t}», no «${debe}» (sin puntaje)`); }
    const pag = codigo("src/app/admin/invierte/page.tsx");
    if (!/const regla = await reglaEnLosMensajes\(\);\s*const niveles = regla \? await nivelesPorId\(sb, filas\.map\(\(f\) => f\.avisoId\)\) : null;/.test(pag)) F("21 · /admin/invierte no lee el nivel solo con la regla encendida para todos");
    if (!/data-admin="invierte-veredicto">\{celdaVeredictoInscripcion\(f, regla, niveles\?\.get\(f\.avisoId\)\)\}<\/td>/.test(pag) || /f\.score/.test(pag)) F("21 · la columna de /admin/invierte no pasa por celdaVeredictoInscripcion (o dibuja el puntaje por su cuenta)");
  }

  // ── §22 · LA TASA DEL MAPA (tanda 9, 16-dic-2026; docs/motor/regla-comprar-tanda-9.md) ─────────────────────────────────────────────
  // Decisiones de Fabrizio: (1) Franco en el mapa —la tabla y sus 3— toma la tasa elegida en el mapa: la misma cifra que la tarjeta; la
  // tasa viaja con cada evento y no se guarda; (2) Guardados NO la toma y su línea dice «la tasa de hoy»; (3) la tarjeta y los grises al
  // plazo del perfil, con tasa elegida, usan esa combinación (la sonda del motor); (4) con la regla, lo calculado no busca el precio de los
  // Ajustar. Y el cuidado: CON LA TASA POR DEFECTO, CADA LECTOR HACE LA LLAMADA EXACTA DE HOY (una prueba por lector).
  {
    const T = await import("../../../src/lib/regla-comprar/tasa");
    const TS = await import("../../../src/lib/regla-comprar/tasa-servidor");
    const ids = ["a1111111-1111-4111-8111-111111111111", "b2222222-2222-4222-8222-222222222222"];
    // Lector 1 · el cuerpo de la tarjeta: sin tasa, `{ ids }` byte a byte.
    if (JSON.stringify(T.cuerpoFlujoPlazo(ids, null)) !== JSON.stringify({ ids })) F("22 · sin tasa, el cuerpo de la tarjeta al plazo del perfil cambió");
    if (JSON.stringify(T.cuerpoFlujoPlazo(ids, 4.5)) !== JSON.stringify({ ids, tasa: 4.5 })) F("22 · con tasa, la tarjeta no la manda");
    const tj22 = codigo("src/app/explorar/tarjeta-pin.tsx");
    if (!/body: JSON\.stringify\(cuerpoFlujoPlazo\(ids, tasa\)\)/.test(tj22) || !/const flujos = useFlujoPlazo\(pines\.map\(\(p\) => p\.avisoId\), plazo, tasa\);/.test(tj22)) F("22 · la tarjeta no pide el flujo al plazo del perfil con la tasa (o con otro cuerpo)");
    // Lo recibido se guarda por plazo y tasa: al cambiar de tasa no queda a la vista la cifra de la otra.
    if (!/const combo = `\$\{plazo\}\|\$\{tasa \?\? ""\}`;/.test(tj22) || !/return porCombo\[combo\] \?\? SIN_FLUJOS;/.test(tj22)) F("22 · la tarjeta puede mostrar la cifra de otra tasa mientras llega la nueva");
    const cli22 = codigo("src/app/explorar/explorar-cliente.tsx");
    if (!/const tasaPerfil = filtros\.modalidad !== "str" \? filtros\.tasa \?\? null : null;/.test(cli22) || !/tasa=\{tasaPerfil\}/.test(cli22) || !/useFlujoPlazo\(verComparar \? marcados : \[\], plazoCmpPerfil, tasaPerfil\)/.test(cli22)) F("22 · el mapa no le pasa la tasa elegida a la tarjeta y a la comparación");
    // Lector 2 · la ruta: sin tasa, LA MISMA llamada (flujosAPlazo con admin, ids y plazo); con tasa, la sonda con pie 20.
    {
      const llam: string[] = [];
      const adm = {} as SupabaseClient;
      const deps = { aPlazo: async (a: SupabaseClient, i: string[], p: number) => { llam.push(`aPlazo:${a === adm}:${i.join(",")}:${p}`); return {}; },
        conTasa: async (a: SupabaseClient, i: string[], c: { pie: number; plazo: number; tasa: number }) => { llam.push(`conTasa:${a === adm}:${i.join(",")}:${JSON.stringify(c)}`); return {}; } };
      await TS.flujosDelPedido(adm, ids, 20, null, deps as never);
      await TS.flujosDelPedido(adm, ids, 20, 4.5, deps as never);
      if (llam[0] !== `aPlazo:true:${ids.join(",")}:20` || llam.length !== 2 || llam[1] !== `conTasa:true:${ids.join(",")}:${JSON.stringify({ pie: 20, plazo: 20, tasa: 4.5 })}`) F(`22 · la ruta de la tarjeta no hace la llamada exacta: ${JSON.stringify(llam)}`);
      const ruta = codigo("src/app/api/explorar/flujo-plazo/route.ts");
      if (!/flujos: await flujosDelPedido\(admin, ids, plazo, tasa\)/.test(ruta) || !/if \(b\.tasa != null && tasa == null\) return NextResponse\.json\(\{ error: "tasa" \}, \{ status: 400 \}\);/.test(ruta)) F("22 · la ruta de la tarjeta no pasa por flujosDelPedido (o acepta una tasa fuera de la lista)");
    }
    // Lector 3 · los grises: sin tasa, los de hoy (la lista de la noche o el pin); con tasa al plazo del perfil, la lista de esa tasa.
    if (T.fuenteGris({ conPlazoPerfil: true, tasa: null, hayGrisesPlazo: true }) !== "plazo" || T.fuenteGris({ conPlazoPerfil: false, tasa: null, hayGrisesPlazo: true }) !== "pin"
      || T.fuenteGris({ conPlazoPerfil: true, tasa: null, hayGrisesPlazo: false }) !== "pin" || T.fuenteGris({ conPlazoPerfil: false, tasa: 4.5, hayGrisesPlazo: true }) !== "pin"
      || T.fuenteGris({ conPlazoPerfil: true, tasa: 4.5, hayGrisesPlazo: true }) !== "tasa") F("22 · de dónde sale el gris no es: tasa al plazo del perfil, la noche al plazo del perfil, si no el pin");
    if (!/const fuente = fuenteGris\(\{ conPlazoPerfil, tasa: tasaPerfil, hayGrisesPlazo: !!grisesPlazoSet \}\);/.test(cli22) || !/if \(fuente === "tasa"\) return grisesTasa\?\.tasa === tasaPerfil && grisesTasa\.ids\.has\(p\.avisoId\);/.test(cli22)) F("22 · el gris del mapa no sigue a fuenteGris (o con tasa muestra la lista de otra tasa)");
    if (!/const pideGrisesTasa = !!reglaMapa && reglaMapa\.aporte != null && !sinCuenta && conPlazoPerfil && tasaPerfil != null;/.test(cli22)) F("22 · el mapa pide los grises con tasa también sin tasa elegida o sin el plazo del perfil");
    if (TS.grisesConFlujos(["x", "y", "z"], new Map([["x", -150_000], ["y", -50_000], ["z", null]]), 100_000).join() !== "x") F("22 · los grises con tasa no son los Comprar que piden más que el aporte");
    const rutaG = codigo("src/app/api/explorar/grises-tasa/route.ts");
    if (!/if \(tasa == null\) return NextResponse\.json\(\{ error: "tasa" \}, \{ status: 400 \}\);/.test(rutaG) || !/if \(!regla\) return sinGrises;/.test(rutaG) || !/if \(plazo == null \|\| plazo >= 30 \|\| aporte == null\) return sinGrises;/.test(rutaG)) F("22 · la ruta de los grises con tasa responde sin tasa, sin la regla o sin el plazo del perfil");
    // La sonda con tasa: la del motor, con pie, plazo y tasa del pedido; un aviso sin fila queda sin cifra; no escribe nada.
    {
      const vistos: string[] = [];
      const adm = { from: () => { throw new Error("escribe o lee de más"); }, rpc: () => { throw new Error("escribe o lee de más"); } } as unknown as SupabaseClient;
      const r = await TS.flujosConTasa(adm, ["A", "B"], { pie: 20, plazo: 20, tasa: 4.5 }, {
        filas: async () => new Map([["A", { id: "A" } as never]]), cfg: async () => ({ uf: 39_600, tasa: 4.14 }),
        sonda: ((_c: unknown, combo: unknown, cfg: unknown) => { vistos.push(JSON.stringify({ combo, cfg })); return { veredicto: "COMPRAR", score: 80, flujo: -91_234, cuota: 1 }; }) as never,
      });
      if (r.A !== -91_234 || r.B !== null || vistos.length !== 1 || vistos[0] !== JSON.stringify({ combo: { piePct: 20, plazoAnios: 20, tasa: 4.5 }, cfg: { uf: 39_600, tasa: 4.14 } })) F(`22 · la sonda con tasa no es la del motor con el pedido: ${JSON.stringify({ r, vistos })}`);
    }
    // El universo con tasa: una vez por tasa, plazo y pie, con un turno del sitio que se suelta; sin turno, espera (503 en la ruta).
    {
      TS.olvidarUniversosTasa();
      let pedidos = 0, soltados = 0, sondas = 0;
      const turnos = { pedir: async () => { pedidos++; return { clave: "t", valor: "v" }; }, soltar: async () => { soltados++; }, notar: () => {} };
      const deps = { turnos: turnos as never, filas: async (i: string[]) => new Map(i.map((x) => [x, { id: x } as never])), cfg: async () => ({ uf: 1, tasa: 4.14 }), sonda: (() => { sondas++; return { veredicto: "COMPRAR", score: 1, flujo: -1, cuota: 1 }; }) as never };
      const adm = {} as SupabaseClient;
      await TS.flujosDelUniverso(adm, true, ["A", "B"], { pie: 20, plazo: 20, tasa: 4.5 }, deps);
      await TS.flujosDelUniverso(adm, true, ["A", "B"], { pie: 20, plazo: 20, tasa: 4.5 }, deps);
      if (pedidos !== 1 || soltados !== 1 || sondas !== 2) F(`22 · el universo con tasa no se calcula una vez con un turno que se suelta: ${pedidos}/${soltados}/${sondas}`);
      let espera = false;
      try { await TS.flujosDelUniverso(adm, true, ["A"], { pie: 20, plazo: 25, tasa: 4.5 }, { ...deps, turnos: { ...turnos, pedir: async () => "ocupado" } as never }); } catch (e) { espera = (e as { name?: string }).name === "RecalculoEnEspera"; }
      if (!espera) F("22 · sin turno del sitio, el universo con tasa se calcula igual (el fusible no lo ve)");
      TS.olvidarUniversosTasa();
    }
    // Lector 4 · Franco: sin tasa, EL MISMO contexto, sin calcular; con tasa, sus 3 dicen la cifra de la tarjeta.
    {
      const c0 = ctxBanco();
      let calculo = 0;
      const mismo = await T.ctxConTasa(c0, null, async (x) => { calculo++; return x; });
      if (mismo !== c0 || calculo !== 0) F("22 · sin tasa, el contexto de Franco no es el mismo (o se calcula algo)");
      if (JSON.stringify(T.mapaDelChat(null)) !== "{}" || JSON.stringify(T.mapaDelChat(undefined)) !== "{}" || JSON.stringify(T.mapaDelChat(4.5)) !== JSON.stringify({ mapa: { tasa: 4.5 } })) F("22 · el cuerpo del chat sin tasa no es el de antes (o con tasa no la manda)");
      const cv = codigo("src/app/explorar/asesoria/conversacion.tsx");
      if (!/\.\.\.\(!depto \? mapaDelChat\(cbRef\.current\.tasaMapa\) : \{\}\) \}\);/.test(cv) || !/tasaMapa: p\.tasaMapa \?\? null,/.test(codigo("src/app/explorar/asesoria/asesoria.tsx")) || !/tasaMapa=\{tasaPerfil\}/.test(cli22)) F("22 · la tasa del mapa no viaja con cada evento de la conversación del mapa");
      // La cifra: con la tasa, «pones $X al mes» de sus 3 es la que calculó la sonda al plazo de la persona.
      const cs = c0.universo.filter((x) => (x.flujo[20] ?? 0) < 0).slice(0, 3);
      const con = TS.universoConFlujos(c0.universo, 20, new Map(cs.map((x, i) => [x.id, -123_400 - i])));
      const cs2 = cs.map((x) => con.find((y) => y.id === x.id)!);
      const e = estadoInicial({ cuenta: true });
      e.tope = { tipo: "estimado", uf: 5000, limita: "pie", plazo: 20, supuestos: [] };
      e.mirando = { ...e.mirando, tres: cs2.map((x) => x.id), porQue: { [cs2[0].id]: "pide_menos" } };
      const t = razonTres(e, { ...c0, universo: con }, cs2, cs2[0]) ?? "";
      if (!/\$123\.400 al mes/.test(t)) F(`22 · sus 3 con tasa no dicen la cifra calculada con ella: «${t}»`);
      if (cs.length && con.find((y) => y.id === cs[0].id)!.flujo[30] !== cs[0].flujo[30]) F("22 · el universo con tasa cambia otros plazos que el de la persona");
      const rc = codigo("src/app/api/asesoria/conversar/route.ts");
      if (!/const tasaMapa = tasaElegidaDe\(\(b\.mapa as \{ tasa\?: unknown \} \| null \| undefined\)\?\.tasa\);/.test(rc) || !/ctxConTasa\(c, tasaMapa, async/.test(rc)
        || !/r = await decidirConTasa\(estado, ev, ctx\);/.test(rc) || !/const r2 = await decidirConTasa\(estado, \{ tipo: "dice", texto: frase \}/.test(rc) || /= decidir\(estado, ev, ctx\)/.test(rc)) F("22 · la conversación no decide con el universo calculado con la tasa del mapa");
      if (!/if \(tasaMapa == null \|\| plazoDe\(r\.estado\) === plazoTasa\) return r;/.test(rc)) F("22 · si el turno cambia el plazo, Franco no recalcula a ese plazo con la tasa");
    }
    // Lector 5 · la comparación de Franco: sin tasa, las condiciones y la columna de la noche de hoy; con tasa al plazo del perfil, la sonda.
    {
      const fin = { piePct: 20, plazo: 20 };
      if (T.finConTasa(fin, null) !== fin || "tasa" in T.finConTasa(fin, undefined) || JSON.stringify(T.finConTasa(fin, 4.5)) !== JSON.stringify({ piePct: 20, plazo: 20, tasa: 4.5 })) F("22 · sin tasa, las condiciones de «De tu plata» no son las de antes");
      const x = { cfg: { uf: 39_600, tasa: 4.14 }, otro: 1 };
      const xT = T.insumosConTasa(x, 4.5);
      if (T.insumosConTasa(x, null) !== x || xT.cfg.tasa !== 4.5 || xT.cfg.uf !== 39_600 || x.cfg.tasa !== 4.14) F("22 · sin tasa, «De tu plata» no corre con los mismos insumos (o con tasa los cambia de más)");
      const srv22 = codigo("src/lib/franco-conversa/comparar-mapa-servidor.ts");
      if (!/const tasaPerfil = plazoPerfil != null && p\.tasa != null \? p\.tasa : null;/.test(srv22) || !/const flujosTasa = tasaPerfil != null && plazoPerfil != null \? await flujosConTasa\(admin, p\.ids, \{ pie: PIE_PLAZO_PERFIL, plazo: plazoPerfil, tasa: tasaPerfil \}\) : null;/.test(srv22)
        || !/if \(plazoPerfil != null\) flujo = flujosTasa \? flujosTasa\[id\] \?\? null : num\(e\[COLUMNA_FLUJO_PLAZO\[plazoPerfil\]\]\);/.test(srv22)) F("22 · la comparación de Franco al plazo del perfil no usa la tasa del mapa (o sin ella no lee la columna de la noche)");
      if (!/const fin = finConTasa\(\{ piePct: condVista\.pie, plazo: condVista\.plazo \}, p\.tasa\);/.test(srv22)) F("22 · la tabla «Si el depto sube de valor» no corre con la tasa del mapa");
      const viv = codigo("src/lib/activo/vivo-servidor.ts");
      if (!/const \{ tir, flujo \} = plataYFlujo\(insumosConTasa\(a\.x, fin\.tasa\), a\.baseUF, fin\.piePct, fin\.plazo\);/.test(viv) || !/const col = conTasa \? null : columnaFlujo\(fin\.piePct, fin\.plazo\);/.test(viv)) F("22 · con tasa, «De tu plata» dice el «Pones al mes» de la noche (otra tasa)");
    }
    // Guardados (decisión 2): la tasa de hoy, dicha.
    if (GUARDADOS_COPY.subConPlazo(20) !== "Con pie 20 %, 20 años y la tasa de hoy, arriendo tradicional" || GUARDADOS_COPY.sub !== "Con pie 20 % y 30 años, arriendo tradicional") F(`22 · la línea de Guardados con la regla no dice «la tasa de hoy» (o la de sin regla cambió): «${GUARDADOS_COPY.subConPlazo(20)}»`);
    if (/tasa|filtros/.test(codigo("src/lib/explorar/guardados-servidor.ts").replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, ""))) F("22 · Guardados lee una tasa (la del mapa no se guarda en la cuenta)");
    // (4) Con la regla, lo calculado no busca el precio de los Ajustar que la regla clasifica; los demás, como siempre.
    {
      const srv = await import("../../../src/lib/explorar/portal-servidor");
      const ahora = new Date("2026-12-16T15:00:00Z");
      const at = "2026-12-16T12:00:00Z";
      const fila = (id: string, combo: unknown) => ({ id, comuna: "Providencia", lat: -33.43, lng: -70.61, superficie_m2: 60, dormitorios: 2, banos: 2, precio_uf: 3100, arriendo_monto: 650000, evaluado_at: "2026-12-16T03:00:00Z", combo, pub_estado: null, pub_at: null, condicion: "usado", alta: null });
      const correr = async (clases: Map<string, never> | null) => {
        const llam: string[] = [], calc: string[] = [];
        const rpc = (n: string, p: Record<string, unknown>) => Promise.resolve(
          n === "explorar_universo_liviano" ? { data: [fila("B", null), fila("C", null), fila("E", { v: "AJUSTA SUPUESTOS", s: 65, f: -2, at })], error: null }
          : n === "explorar_filas_para_sonda" ? { data: (p.ids as string[]).map((id) => { calc.push(id); return { id, comuna: "Providencia", lat: -33.43, lng: -70.61, superficie_m2: 60, dormitorios: 2, banos: 2, condicion: "usado", precio_uf: 3100 }; }), error: null }
          : { data: 1, error: null });
        await srv.universoYCapaCalculados({ rpc, from: () => ({}) } as never, { comunas: ["Providencia"], modalidad: "ltr", pie: 20, plazo: 30, tasa: 5 }, ahora, undefined, {
          cfg: { uf: 39600, tasa: 4.1 }, conCapa: true, clasesRegla: clases,
          sondaLtr: () => ({ veredicto: "AJUSTA SUPUESTOS", score: 66, flujo: -3, cuota: 1 }),
          negociarLtr: (c) => { llam.push(String((c as { avisoId?: string; id?: string }).avisoId ?? (c as { id?: string }).id)); return { d: 4, p: 2970, s: 71, f: -5 }; } });
        return { neg: llam.sort().join(), calc: calc.sort().join() };
      };
      const sin = await correr(null);
      if (sin.neg !== "B,C,E" || sin.calc !== "B,C,E") F(`22 · sin la regla, lo calculado no busca el precio de cada Ajustar como hoy: ${JSON.stringify(sin)}`);
      const con = await correr(new Map([["B", { clase: "ajustar", d: 5, p: 2950 } as never], ["E", { clase: "ajustar", d: 3, p: 3000 } as never]]));
      if (con.neg !== "C" || con.calc !== "B,C") F(`22 · con la regla, lo calculado busca el precio de un Ajustar que viene de la regla (o recalcula uno guardado sin él): ${JSON.stringify(con)}`);
    }
    // La diferencia de la tasa de la noche (~4,10 %) contra la del activo (4,14 %) queda anotada como pendiente (decisión 5): no se toca.
    if (!/## Pendiente: la tasa de la noche y la del activo/.test(readFileSync(join(RAIZ, "docs/motor/regla-comprar-tanda-9.md"), "utf8"))) F("22 · el acta de la tanda 9 no anota la diferencia de tasas como pendiente");
  }

  // ── §23 · LA VALORIZACIÓN HISTÓRICA CON LA REGLA (16-dic-2026, decisión de Fabrizio; docs/motor/regla-comprar-valorizacion.md) ────────
  // Con la regla encendida, dentro del informe: (1) la línea de la zona sin «la comuna se valorizó X %»; (2) sin la tarjeta «Valorización» ni
  // su pie, y las dos que quedan en dos columnas; (3) Franco en el depto sin «en la comuna, X % al año, sobre o bajo el 3 %»: si le preguntan,
  // lo esperable y que es una estimación conservadora (banco RD-07); (4) el gráfico se queda, rotulado «Precios publicados de deptos nuevos,
  // A a B», sin titular ni cifra de cuánto se valorizó; (5) «Qué significa», la idea sin la cifra histórica. Sin la regla, todo igual. Nada
  // nombra de dónde sale lo esperable.
  {
    const { createElement } = await import("react");
    const Z = await import("../../../src/components/analysis/zona/ZonaLtr");
    const I = await import("../../../src/lib/regla-comprar/informe");
    const zona = {
      arriendoTuyo: 520000, arriendo: { mediana: 500000, n: 14, radioMetros: 800, brechaPct: 4, estado: "ok", esRadio: true },
      m2: { tuya: 92, mediana: 90, desviacionPct: 2.2, n: 300, fecha: "2026-12" },
      valorizacion: { valor10: 49, anualizada: 4.1, fuente: "GfK", rango: "2015-2025", propia: true, referencia10: 35, rangoReferencia: "2015-2025" },
    } as never;
    const SIN_HIST = [/valoriz/i, /4,1\s?%/, /49\s?%/, /subió/i, /ventas reales/i, /\bSII\b/];
    // (1)
    const linea = Z.sintesisZonaLtrR2(zona, true), lineaHoy = Z.sintesisZonaLtrR2(zona);
    if (SIN_HIST.some((re) => re.test(linea)) || linea !== "Tu arriendo está 4% sobre la mediana de 14 arriendos publicados a menos de 800 m · tu precio por m² está 2,2% sobre la mediana de la comuna.") F(`23 · (1) con la regla, la línea de la zona: «${linea}»`);
    if (lineaHoy !== "Tu arriendo está 4% sobre la mediana de 14 arriendos publicados a menos de 800 m · tu precio por m² está 2,2% sobre la mediana de la comuna · la comuna se valorizó 4,1% real al año.") F(`23 · (1) sin la regla, la línea de la zona cambió: «${lineaHoy}»`);
    // La sección le pasa `escenario != null` (solo llega con la regla).
    if (!/const sintesis = sintesisZonaLtrR2\(zonaR2, escenario != null\);/.test(codigo("src/components/analysis/zona/ZonaLtr.tsx"))) F("23 · (1) la sección no le dice a la línea que va con la regla");
    // (2) las celdas dibujadas de verdad
    const celdas = (escenario: string | null) => renderToStaticMarkup(createElement(Z.ZonaCeldasLtrR2, { zona, currency: "CLP", valorUF: 40000, escenario }));
    const con = celdas("el escenario a 10 años usa 3 %"), hoy = celdas(null);
    if (/Valorización/.test(con) || /zona-caveat/.test(con) || /49%/.test(con) || (con.match(/class="zc"/g) ?? []).length !== 2 || !/class="zona-cards zona-cards-2"/.test(con)) F("23 · (2) con la regla, la tarjeta «Valorización» (o su pie) sigue, o las dos que quedan no van a dos columnas");
    if (!/Valorización en 10 años/.test(hoy) || !/class="zona-caveat"/.test(hoy) || (hoy.match(/class="zc"/g) ?? []).length !== 3 || !/class="zona-cards"/.test(hoy)) F("23 · (2) sin la regla, la zona cambió");
    {
      const por = codigo("src/components/analysis/portada/PortadaInforme.tsx");
      if (!/\.doc-dictamen \.zona-cards\.zona-cards-2\{grid-template-columns:repeat\(2,1fr\)\}/.test(por) || !/\.doc-dictamen \.zona-cards,\.doc-dictamen \.zona-cards\.zona-cards-2\{grid-template-columns:1fr\}/.test(por)) F("23 · (2) las dos tarjetas no van a dos columnas (o en el teléfono no se apilan)");
      // el modal de los comparables no nombra la fuente de una tarjeta que no está
      if (!/escenario != null \? null : `valorización: /.test(codigo("src/components/analysis/zona/ZonaLtr.tsx"))) F("23 · (2) con la regla, la fuente del modal sigue nombrando la valorización");
    }
    // (4) y (5) el capítulo
    const P = I.INTERIOR_REGLA_COPY.plusvalia;
    if (P.tituloSerie("2015", "2025") !== "Precios publicados de deptos nuevos, 2015 a 2025") F(`23 · (4) el título del gráfico: «${P.tituloSerie("2015", "2025")}»`);
    const sig = P.significa("Santiago", "2015", "2025", "Santiago", "0,4 %", true), sigNo = P.significa("El Bosque", "2014", "2024", "El Bosque", "1 %", false);
    if (sig !== "El gráfico es historia: los precios publicados de deptos nuevos en Santiago entre 2015 y 2025, no lo que va a pasar. Para decidir si conviene, Franco usa lo esperable en Santiago, 0,4 % al año, que es más conservador.") F(`23 · (5) «Qué significa»: «${sig}»`);
    if (/conservador/.test(sigNo) || SIN_HIST.some((re) => re.test(sig))) F("23 · (5) «más conservador» donde lo esperable no queda bajo la historia (o la frase dice cuánto se valorizó)");
    {
      const cap = codigo("src/components/analysis/CapitulosInversion.tsx");
      if (!/<VViz t=\{regla \? INTERIOR_REGLA_COPY\.plusvalia\.tituloSerie\(a0, a1\) : `Cuánto subió \$\{nombreSerie\}, contra el \$\{proyPctNum\}% del informe`\}>/.test(cap)) F("23 · (4) con la regla, el gráfico no lleva su rótulo (o sin ella cambió)");
      // el «+50 %» al final de la línea dice cuánto se valorizó la comuna: con la regla no se dibuja (la serie y sus valores en UF, sí)
      if (!/fmtValor=\{fmtUF\}\s*sinAcumulado=\{!!regla\}/.test(cap)) F("23 · (4) con la regla, el gráfico sigue diciendo cuánto se valorizó al final de la línea");
      {
        const { SeriePlusvalia } = await import("../../../src/components/analysis/shared/SeriePlusvalia");
        const pts = [{ anio: 2015, valor: 52.8 }, { anio: 2020, valor: 66 }, { anio: 2025, valor: 79.1 }];
        const svg = (sin: boolean) => renderToStaticMarkup(createElement(SeriePlusvalia, { puntos: pts, refPct: 3, rotuloSerie: "Santiago", rotuloRef: "3%", fmtValor: (n: number) => `UF ${n}`, sinAcumulado: sin }));
        if (/\+50%/.test(svg(true)) || /sp-acum/.test(svg(true)) || !/\+50%/.test(svg(false))) F("23 · (4) la serie no deja de decir el acumulado con la regla (o sin ella lo perdió)");
      }
      if (!/o sea ya descontada la inflación\{regla \? "\." : <>: <b>\{pct1\(anual\)\}% al año<\/b>\.<\/>\}/.test(cap)) F("23 · (4) con la regla, el pie del gráfico sigue diciendo cuánto subió al año");
      if (!/INTERIOR_REGLA_COPY\.plusvalia\.significa\(nombreSerie, a0, a1, comuna, regla\.plusvalia\.g, regla\.plusvalia\.gNum != null && regla\.plusvalia\.gNum < anual\)/.test(cap)) F("23 · (5) «Qué significa» no dice «más conservador» solo cuando lo esperable queda bajo la historia");
    }
    // (3) Franco en el depto
    const D = await import("../../../src/lib/franco-conversa/depto/depto-abierto");
    const X = await import("../../../src/lib/franco-conversa/depto/explicar");
    const m = { hallazgoPlusvalia: { direccion: "adverso", decisividad: 0.9, valor: { anualizadaPct: 2.1, refPct: 3 } }, hallazgoFlujoMensual: { direccion: "adverso", decisividad: 0.5, valor: { flujoNetoMensualCLP: -80000 } } } as never;
    const fmt = (n: number) => `${String(n).replace(".", ",")} %`;
    const conR = D.frasesDeHallazgos(m, fmt, true), sinR = D.frasesDeHallazgos(m, fmt);
    if (/sube de valor|en la comuna|que el informe supone/.test(conR.enContra ?? "") || !/lo que pones al mes/.test(conR.enContra ?? "")) F(`23 · (3) con la regla, lo que pesa en contra: «${conR.enContra}»`);
    if (sinR.enContra !== "cuánto sube de valor: en la comuna, 2,1 % al año, bajo el 3 % que el informe supone para los próximos años") F(`23 · (3) sin la regla, lo que pesa cambió: «${sinR.enContra}»`);
    const res = { metrics: m, exitScenario: null } as never, inp = { comuna: "Santiago", piePct: 20, plazoCredito: 30, tasaInteres: 4.1, precio: 3000 } as never;
    const exC = D.explDelMotor(res, inp, true), exS = D.explDelMotor(res, inp);
    if (exC.plusvalia !== null || exC.adverso === "plusvalia" || !exS.plusvalia || exS.adverso !== "plusvalia") F("23 · (3) con la regla, lo que explica las cifras sigue con la plusvalía de la comuna (o sin la regla la perdió)");
    const { CASOS_DEPTO_REGLA } = await import("../banco/situaciones/regla-comprar");
    const pl = CASOS_DEPTO_REGLA.filter((k) => k.pregunta === "plusvalia");
    if (!pl.length) F("23 · (3) el banco no tiene el caso de la plusvalía en el depto");
    for (const k of pl) {
      const t = X.frSupuesto({ supuestos: null, expl: { ...exS, comuna: "Santiago" }, regla: k.regla }, "plusvalia") ?? "";
      if (!k.si.every((re) => re.test(t)) || k.no.some((re) => re.test(t))) F(`23 · (3) banco ${k.id} (${k.nota}): «${t}»`);
    }
    const tHoy = X.frSupuesto({ supuestos: null, expl: { ...exS, comuna: "Santiago" } }, "plusvalia");
    if (tHoy !== "Para los próximos años el informe supone que sube 3 % al año, igual para todas las comunas; en Santiago viene subiendo 2,1 % al año.") F(`23 · (3) sin la regla, Franco cambió lo que dice de la plusvalía: «${tHoy}»`);
    const ds = codigo("src/lib/franco-conversa/depto/datos-servidor.ts");
    if (!/esperable: pctG\(r\.gEsperable\)/.test(ds) || !/deptoDelInforme\(\{ \.\.\.args, results, input, conRegla: !!reglaF \}\)/.test(ds) || !/publicadoUF: cifrasPagina\.publicadoUF, conRegla: !!reglaI \}/.test(ds)) F("23 · (3) Franco en el depto no recibe la regla para callar la historia de la comuna (o lo esperable)");
    if (!/!!x\.conRegla\)/.test(codigo("src/lib/franco-conversa/depto/depto-abierto.ts")) || (codigo("src/lib/franco-conversa/depto/depto-abierto.ts").match(/!!x\.conRegla/g) ?? []).length !== 2) F("23 · (3) deptoDelInforme no pasa la regla a lo que pesa y a lo que explica");
  }

  if (fallas.length) { console.log(`  ✗ REGLA-COMPRAR · ${fallas.length} falla(s):`); for (const f of fallas) console.log(`     · ${f}`); }
  else console.log("  ✓ VERDE — apagada sin fila o con error, «prueba» solo para cuentas de prueba, la landing lee el número de la regla solo encendida para todos, apagado cada caché y cada pedido son los de antes, y con la regla: sin puntaje, el gris por aporte, «Pones al mes» sin signo, el precio objetivo hasta 15 % y sin «pide»");
  return { hard: fallas.length };
}

if (process.argv[1]?.replace(/\\/g, "/").endsWith("regla-comprar-catch-test.ts")) void runReglaComprarTier().then((r) => { process.exitCode = r.hard ? 1 : 0; });
