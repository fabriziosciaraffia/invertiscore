// ─────────────────────────────────────────────────────────────────────────────
// Tier VENTANA-LECTURA (12-dic-2026, 0 tokens) — la ventana de los avisos se protege sola si la lectura se cae.
//
// Decisión de Fabrizio (12-dic-2026): «un aviso por correo es lo mismo que nada». Con más de 48 horas sin leer, la ventana de
// 7 días se ancla en la última lectura (se ve lo del día en que se leyó, con la línea «Avisos actualizados al …»), con tope de
// 21 días hacia atrás; cuando la lectura vuelve, la ventana vuelve sola a 7 días y la línea desaparece (ventana-lectura.ts).
//
//   §1 la ida: 4 días sin leer → anclada en la última lectura, con la línea.
//   §2 el borde: 47 horas sin leer → la ventana de siempre, sin línea.
//   §3 la vuelta: la lectura de hace una hora → la ventana de siempre, sin línea; y por el camino del servidor (ventanaVigente)
//      la misma base pasa de alargada a normal cuando aparece una lectura nueva.
//   §4 el tope: 20 días sin leer → 21 días hacia atrás, enTope; y la fecha del tope es la última lectura + 14 días.
//   §5 el cableado: las seis lecturas (mapa, /deptos, asesoría, «casa», compartir y el perfil de Invierte) piden la ventana
//      vigente; ninguna calcula los 7 días por su cuenta. La evaluación nocturna NO se toca (sigue con su ventana fija).
//   §6 la línea: el mapa la recibe del servidor y la dibuja también con el contador plegado; /deptos la dibuja arriba.
//
// ACTA DE MUTACIONES (12-dic-2026): ver el final del reporte de la rama claude/lectura-avisos; cada una dejó el tier en ROJO.
// Solo:  node --env-file=.env.local --import tsx scripts/eval/golden/ventana-lectura-catch-test.ts
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as V from "../../../src/lib/avisos/ventana-lectura";
import { ventanaVigente } from "../../../src/lib/avisos/ventana-lectura-servidor";

const RAIZ = join(__dirname, "..", "..", "..");
const leer = (p: string) => readFileSync(join(RAIZ, p), "utf8").replace(/\r\n/g, "\n");
const sinComentarios = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "").replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
const H = 3600e3, D = 864e5;

/** Una base falsa que solo contesta la última lectura. */
function baseCon(scrapedAt: () => string | null) {
  const b: Record<string, unknown> = {};
  for (const m of ["from", "select", "eq", "not", "order", "limit"]) b[m] = () => b;
  b.maybeSingle = async () => ({ data: scrapedAt() ? { scraped_at: scrapedAt() } : null, error: null });
  return b as never;
}

export async function runVentanaLecturaTier(): Promise<{ hard: number }> {
  console.log("\n─── TIER VENTANA-LECTURA (la ventana se alarga sola si la lectura se cae · 0 tokens) ───");
  const fallas: string[] = [];
  const F = (m: string) => fallas.push(m);

  // La caída real: la última lectura buena fue el 08-dic-2026 a las 03:02 UTC (00:02 en Chile).
  const ultima = new Date("2026-12-08T03:02:55Z");

  // §1 la ida
  {
    const ahora = new Date("2026-12-12T20:00:00Z");
    const v = V.ventanaDeLectura(ultima, ahora);
    if (!v.alargada) F("§1 con 4 días sin leer la ventana no se alargó");
    if (v.desde.getTime() !== ultima.getTime() - 7 * D) F(`§1 la ventana no se ancló en la última lectura: desde ${v.desde.toISOString()}`);
    if (v.enTope) F("§1 a los 4 días no puede estar en el tope");
    const linea = V.lineaDeLectura(v);
    if (linea !== "Avisos actualizados al 8 de diciembre.") F(`§1 la línea dice «${linea}»`);
    if (V.desdeParaConsulta(v) !== "2026-12-01T03:02:55.000") F(`§1 el desde de las consultas es ${V.desdeParaConsulta(v)}`);
  }
  // §2 el borde de las 48 horas
  {
    const ahora = new Date(ultima.getTime() + 47 * H);
    const v = V.ventanaDeLectura(ultima, ahora);
    if (v.alargada || V.lineaDeLectura(v) !== null) F("§2 con 47 horas sin leer ya se alargó");
    if (v.desde.getTime() !== ahora.getTime() - 7 * D) F("§2 con 47 horas la ventana no es la de siempre");
    const v49 = V.ventanaDeLectura(ultima, new Date(ultima.getTime() + 49 * H));
    if (!v49.alargada) F("§2 con 49 horas sin leer no se alargó");
  }
  // §3 la vuelta
  {
    const ahora = new Date("2026-12-14T05:00:00Z");
    const v = V.ventanaDeLectura(new Date(ahora.getTime() - H), ahora);
    if (v.alargada || V.lineaDeLectura(v) !== null) F("§3 con la lectura de hace una hora la línea sigue");
    if (v.desde.getTime() !== ahora.getTime() - 7 * D) F("§3 al volver la lectura la ventana no volvió a 7 días");
    const sin = V.ventanaDeLectura(null, ahora);
    if (sin.alargada || sin.desde.getTime() !== ahora.getTime() - 7 * D) F("§3 sin poder leer la última lectura la ventana no es la de siempre");
    // Por el camino del servidor: la misma base, primero caída y después con una lectura nueva (pasada la memoria de 5 minutos).
    let dato: string | null = "2026-12-08 03:02:55.438";
    const sb = baseCon(() => dato);
    const t0 = new Date("2026-12-12T20:00:00Z");
    const caida = await ventanaVigente(sb, t0);
    if (!caida.alargada) F("§3 ventanaVigente no ve la caída con la última lectura del 08-dic");
    dato = "2026-12-12 20:03:00";
    const vuelta = await ventanaVigente(sb, new Date(t0.getTime() + 6 * 60_000));
    if (vuelta.alargada) F("§3 ventanaVigente sigue alargada después de una lectura nueva");
    if (vuelta.ultimaLectura?.toISOString() !== "2026-12-12T20:03:00.000Z") F(`§3 la última lectura se leyó mal: ${vuelta.ultimaLectura?.toISOString()}`);
  }
  // §4 el tope
  {
    const ahora = new Date(ultima.getTime() + 20 * D);
    const v = V.ventanaDeLectura(ultima, ahora);
    if (!v.alargada || !v.enTope) F("§4 a los 20 días sin leer no está en el tope");
    if (v.desde.getTime() !== ahora.getTime() - V.TOPE_VENTANA_DIAS * D) F("§4 la ventana pasó del tope de 21 días");
    if (V.TOPE_VENTANA_DIAS !== 21) F(`§4 el tope cambió a ${V.TOPE_VENTANA_DIAS} días sin pasar por este tier`);
    const fin = V.topeDeLaVentana(ultima);
    if (fin?.toISOString() !== new Date(ultima.getTime() + 14 * D).toISOString()) F(`§4 la fecha del tope es ${fin?.toISOString()}`);
    const antes = V.ventanaDeLectura(ultima, new Date(ultima.getTime() + 13 * D));
    if (antes.enTope) F("§4 a los 13 días no puede estar en el tope");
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
      ["src/lib/explorar/compartir-servidor.ts", /estaPublicado\(fila, [^\n]*ventana\.desde\.getTime\(\)\)/],
    ];
    for (const [f, re] of LECTURAS) {
      const s = sinComentarios(leer(f));
      if (!re.test(s)) F(`§5 ${f} no pide la ventana vigente`);
      if (/VENTANA_SEMANAL_DIAS\s*\*\s*864e5/.test(s) && !f.endsWith("compartir-servidor.ts")) F(`§5 ${f} calcula los 7 días por su cuenta`);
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
    if (/ventana-lectura/.test(noche)) F("§5 la evaluación nocturna usa la ventana alargada: no se toca");
  }
  // §6 la línea
  {
    const pag = sinComentarios(leer("src/app/explorar/page.tsx"));
    if ((pag.match(/const lecturaEnCamino = lineaVigente\(\);/g) ?? []).length !== 2 || (pag.match(/const lectura = await lecturaEnCamino;/g) ?? []).length !== 2) F("§6 /explorar no calcula la línea en sus dos caminos (con y sin cuenta)");
    if ((pag.match(/ lectura=\{lectura\}/g) ?? []).length !== 2) F("§6 /explorar no le pasa la línea al mapa en los dos caminos");
    const cli = sinComentarios(leer("src/app/explorar/explorar-cliente.tsx"));
    if (!/lectura = null \}: \{/.test(cli) || !/<Contador conteo=\{conteo\}[^\n]* lectura=\{lectura\} \/>/.test(cli)) F("§6 el mapa no le pasa la línea al contador");
    const cont = sinComentarios(leer("src/app/explorar/contador.tsx"));
    const iLinea = cont.indexOf('{lectura && <p className="ex-lectura-avisos"');
    const iPlegada = cont.indexOf("{!plegada && (");
    if (iLinea < 0) F("§6 el contador no dibuja la línea");
    else if (iPlegada < 0 || iLinea > iPlegada) F("§6 la línea quedó dentro de lo que se esconde al plegar el contador");
    const dep = sinComentarios(leer("src/app/deptos/page.tsx"));
    if (!/const lecturaEnCamino = lineaVigente\(\);\n\s*const portada = await portadaDeptos\([^\n]*\n\s*const lectura = await lecturaEnCamino;/.test(dep) || !/\{lectura && <p [^>]*data-deptos="lectura">\{lectura\}<\/p>\}/.test(dep)) F("§6 /deptos no dibuja la línea");
  }

  if (fallas.length) {
    console.log(`  ✗ VENTANA-LECTURA · ${fallas.length} falla(s):`);
    for (const f of fallas) console.log(`    · ${f}`);
  } else console.log("  ✓ VENTANA-LECTURA · la ida, el borde, la vuelta, el tope, el cableado y la línea");
  return { hard: fallas.length };
}

if (process.argv[1] && /ventana-lectura-catch-test/.test(process.argv[1])) {
  runVentanaLecturaTier().then((r) => process.exit(r.hard ? 1 : 0));
}
