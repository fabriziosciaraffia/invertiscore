// ─────────────────────────────────────────────────────────────────────────────
// TIER REGLA-COMPRAR (13-dic-2026, tanda 2 de la regla nueva de Comprar; docs/motor/regla-comprar-diseno.md §A y §G). 0 tokens, sin base.
// Esta tanda fija tres propiedades del diseño (las demás llegan con sus tandas):
//   1 · EL LECTOR. Sin fila, con JSON roto, con «Encendida», con un error de lectura o del estado: apagada. `true` solo con
//       `encendida`, o con `prueba` y una cuenta de test_accounts; `prueba` sin persona es apagada. Sin variable de entorno que lo fuerce,
//       y la fila se guarda 60 segundos.
//   10 · LA LANDING lee el número de «convienen» de la regla solo con el interruptor encendido para todos (lo pide sin persona); el número
//       de la regla se guarda cada mañana en su propia fila, desde activo-avisos con la cola en cero y nunca en dry.
//   11 · LAS CACHÉS suman `regla` a la clave solo si es true: apagado, la clave y el pedido son los de antes (noche de Explorar, sus No
//       conviene, universo de la asesoría, enlace compartido, portada de /deptos, conteos de Franco). Y las lecturas de la base del
//       mapa mandan el mismo pedido de antes con la regla apagada (la «foto» de lo que reciben las funciones, con un admin de mentira).
// Verificado en rojo con mutaciones (acta: docs/motor/regla-comprar-tanda-1-2.md).
// Solo:  node --import tsx scripts/eval/golden/regla-comprar-catch-test.ts
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import { argRegla, CLAVE_REGLA_COMPRAR, decidirRegla, estadoDeValor, leerEstadoRegla, reglaEncendida, VIDA_INTERRUPTOR_S, type EstadoRegla } from "../../../src/lib/regla-comprar/interruptor";
import { CLAVE_CONVIENEN_MAPA, CLAVE_CONVIENEN_MAPA_REGLA, claveConvienen } from "../../../src/lib/explorar/convienen-guardado";
import { conRegla, negociablesDeLaNoche, todosDeLaNoche, universoDeLaNoche } from "../../../src/lib/explorar/portal-servidor";
import { nocheExplorar } from "../../../src/lib/explorar/portal-cache";
import { sinComentarios } from "./lectura-paginada-catch-test";

const RAIZ = join(__dirname, "..", "..", "..");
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
    ["encendida", null, true], ["encendida", "persona", true], ["error", "qa", false], ["error", null, false],
  ];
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
    ["src/lib/explorar/compartir-servidor.ts", /\["explorar-compartido-v2"\]/, /esTopeNegociar\(tope\) \? Number\(tope\) : null, \.\.\.argRegla\(regla\)\)/],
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

  if (fallas.length) { console.log(`  ✗ REGLA-COMPRAR · ${fallas.length} falla(s):`); for (const f of fallas) console.log(`     · ${f}`); }
  else console.log("  ✓ VERDE — apagada sin fila o con error, «prueba» solo para cuentas de prueba, la landing lee el número de la regla solo encendida para todos, y apagado cada caché y cada pedido son los de antes");
  return { hard: fallas.length };
}

if (process.argv[1]?.replace(/\\/g, "/").endsWith("regla-comprar-catch-test.ts")) void runReglaComprarTier().then((r) => { process.exitCode = r.hard ? 1 : 0; });
