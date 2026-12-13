// ─────────────────────────────────────────────────────────────────────────────
// TIER LECTOR-ABIERTO (13-dic-2026, FASE 0; 0 tokens, sin red ni base). Lo que el lector por páginas abiertas escribiría, con
// fixtures sobre las funciones puras de `src/lib/avisos/lector-abierto/`. Fija las reglas de escritura de Fabrizio (13-dic-2026):
//   §1 identidad por número: el número 0 no se escribe, la cola del source_id manda, un repetido escribe en las activas;
//   §2 venta conocida: fecha y precio en pesos (y nada si el precio es raro); arriendo conocido: solo fecha, nunca precio;
//   §3 nuevo: solo con número y superficie; el de arriendo no entra; obra nueva tampoco; su source_id termina en el número;
//   §4 bajas: ruta entera, sin número 0 y dos pasadas seguidas sin aparecer; freno del 3 %; la primera pasada no da bajas;
//   §5 la página: el control (403, 429, captcha) corta; robots se respeta; el lector no usa proxy ni gw-lista-seo.
//
// Mutaciones verificadas en rojo (13-dic-2026, cada una revertida): L-a número 0 escrito · L-b precio de arriendo escrito ·
// L-c nuevo sin superficie · L-d baja con una sola falta · L-e baja con ruta cortada en 260 · L-f freno al 30 % · L-g la primera
// pasada da bajas · L-h un 429 no corta · L-i precio raro escrito · L-j el lector por el proxy.
//
// Solo:  node --env-file=.env.local --import tsx scripts/eval/golden/lector-abierto-catch-test.ts
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as P from "../../../src/lib/avisos/lector-abierto/plan";
import * as G from "../../../src/lib/avisos/lector-abierto/pagina";

const RAIZ = join(__dirname, "..", "..", "..");
const leer = (p: string) => readFileSync(join(RAIZ, p), "utf8").replace(/\r\n/g, "\n");
const sinComentarios = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const item = (o: Partial<G.ItemListado> = {}): G.ItemListado => ({
  id: 100, op: "venta", comuna: "Ñuñoa",
  precios: [{ order: 1, prefix: "UF", value: "5.000" }, { order: 2, prefix: "$", value: "197.500.000" }],
  sup: ["70"], dorm: ["2"], banos: ["2"], lat: -33.45, lng: -70.6, titulo: "Depto", url: "/venta/departamento/metropolitana/nunoa/b_abc123",
  ...o,
});
const pagina = (ruta: string, items: G.ItemListado[], total = items.length): G.PaginaListado => ({ ruta, status: 200, total, items, bytesRed: 0, bytes: 0, ms: 0 });
const fila = (o: Partial<P.FilaBase> = {}): P.FilaBase => ({
  id: "f1", source_id: "toctoc-venta-100", type: "venta", condicion: "usado", precio: 190_000_000, moneda: "CLP",
  superficie_m2: 70, dormitorios: 2, banos: 2, lat: -33.45, lng: -70.6, is_active: true, ...o,
});
const base = (...fs: P.FilaBase[]) => {
  const m = new Map<string, P.FilaBase[]>();
  for (const f of fs) { const k = `${f.type}:${P.numeroDe(f.source_id)}`; m.set(k, [...(m.get(k) ?? []), f]); }
  return m;
};
const AHORA = new Date("2026-12-14T02:00:00Z");
const RV = "/venta/departamento/metropolitana/nunoa/2-dormitorios";
const RA = "/arriendo/departamento/metropolitana/nunoa/2-dormitorios";

export async function runLectorAbiertoTier(): Promise<{ hard: number }> {
  console.log("\n─── TIER LECTOR-ABIERTO (lo que el lector por páginas abiertas escribiría · 0 tokens) ───");
  const fallas: string[] = [];
  const F = (m: string) => fallas.push(m);

  // §1 identidad por número
  {
    if (P.numeroDe("toctoc-venta-1955521") !== 1955521 || P.numeroDe("toctoc:42") !== 42 || P.numeroDe("abc") !== null) F("§1 numeroDe no lee la cola del source_id");
    const e = P.planDeLaNoche([pagina(RV, [item({ id: 0 }), item({ id: 0, url: "/x/b_ff" })])], base(fila()), AHORA);
    if (e.fecha.length || e.precio.length || e.nuevos.length) F("§1 un aviso con número 0 se escribe");
    if (e.fuera.sinNumero !== 2) F(`§1 los avisos sin número no se cuentan (${e.fuera.sinNumero})`);
    const rep = P.planDeLaNoche([pagina(RV, [item()])], base(fila({ id: "a" }), fila({ id: "b", is_active: false })), AHORA);
    if (rep.fecha.map((f) => f.id).join() !== "a") F(`§1 con dos filas del mismo número no escribe solo en la activa: ${rep.fecha.map((f) => f.id).join()}`);
    const inact = P.planDeLaNoche([pagina(RV, [item()])], base(fila({ is_active: false })), AHORA);
    if (inact.fecha.length || inact.precio.length || inact.nuevos.length || inact.inactivosVistos !== 1) F("§1 una fila inactiva que se vuelve a ver recibe algo o entra como nueva");
    if (P.sourceIdNuevo(77) !== "toctoc:77" || P.numeroDe(P.sourceIdNuevo(77)) !== 77) F("§1 el source_id de un nuevo no termina en su número");
  }
  // §2 conocidos
  {
    const e = P.planDeLaNoche([pagina(RV, [item()])], base(fila()), AHORA);
    if (e.fecha.length !== 1) F("§2 una venta conocida no recibe la fecha");
    if (e.precio.length !== 1 || e.precio[0].despues !== 197_500_000) F(`§2 una venta conocida no recibe el precio en pesos del listado (${e.precio[0]?.despues})`);
    const igual = P.planDeLaNoche([pagina(RV, [item()])], base(fila({ precio: 197_500_000 })), AHORA);
    if (igual.precio.length) F("§2 con el mismo precio igual lo escribe");
    const usd = P.planDeLaNoche([pagina(RV, [item()])], base(fila({ precio: 197_500 })), AHORA);
    if (!usd.precio[0]?.dolares) F("§2 un precio guardado de $197.500 no se marca como dólares guardados como pesos");
    const raro = P.planDeLaNoche([pagina(RV, [item({ precios: [{ order: 1, prefix: "UF", value: "5.000" }, { order: 2, prefix: "$", value: "2.500" }] })])], base(fila()), AHORA);
    if (raro.precio.length || raro.precioRaro !== 1) F("§2 un precio raro del listado ($ y UF que no calzan) se escribe");
    const sinPlausible = P.planDeLaNoche([pagina(RV, [item({ sup: ["10"] })])], base(fila({ superficie_m2: 10 })), AHORA);
    if (sinPlausible.precio.length) F("§2 un precio que da más de UF 300 por m² se escribe");
    const a = P.planDeLaNoche([pagina(RA, [item({ op: "arriendo", precios: [{ order: 1, prefix: "UF", value: "18" }, { order: 2, prefix: "$", value: "711.000" }] })])], base(fila({ type: "arriendo", source_id: "toctoc-arriendo-100", precio: 650_000 })), AHORA);
    if (a.fecha.length !== 1) F("§2 un arriendo conocido no recibe la fecha");
    if (a.precio.length || a.precioRaro) F("§2 un arriendo conocido pasa por el precio: el de arriendo nunca se escribe ni se evalúa");
    const otros = P.planDeLaNoche([pagina(RV, [item({ sup: ["95"], dorm: ["3"] })])], base(fila()), AHORA);
    if (otros.difieren.superficie !== 1 || otros.difieren.dormitorios !== 1) F("§2 la superficie o los dormitorios que difieren no se cuentan");
    if (JSON.stringify(otros.precio[0] ?? {}).includes("superficie")) F("§2 escribe la superficie de un conocido");
  }
  // §3 nuevos
  {
    const ok = P.planDeLaNoche([pagina(RV, [item({ id: 555 })])], base(fila()), AHORA);
    if (ok.nuevos.length !== 1) F("§3 un nuevo con número y superficie no entra");
    const n = ok.nuevos[0] ?? {};
    if (n.source_id !== "toctoc:555" || n.type !== "venta" || n.condicion !== "usado" || n.moneda !== "CLP" || n.precio !== 197_500_000 || n.publicador_tipo !== "corredor") F(`§3 el nuevo no sale como venta usada en pesos con su número: ${JSON.stringify(n)}`);
    if (/"(telefono|email|correo|nombre)"/.test(JSON.stringify(n))) F("§3 el nuevo lleva datos de personas");
    const sinSup = P.planDeLaNoche([pagina(RV, [item({ id: 556, sup: ["0"] })])], base(), AHORA);
    if (sinSup.nuevos.length || sinSup.fuera.nuevoSinSuperficie !== 1) F("§3 un nuevo sin superficie entra");
    const arr = P.planDeLaNoche([pagina(RA, [item({ id: 557, op: "arriendo" })])], base(), AHORA);
    if (arr.nuevos.length || arr.fuera.nuevoArriendo !== 1) F("§3 un nuevo de arriendo entra (no hay precio que escribir)");
    const obra = P.planDeLaNoche([pagina(RV, [item({ id: 558, url: "/venta/departamento/metropolitana/nunoa/r_abc" })])], base(), AHORA);
    if (obra.nuevos.length || obra.fuera.nuevoObraNueva !== 1) F("§3 un nuevo de obra nueva entra por el lector de usados");
  }
  // §4 bajas
  {
    const antes = new Map<string, P.EstadoAviso>([["venta:1", { ruta: RV, faltas: 0 }], ["venta:2", { ruta: RV, faltas: 1 }]]);
    const entera = P.rutasDe([pagina(RV, [item({ id: 3 })])]);
    const r1 = P.bajasDeLaPasada(antes, entera, { primeraPasada: false, activos: 1000 });
    if (r1.bajas.join() !== "venta:2") F(`§4 las bajas no son las de dos pasadas seguidas sin aparecer: ${r1.bajas.join()}`);
    if (r1.estado.get("venta:1")?.faltas !== 1) F("§4 la primera falta no queda anotada");
    // Una ruta que trae justo 260 (el tope de la página) puede tener más detrás: aunque trajo todos los que dice, no está entera.
    const cortada = P.rutasDe([pagina(RV, Array.from({ length: 260 }, (_, i) => item({ id: 5000 + i })), 260)]);
    if (P.bajasDeLaPasada(antes, cortada, { primeraPasada: false, activos: 1000 }).bajas.length) F("§4 una ruta cortada en 260 da bajas");
    const conCero = P.rutasDe([pagina(RV, [item({ id: 3 }), item({ id: 0 })])]);
    if (P.bajasDeLaPasada(antes, conCero, { primeraPasada: false, activos: 1000 }).bajas.length) F("§4 una ruta con avisos sin número da bajas");
    if (P.bajasDeLaPasada(antes, new Map(), { primeraPasada: false, activos: 1000 }).bajas.length) F("§4 una ruta no leída da bajas");
    if (P.bajasDeLaPasada(antes, entera, { primeraPasada: true, activos: 1000 }).bajas.length) F("§4 la primera pasada completa da bajas");
    if (P.FRENO_BAJAS !== 0.03) F(`§4 el freno cambió a ${P.FRENO_BAJAS} sin pasar por este tier`);
    const muchas = new Map<string, P.EstadoAviso>(Array.from({ length: 40 }, (_, i) => [`venta:${1000 + i}`, { ruta: RV, faltas: 1 }] as [string, P.EstadoAviso]));
    const fr = P.bajasDeLaPasada(muchas, entera, { primeraPasada: false, activos: 1000 });
    if (!fr.freno || fr.bajas.length) F("§4 con más del 3 % de los activos no salta el freno");
    const bajo = P.bajasDeLaPasada(new Map(Array.from(muchas).slice(0, 30)), entera, { primeraPasada: false, activos: 1000 });
    if (bajo.freno || bajo.bajas.length !== 30) F("§4 con el 3 % justo salta el freno");
    const visto = P.bajasDeLaPasada(new Map([["venta:3", { ruta: RV, faltas: 1 }]]), entera, { primeraPasada: false, activos: 1000 });
    if (visto.estado.get("venta:3")?.faltas !== 0 || visto.bajas.length) F("§4 un aviso que vuelve a aparecer no se limpia");
  }
  // §5 la página y el lector
  {
    if (!G.esControl(403, "") || !G.esControl(429, "")) F("§5 un 403 o un 429 no es control");
    if (!G.esControl(200, "<html>please complete the captcha</html>")) F("§5 un captcha no es control");
    if (G.esControl(200, '<script id="__NEXT_DATA__" type="application/json">{}</script> recaptcha')) F("§5 una página con datos y la palabra captcha corta");
    const pr = G.prohibidasDeRobots("User-agent: Googlebot\nDisallow: /todo\n\nUser-agent: *\nDisallow: /gw-lista-seo\nDisallow: /cuenta\n");
    if (pr.join() !== "/gw-lista-seo,/cuenta") F(`§5 robots no se lee para «*»: ${pr.join()}`);
    if (G.permitida("/gw-lista-seo/properties", pr) || !G.permitida(RV, pr)) F("§5 una ruta prohibida por robots se lee");
    const src = sinComentarios(leer("src/lib/avisos/lector-abierto/pagina.ts"));
    if (/PROXY_URL|DECODO|HttpsProxyAgent|proxy/i.test(src)) F("§5 el lector usa un proxy");
    if (/gw-lista-seo|\/properties/.test(src)) F("§5 el lector pide gw-lista-seo o properties");
    if (/cookie|authorization/i.test(src)) F("§5 el lector manda sesión o credenciales");
    if (!/throw new Control/.test(src)) F("§5 el lector no corta ante un control");
    const sim = sinComentarios(leer("scripts/lectura/simulacro-noche.ts"));
    if (/\.(insert|update|upsert|delete|rpc)\(/.test(sim)) F("§5 el simulacro escribe en la base");
  }

  if (fallas.length) {
    console.log(`  ✗ LECTOR-ABIERTO · ${fallas.length} falla(s):`);
    for (const f of fallas) console.log(`    · ${f}`);
  } else console.log("  ✓ LECTOR-ABIERTO · identidad por número, conocidos, nuevos, bajas con freno y el lector sin proxy ni control");
  return { hard: fallas.length };
}

if (process.argv[1] && /lector-abierto-catch-test/.test(process.argv[1])) {
  runLectorAbiertoTier().then((r) => process.exit(r.hard ? 1 : 0));
}
