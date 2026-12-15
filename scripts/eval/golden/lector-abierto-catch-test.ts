// ─────────────────────────────────────────────────────────────────────────────
// TIER LECTOR-ABIERTO (13-dic-2026, FASE 0; 0 tokens, sin red ni base). Lo que el lector por páginas abiertas escribiría, con
// fixtures sobre las funciones puras de `src/lib/avisos/lector-abierto/`. Fija las reglas de escritura de Fabrizio (13-dic-2026):
//   §1 identidad por número: el número 0 no se escribe, la cola del source_id después de «/» o de «toctoc:» manda (nunca la de
//      una unidad «#…», un hash o más de 18 dígitos), un repetido escribe en las activas;
//   §2 venta conocida: fecha, y el precio en pesos solo si cambió EN UF (B); un cambio de más de 30 % va a revisar salvo que
//      corrija un precio mal guardado (C); nada si el precio es raro; arriendo conocido: solo fecha, nunca precio. Lo que no se
//      escribe no lo toma precioCambiado de la noche;
//   §3 nuevo: con número, superficie y coordenadas; el arriendo nuevo entra con el «$» del listado y `precio_aproximado`, y los
//      comparables lo toman; obra nueva no entra; su source_id termina en el número;
//   §4 bajas: ruta entera, sin número 0 y dos pasadas seguidas sin aparecer; freno del 3 %; la primera pasada no da bajas;
//   §5 la página: el control (403, 429, captcha) corta; robots se respeta; el lector no usa proxy ni gw-lista-seo;
//   §6 el historial (A): una fila por aviso con número visto, conocido o nuevo, venta o arriendo, con lo que trae el listado;
//   §7 la reactivación (D1): apagada; encendida, freno del 3 % al revés.
//
// Mutaciones verificadas en rojo (13-dic-2026, cada una revertida): L-a número 0 escrito · L-b precio de arriendo escrito ·
// L-c nuevo sin superficie · L-d baja con una sola falta · L-e baja con ruta cortada en 260 · L-f freno al 30 % · L-g la primera
// pasada da bajas · L-h un 429 no corta · L-i precio raro escrito · L-j el lector por el proxy.
// Y del encargo del 13-dic (segundo): L-k el patrón del número sin la barra (la unidad «#1203» y el hash con cola numérica pasan por números) · L-l escribe cuando solo se movió la UF · L-m tope del 30 %
// desactivado · L-n la corrección no pasa el tope · L-o el arriendo nuevo no entra · L-p el arriendo nuevo sin la marca de
// aproximado · L-q el arriendo nuevo con la UF cortada en vez del «$» · L-r el historial solo de los conocidos · L-s la
// reactivación encendida · L-t el freno de la reactivación apagado.
//
// Solo:  node --env-file=.env.local --import tsx scripts/eval/golden/lector-abierto-catch-test.ts
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as P from "../../../src/lib/avisos/lector-abierto/plan";
import * as G from "../../../src/lib/avisos/lector-abierto/pagina";
import { precioCambiado } from "../../../src/lib/avisos/depurar";
import { precioEnUfDelDia } from "../../../src/lib/avisos/uf-del-listado";
import { aPesos, filterBySurface, filterOutliers } from "../../../src/lib/services/comparables-radio";

const RAIZ = join(__dirname, "..", "..", "..");
const leer = (p: string) => readFileSync(join(RAIZ, p), "utf8").replace(/\r\n/g, "\n");
const sinComentarios = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const SID = (n: number, op = "compracorredorasr") => `https://www.toctoc.com/propiedades/${op}/departamento/nunoa/depto-en-nunoa/${n}`;
const item = (o: Partial<G.ItemListado> = {}): G.ItemListado => ({
  id: 100, op: "venta", comuna: "Ñuñoa",
  precios: [{ order: 1, prefix: "UF", value: "5.000" }, { order: 2, prefix: "$", value: "197.500.000" }],
  sup: ["70"], dorm: ["2"], banos: ["2"], lat: -33.45, lng: -70.6, titulo: "Depto", url: "/venta/departamento/metropolitana/nunoa/b_abc123",
  ...o,
});
const pagina = (ruta: string, items: G.ItemListado[], total = items.length): G.PaginaListado => ({ ruta, status: 200, total, items, bytesRed: 0, bytes: 0, ms: 0 });
const fila = (o: Partial<P.FilaBase> = {}): P.FilaBase => ({
  id: "f1", source_id: SID(100), type: "venta", condicion: "usado", precio: 190_000_000, moneda: "CLP",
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
    if (P.numeroDe(SID(1955521)) !== 1955521 || P.numeroDe("toctoc:42") !== 42 || P.numeroDe("abc") !== null) F("§1 numeroDe no lee la cola del source_id");
    // Lo que el índice deja fuera (13-dic): la unidad «#1203» no es el aviso 1203; un hash con cola numérica no es un número; 19 dígitos no caben en bigint.
    if (P.numeroDe("https://www.toctoc.com/propiedades/compranuevo/departamento/x/y/1431141#1203") !== null || P.numeroDe("…/1431141#AHP-1203") !== null) F("§1 una unidad de obra nueva («#1203») se toma por el aviso 1203");
    if (P.numeroDe(".../depto/d93ea4d7c1879b09582802545722565632971513") !== null || P.numeroDe(".../depto/1234567890123456789") !== null) F("§1 un hash o una cola de más de 18 dígitos se toma por número");
    if (P.numeroDe("https://www.toctoc.com/propiedades/compranuevo/departamento/x/y/1426385__max") !== null) F("§1 una fila-proyecto «__max» se toma por número");
    const e = P.planDeLaNoche([pagina(RV, [item({ id: 0 }), item({ id: 0, url: "/x/b_ff" })])], base(fila()), AHORA);
    if (e.fecha.length || e.precio.length || e.nuevos.length) F("§1 un aviso con número 0 se escribe");
    if (e.fuera.sinNumero !== 2) F(`§1 los avisos sin número no se cuentan (${e.fuera.sinNumero})`);
    const rep = P.planDeLaNoche([pagina(RV, [item()])], base(fila({ id: "a" }), fila({ id: "b", is_active: false, source_id: SID(100).replace("depto-en-nunoa", "otro-titulo") })), AHORA);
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
    if (!usd.precio[0]?.correccion) F("§2 un precio guardado de $197.500 no se marca como corrección (dólares guardados como pesos)");
    const raro = P.planDeLaNoche([pagina(RV, [item({ precios: [{ order: 1, prefix: "UF", value: "5.000" }, { order: 2, prefix: "$", value: "2.500" }] })])], base(fila()), AHORA);
    if (raro.precio.length || raro.precioRaro !== 1) F("§2 un precio raro del listado ($ y UF que no calzan) se escribe");
    const sinPlausible = P.planDeLaNoche([pagina(RV, [item({ sup: ["10"] })])], base(fila({ superficie_m2: 10 })), AHORA);
    if (sinPlausible.precio.length) F("§2 un precio que da más de UF 300 por m² se escribe");
    const a = P.planDeLaNoche([pagina(RA, [item({ op: "arriendo", precios: [{ order: 1, prefix: "UF", value: "18" }, { order: 2, prefix: "$", value: "711.000" }] })])], base(fila({ type: "arriendo", source_id: SID(100, "arriendocorredorasr"), precio: 650_000 })), AHORA);
    if (a.fecha.length !== 1) F("§2 un arriendo conocido no recibe la fecha");
    if (a.precio.length || a.precioRaro) F("§2 un arriendo conocido pasa por el precio: el de arriendo nunca se escribe ni se evalúa");
    const otros = P.planDeLaNoche([pagina(RV, [item({ sup: ["95"], dorm: ["3"] })])], base(fila()), AHORA);
    if (otros.difieren.superficie !== 1 || otros.difieren.dormitorios !== 1) F("§2 la superficie o los dormitorios que difieren no se cuentan");
    if (JSON.stringify(otros.precio[0] ?? {}).includes("superficie")) F("§2 escribe la superficie de un conocido");

    // B · el precio en UF manda. Guardado el 08-dic con la UF de ese día (UF 5.000 × 41.495,04); el listado de hoy trae UF 5.000
    // y otros pesos (la UF de hoy): no se escribe. Con UF 5.100, sí.
    const UFD: Record<string, number> = { "2026-12-08": 41495.04, "2026-12-13": 41522.6 };
    const ufDelDia = (d: string) => UFD[d] ?? null;
    const guardado = Math.round(5000 * 41495.04);
    const f08 = fila({ precio: guardado, scraped_at: "2026-12-08T03:03:00" });
    const hoyPesos = (uf: number) => [{ order: 1, prefix: "UF", value: uf.toLocaleString("es-CL") }, { order: 2, prefix: "$", value: Math.round(uf * 41522.6).toLocaleString("es-CL") }];
    const soloUf = P.planDeLaNoche([pagina(RV, [item({ precios: hoyPesos(5000) })])], base(f08), AHORA, { ufDelDia });
    if (soloUf.precio.length || soloUf.revisar.length || soloUf.soloUf !== 1 || soloUf.fecha.length !== 1) F(`§2 B · con el mismo precio en UF escribe el precio (o no la fecha): precio ${soloUf.precio.length}, soloUf ${soloUf.soloUf}`);
    const cambia = P.planDeLaNoche([pagina(RV, [item({ precios: hoyPesos(5100) })])], base(f08), AHORA, { ufDelDia });
    if (cambia.precio.length !== 1 || cambia.precio[0].cambioPct !== 2 || cambia.precio[0].ufAntes !== 5000) F(`§2 B · un cambio de UF 5.000 a 5.100 no se escribe como +2 %: ${JSON.stringify(cambia.precio[0] ?? null)}`);
    // Y la noche (precioCambiado, depurar.ts) no lo toma como cambio: la fila conserva sus pesos y su fecha nueva no los mueve.
    const guardada = { precio_publicado: guardado, moneda_publicada: "CLP", precio_publicado_uf: precioEnUfDelDia(guardado, "CLP", "2026-12-08T03:03:00", ufDelDia) };
    const nocheSinCambio = { precioPublicado: guardado, monedaPublicada: "CLP", precioPublicadoUF: precioEnUfDelDia(guardado, "CLP", AHORA.toISOString(), ufDelDia) };
    if (precioCambiado(nocheSinCambio, guardada)) F("§2 B · lo que el lector no escribió lo toma la noche como cambio de precio (se reevaluaría todo)");
    const pesosNuevos = cambia.precio[0]?.despues ?? 0;
    if (!precioCambiado({ precioPublicado: pesosNuevos, monedaPublicada: "CLP", precioPublicadoUF: precioEnUfDelDia(pesosNuevos, "CLP", AHORA.toISOString(), ufDelDia) }, guardada)) F("§2 B · un cambio real escrito no lo ve la noche");

    // C · el tope del 30 %: +40 % y −35 % van a revisar; una corrección (guardado bajo $5 millones) se escribe igual.
    const sube = P.planDeLaNoche([pagina(RV, [item({ precios: hoyPesos(7000) })])], base(f08), AHORA, { ufDelDia });
    if (sube.precio.length || sube.revisar.length !== 1 || sube.revisar[0].cambioPct !== 40) F(`§2 C · un cambio de +40 % se escribe o no va a revisar: ${JSON.stringify(sube.revisar[0] ?? sube.precio[0] ?? null)}`);
    const baja = P.planDeLaNoche([pagina(RV, [item({ precios: hoyPesos(3250) })])], base(f08), AHORA, { ufDelDia });
    if (baja.precio.length || baja.revisar.length !== 1) F("§2 C · un cambio de −35 % se escribe o no va a revisar");
    const en30 = P.planDeLaNoche([pagina(RV, [item({ precios: hoyPesos(6500) })])], base(f08), AHORA, { ufDelDia });
    if (en30.precio.length !== 1 || en30.revisar.length) F("§2 C · un cambio de 30 % justo no se escribe");
    if (usd.precio.length !== 1 || usd.revisar.length) F("§2 C · una corrección de un precio guardado en dólares (cambio enorme) no se escribe");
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
    if (n.precio_aproximado !== false) F("§3 un nuevo de venta queda marcado como aproximado");
    // El arriendo nuevo (13-dic): entra con el «$» del listado (la calibración: error mediano 0 % contra 2,8 % de la UF cortada),
    // en pesos y marcado aproximado. Sin «$», la UF × la UF del día; sin ninguno, fuera.
    const ufHoy = (d: string) => (d === "2026-12-13" ? 41522.6 : null);
    const pArr = [{ order: 0, prefix: "UF", value: "24" }, { order: 1, prefix: "$", value: "1.000.000" }];
    const arr = P.planDeLaNoche([pagina(RA, [item({ id: 557, op: "arriendo", precios: pArr })])], base(), AHORA, { ufDelDia: ufHoy });
    const na = arr.nuevos[0] ?? {};
    if (arr.nuevos.length !== 1 || na.type !== "arriendo" || na.precio !== 1_000_000 || na.moneda !== "CLP" || na.precio_aproximado !== true) F(`§3 el arriendo nuevo no entra con el «$» del listado, en pesos y aproximado: ${JSON.stringify(na)}`);
    const arrUf = P.planDeLaNoche([pagina(RA, [item({ id: 559, op: "arriendo", precios: [{ order: 0, prefix: "UF", value: "24" }] })])], base(), AHORA, { ufDelDia: ufHoy });
    if (arrUf.nuevos[0]?.precio !== Math.round(24 * 41522.6)) F(`§3 sin «$», el arriendo nuevo no toma la UF × la UF del día (${arrUf.nuevos[0]?.precio})`);
    const arrNada = P.planDeLaNoche([pagina(RA, [item({ id: 560, op: "arriendo", precios: [] })])], base(), AHORA, { ufDelDia: ufHoy });
    if (arrNada.nuevos.length || arrNada.fuera.nuevoArriendoSinPrecio !== 1) F("§3 un arriendo nuevo sin precio entra");
    // Los comparables de arriendo lo toman: properties_within_radius no filtra por la marca, y los filtros del radio (a pesos,
    // superficie, outliers) lo dejan pasar entre vecinos normales.
    const vecinos = [650_000, 700_000, 720_000, 680_000, 690_000].map((precio, i) => ({ precio, moneda: "CLP", superficie_m2: 68 + i }));
    const conNuevo = filterOutliers(filterBySurface(aPesos([...vecinos, { precio: Number(na.precio ?? 0) * 0.7, moneda: String(na.moneda), superficie_m2: Number(na.superficie_m2) }], 41522.6), 70));
    if (conNuevo.length !== 6) F(`§3 los comparables de arriendo no toman al arriendo nuevo (${conNuevo.length} de 6)`);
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
  // §6 el historial (A)
  {
    const pA = [{ order: 0, prefix: "UF", value: "18" }, { order: 1, prefix: "$", value: "747.000" }];
    const h = P.planDeLaNoche([
      pagina(RV, [item(), item({ id: 0 }), item({ id: 900 }), item({ id: 901 })]),
      pagina(RV + "/x", [item()]),
      pagina(RA, [item({ id: 100, op: "arriendo", precios: pA })]),
    ], base(fila(), fila({ id: "i", source_id: SID(901), is_active: false }), fila({ id: "ar", type: "arriendo", source_id: SID(100, "arriendocorredorasr") })), AHORA).historial;
    const claves = h.map((x) => `${x.op}:${x.numero}`).sort().join();
    if (claves !== "arriendo:100,venta:100,venta:900,venta:901") F(`§6 el historial no tiene una fila por aviso con número visto (conocido, nuevo, inactivo, arriendo): ${claves}`);
    const ha = h.find((x) => x.op === "arriendo");
    if (!ha || ha.precio_uf !== 18 || ha.precio_pesos !== 747_000 || ha.superficie_m2 !== 70 || ha.ruta !== RA || ha.visto_at !== AHORA.toISOString()) F(`§6 la fila del historial no trae lo del listado tal como viene: ${JSON.stringify(ha)}`);
  }
  // §7 la reactivación (D1)
  {
    const r = P.planDeLaNoche([pagina(RV, [item()])], base(fila({ is_active: false })), AHORA);
    if (r.reactivables.join() !== "f1") F("§7 la fila inactiva que sigue publicada no queda entre las reactivables");
    if (P.REACTIVAR_ENCENDIDO || P.reactivacionesDeLaNoche(["a", "b"], 1000).reactivar.length) F("§7 la reactivación está encendida (es de la segunda etapa)");
    const ids = (n: number) => Array.from({ length: n }, (_, i) => `x${i}`);
    if (P.reactivacionesDeLaNoche(ids(30), 1000, true).reactivar.length !== 30) F("§7 encendida, con el 3 % justo no reactiva");
    const fr = P.reactivacionesDeLaNoche(ids(31), 1000, true);
    if (!fr.freno || fr.reactivar.length) F("§7 encendida, con más del 3 % no salta el freno al revés");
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
