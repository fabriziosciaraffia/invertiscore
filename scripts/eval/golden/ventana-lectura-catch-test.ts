// ─────────────────────────────────────────────────────────────────────────────
// Tier VENTANA-LECTURA (12-dic-2026; regla nueva el 13-dic-2026, 0 tokens) — la ventana de los avisos: 21 días POR AVISO.
//
// Decisión de Fabrizio (13-dic-2026, reemplaza la ventana alargada del 12-dic): un aviso se muestra si su última lectura
// tiene 21 días o menos. Sin ancla en la última lectura global ni umbral de 48 horas: lo que no se vuelve a ver sale solo a
// los 21 días, aviso por aviso. La línea «Avisos actualizados al …» NO va a la vista del público: se ve solo en
// /admin/operacion, con la fecha de la última lectura (ventana-lectura.ts; en SQL, ventana_avisos_desde, migración
// 20261213_ventana_avisos_21_dias).
//
//   §1 la regla: desde = ahora − 21 días, venga o no la última lectura (con lectura de hace 1 hora, de hace 4 días, de hace
//      20 días o sin lectura); el desde de las consultas en UTC sin zona; VENTANA_AVISOS_DIAS = 21.
//   §2 por aviso: un aviso leído hace 21 días menos un minuto se muestra, uno de 21 días y un minuto no, aunque la lectura
//      de anoche haya escrito otros (la regla no mira la última lectura global).
//   §3 el servidor: desdeVigente no consulta la base (una base que revienta no la toca) y da ahora − 21 días; ventanaVigente
//      lee la última lectura solo para /admin y no la usa para el desde; la última lectura cuenta venta y arriendo usados.
//   §4 la salida de lo leído = la lectura + 21 días; los días sin leer, hacia abajo.
//   §5 el cableado: las seis lecturas (mapa, /deptos, asesoría, «casa», compartir y el perfil de Invierte) piden la ventana
//      vigente; ninguna calcula 7 días por su cuenta. La evaluación nocturna NO se toca (sigue con su ventana propia).
//   §6 la línea, solo por dentro: ninguna pantalla pública ni de usuario la arma ni la dibuja (ningún archivo de src/ fuera
//      de /admin nombra lineaDeLectura ni el texto); /admin/operacion la arma de la ventana vigente y la dibuja con la fecha,
//      los días sin leer y cuándo sale lo leído.
//
// ACTA DE MUTACIONES (13-dic-2026, rama claude/lectura-avisos), cada una dejó el tier en ROJO: (a) VENTANA_AVISOS_DIAS = 7;
// (b) el desde anclado en la última lectura; (c) desdeVigente vuelve a consultar la base (verde hasta que §3 miró el cuerpo:
// la consulta se traga su error); (d) la última lectura solo de venta; (e) sin el bloque de /admin; (f) el texto en el contador
// del mapa; (g) /deptos con 7 días propios; (h) la salida de lo leído a 14 días; (i) compartir con 7 días propios.
// Solo:  node --env-file=.env.local --import tsx scripts/eval/golden/ventana-lectura-catch-test.ts
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import * as V from "../../../src/lib/avisos/ventana-lectura";
import { desdeVigente, ventanaVigente } from "../../../src/lib/avisos/ventana-lectura-servidor";

const RAIZ = join(__dirname, "..", "..", "..");
const leer = (p: string) => readFileSync(join(RAIZ, p), "utf8").replace(/\r\n/g, "\n");
const sinComentarios = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "").replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
const H = 3600e3, D = 864e5;

/** Una base falsa que solo contesta la última lectura, y anota cuántas veces la consultaron. */
function baseCon(scrapedAt: () => string | null, cuenta: { n: number; tipos: unknown[] }) {
  const b: Record<string, unknown> = {};
  for (const m of ["select", "eq", "not", "order", "limit"]) b[m] = () => b;
  b.from = () => { cuenta.n++; return b; };
  b.in = (_c: string, v: unknown[]) => { cuenta.tipos = v; return b; };
  b.maybeSingle = async () => ({ data: scrapedAt() ? { scraped_at: scrapedAt() } : null, error: null });
  return b as never;
}

export async function runVentanaLecturaTier(): Promise<{ hard: number }> {
  console.log("\n─── TIER VENTANA-LECTURA (21 días por aviso, la línea solo en /admin · 0 tokens) ───");
  const fallas: string[] = [];
  const F = (m: string) => fallas.push(m);

  // La caída real: la última lectura buena fue el 08-dic-2026 a las 03:02 UTC (00:02 en Chile).
  const ultima = new Date("2026-12-08T03:02:55Z");

  // §1 la regla
  {
    if (V.VENTANA_AVISOS_DIAS !== 21) F(`§1 la ventana cambió a ${V.VENTANA_AVISOS_DIAS} días sin pasar por este tier`);
    const ahora = new Date("2026-12-12T20:00:00Z");
    for (const [nombre, u] of [["hace 1 hora", new Date(ahora.getTime() - H)], ["hace 4 días", ultima], ["hace 20 días", new Date(ahora.getTime() - 20 * D)], ["sin lectura", null]] as Array<[string, Date | null]>) {
      const v = V.ventanaDeLectura(u, ahora);
      if (v.desde.getTime() !== ahora.getTime() - 21 * D) F(`§1 con la última lectura ${nombre} el desde es ${v.desde.toISOString()}, no ahora − 21 días`);
    }
    const v = V.ventanaDeLectura(ultima, ahora);
    if (V.desdeParaConsulta(v) !== "2026-11-21T20:00:00.000") F(`§1 el desde de las consultas es ${V.desdeParaConsulta(v)}`);
    if (V.lineaDeLectura(v) !== "Avisos actualizados al 8 de diciembre.") F(`§1 la línea de /admin dice «${V.lineaDeLectura(v)}»`);
    if (V.lineaDeLectura(V.ventanaDeLectura(null, ahora)) !== null) F("§1 sin lectura hay línea");
  }
  // §2 por aviso: la regla mira la lectura de cada aviso, no la global
  {
    const ahora = new Date("2026-12-20T04:00:00Z");
    const v = V.ventanaDeLectura(new Date(ahora.getTime() - H), ahora); // anoche se leyó algo
    const visible = (leido: Date) => leido.getTime() >= v.desde.getTime();
    if (!visible(new Date(ahora.getTime() - 21 * D + 60_000))) F("§2 un aviso leído hace 21 días menos un minuto no se muestra");
    if (visible(new Date(ahora.getTime() - 21 * D - 60_000))) F("§2 un aviso leído hace 21 días y un minuto se sigue mostrando");
    if (visible(new Date(ahora.getTime() - 8 * D)) === false) F("§2 un aviso de 8 días (una semana sin volver a verse) sale: la ventana volvió a 7 días");
  }
  // §3 el servidor
  {
    const cuenta = { n: 0, tipos: [] as unknown[] };
    const revienta = new Proxy({}, { get() { throw new Error("desdeVigente consultó la base"); } }) as never;
    const t0 = new Date("2026-12-12T20:00:00Z");
    let d: string | null = null;
    try { d = await desdeVigente(revienta, t0); } catch (e) { F(`§3 ${e instanceof Error ? e.message : e}`); }
    if (d !== null && d !== "2026-11-21T20:00:00.000") F(`§3 desdeVigente da ${d}, no ahora − 21 días`);
    // La consulta se traga sus errores (la protección nunca rompe una página), así que el cuerpo se mira además: desdeVigente
    // no lee la última lectura ni toca el cliente.
    const cuerpo = sinComentarios(leer("src/lib/avisos/ventana-lectura-servidor.ts")).match(/export async function desdeVigente\([^)]*\)[^{]*\{([\s\S]*?)\n\}/)?.[1] ?? "";
    if (!cuerpo) F("§3 no encontré el cuerpo de desdeVigente (¿se movió?)");
    else if (!/return desdeParaConsulta\(ventanaDeLectura\(null, ahora\)\);/.test(cuerpo) || /ventanaVigente|leerUltimaLectura|_admin\.|\.from\(/.test(cuerpo)) F("§3 desdeVigente consulta la base o usa la última lectura para el desde");
    const sb = baseCon(() => "2026-12-08 03:02:55.438", cuenta);
    const v = await ventanaVigente(sb, new Date(t0.getTime() + 60 * 60_000));
    if (v.desde.getTime() !== t0.getTime() + 60 * 60_000 - 21 * D) F("§3 ventanaVigente usa la última lectura para el desde");
    if (v.ultimaLectura?.toISOString() !== "2026-12-08T03:02:55.438Z") F(`§3 la última lectura se leyó mal: ${v.ultimaLectura?.toISOString()}`);
    if (cuenta.n !== 1) F(`§3 ventanaVigente consultó la base ${cuenta.n} veces`);
    if (JSON.stringify(cuenta.tipos) !== JSON.stringify(["venta", "arriendo"])) F(`§3 la última lectura mira ${JSON.stringify(cuenta.tipos)}: una noche de solo arriendo se leería como noche sin lectura`);
  }
  // §4 la salida de lo leído y los días sin leer
  {
    if (V.salidaDeLoLeido(ultima)?.toISOString() !== new Date(ultima.getTime() + 21 * D).toISOString()) F(`§4 lo leído el 08-dic sale el ${V.salidaDeLoLeido(ultima)?.toISOString()}`);
    if (V.salidaDeLoLeido(null) !== null) F("§4 sin lectura hay fecha de salida");
    if (V.diasSinLeer(ultima, new Date(ultima.getTime() + 47 * H)) !== 1) F("§4 47 horas sin leer no son 1 día");
    if (V.diasSinLeer(ultima, new Date(ultima.getTime() + 49 * H)) !== 2) F("§4 49 horas sin leer no son 2 días");
    if (V.diasSinLeer(ultima, new Date(ultima.getTime() + H)) !== 0) F("§4 una hora sin leer no es 0 días");
  }
  // §5 el cableado: cada lectura de la ventana pide la vigente
  {
    const LECTURAS: Array<[string, RegExp]> = [
      ["src/lib/explorar/portal-servidor.ts", /desdeVigente\(admin, ahora\)/],
      ["src/lib/explorar/servidor.ts", /desdeVigente\(admin, ahora\)/],
      ["src/lib/deptos/servidor.ts", /desdeVigente\(admin, ahora\)/],
      ["src/lib/asesoria/servidor.ts", /const desde = await desdeVigente\(admin\);/],
      ["src/lib/casa/sin-oferta-servidor.ts", /const desde = await desdeVigente\(admin, ahora\);/],
      ["src/lib/invierte-v2/perfil-servidor.ts", /desde: await desde\(admin\)/],
      ["src/lib/explorar/compartir-servidor.ts", /const ventana = ventanaDeLectura\(null, o\.ahora \?\? new Date\(\)\);[\s\S]{0,40}estaPublicado\(fila, [^\n]*ventana\.desde\.getTime\(\)\)/],
    ];
    for (const [f, re] of LECTURAS) {
      const s = sinComentarios(leer(f));
      if (!re.test(s)) F(`§5 ${f} no pide la ventana vigente`);
      if (/VENTANA_SEMANAL_DIAS|VENTANA_VISTOS_DIAS|7\s*\*\s*864e5/.test(s)) F(`§5 ${f} calcula 7 días por su cuenta`);
    }
    // Donde un `desde` va a una RPC, es siempre el vigente: ninguno queda con la cuenta vieja.
    for (const f of ["src/lib/explorar/portal-servidor.ts", "src/lib/deptos/servidor.ts"]) {
      const s = sinComentarios(leer(f));
      const desdes = s.match(/\bdesde: (?:await desdeVentana\(admin, ahora\)|[^,}]+)/g) ?? [];
      if (!desdes.length) F(`§5 ${f}: no encontré los desde de sus RPC (¿se movieron?)`);
      for (const d of desdes) if (d !== "desde: await desdeVentana(admin, ahora)") F(`§5 ${f}: un desde no es el vigente: «${d}»`);
      if (!/const desdeVentana = \(admin: SupabaseClient, ahora: Date\) => desdeVigente\(admin, ahora\);/.test(s)) F(`§5 ${f}: desdeVentana no es la vigente`);
    }
    {
      const s = sinComentarios(leer("src/lib/explorar/servidor.ts"));
      if (!/async function parametros\(admin: SupabaseClient, f: FiltrosExplorar, ahora: Date\) \{\n\s*return \{[^\n]*desde: await desdeVentana\(admin, ahora\)/.test(s)) F("§5 explorar/servidor.ts: los parámetros de las RPC no llevan la ventana vigente");
      if (/parametros\((?!admin)/.test(s.replace("async function parametros(", ""))) F("§5 explorar/servidor.ts: una llamada a parametros no pasa por la ventana vigente");
    }
    // La evaluación nocturna no se toca (encargo del 12-dic-2026).
    const noche = sinComentarios(leer("src/app/api/cron/evaluar-avisos/route.ts"));
    if (/ventana-lectura/.test(noche)) F("§5 la evaluación nocturna usa la ventana de los avisos: no se toca");
  }
  // §6 la línea, solo por dentro
  {
    // Lo público y de usuario: todo src/ menos /admin, las rutas de /api/admin, el propio módulo de la regla y las alertas (a hola@).
    const archivos: string[] = [];
    const recorrer = (d: string) => {
      for (const e of readdirSync(join(RAIZ, d))) {
        const r = `${d}/${e}`;
        if (statSync(join(RAIZ, r)).isDirectory()) recorrer(r);
        else if (/\.(tsx?|css)$/.test(e)) archivos.push(r);
      }
    };
    recorrer("src");
    const publicos = archivos.filter((f) => !f.startsWith("src/app/admin/") && !f.startsWith("src/app/api/admin/") && f !== "src/lib/avisos/ventana-lectura.ts"
      // las alertas van a hola@ (por dentro): pueden decir cuándo sale lo leído.
      && f !== "src/lib/avisos/alertas-lectura.ts");
    if (publicos.length < 200) F(`§6 el recorrido de src/ encontró solo ${publicos.length} archivos (¿se movió la raíz?)`);
    for (const f of publicos) {
      const t = sinComentarios(leer(f));
      if (/\b(lineaDeLectura|diasSinLeer|salidaDeLoLeido|lineaVigente)\b/.test(t)) F(`§6 ${relative(RAIZ, join(RAIZ, f))} arma la línea de la lectura fuera de /admin`);
      if (/Avisos actualizados al/.test(t)) F(`§6 ${f} escribe «Avisos actualizados al» fuera de /admin`);
      if (/ex-lectura-avisos|data-deptos="lectura"|data-explorar="contador-lectura"/.test(t)) F(`§6 ${f} conserva la marca de la línea pública`);
    }
    const srv = sinComentarios(leer("src/lib/avisos/ventana-lectura-servidor.ts"));
    if (/export async function lineaVigente/.test(srv)) F("§6 el servidor sigue ofreciendo lineaVigente a las páginas");
    // /admin/operacion la arma de la ventana vigente y la dibuja con la fecha y los días.
    const adm = sinComentarios(leer("src/app/admin/operacion/page.tsx"));
    if (!/ventanaVigente\(sb\)\.catch\(/.test(adm)) F("§6 /admin/operacion no lee la ventana vigente");
    if (!/const lineaLectura = ventanaLectura \? lineaDeLectura\(ventanaLectura\) : null;/.test(adm)) F("§6 /admin/operacion no arma la línea de la ventana vigente");
    if (!/const ultimaLecturaAvisos = ventanaLectura\?\.ultimaLectura \?\? null;/.test(adm)) F("§6 /admin/operacion no toma la última lectura de la ventana vigente");
    if (!/const diasSinLeerAvisos = diasSinLeer\(ultimaLecturaAvisos\);/.test(adm)) F("§6 /admin/operacion no cuenta los días sin leer");
    if (!/const salidaLeidoAvisos = salidaDeLoLeido\(ultimaLecturaAvisos\);/.test(adm)) F("§6 /admin/operacion no calcula cuándo sale lo leído");
    if (!/\{lineaLectura && ultimaLecturaAvisos && \(\n\s*<div [^\n]*data-admin="lectura-avisos">/.test(adm)) F("§6 /admin/operacion no dibuja el bloque de la lectura");
    if (!/data-admin="lectura-avisos-linea">\{lineaLectura\}<\/b>/.test(adm)) F("§6 /admin/operacion no dibuja la línea");
    if (!/data-admin="lectura-avisos-dias">\{diasSinLeerAvisos === 0 \?/.test(adm)) F("§6 /admin/operacion no dibuja los días sin leer");
    if (!/data-admin="lectura-avisos-salida">\{salidaLeidoAvisos \?/.test(adm)) F("§6 /admin/operacion no dibuja cuándo sale lo leído");
    if (!/label: "Lectura de avisos",\n\s*value: !ultimaLecturaAvisos\n\s*\? "sin dato"\n\s*: `\$\{fmtDateShort\(ultimaLecturaAvisos\.toISOString\(\)\)\}/.test(adm)) F("§6 la pastilla «Lectura de avisos» no dice la fecha de la última lectura");
  }

  if (fallas.length) {
    console.log(`  ✗ VENTANA-LECTURA · ${fallas.length} falla(s):`);
    for (const f of fallas) console.log(`    · ${f}`);
  } else console.log("  ✓ VENTANA-LECTURA · 21 días por aviso, el servidor sin consulta, el cableado y la línea solo en /admin");
  return { hard: fallas.length };
}

if (process.argv[1] && /ventana-lectura-catch-test/.test(process.argv[1])) {
  runVentanaLecturaTier().then((r) => process.exit(r.hard ? 1 : 0));
}
