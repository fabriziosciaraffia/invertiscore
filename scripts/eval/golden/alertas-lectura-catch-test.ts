// ─────────────────────────────────────────────────────────────────────────────
// Tier ALERTAS-LECTURA (13-dic-2026, 0 tokens, sin red ni base) — las alertas de la lectura de avisos (Parte C del arreglo
// de la lectura, alertas-lectura.ts) y la dirección de salud para un vigilante externo.
//
//   §1 C1 · el lector no puede entrar: avisa en la PRIMERA corrida, una vez por día de Chile; si entró, no avisa.
//   §2 C3 · con más de 48 horas sin escribir, un aviso por día (venga de la vigilancia o del lector); con 48 horas o menos,
//      ninguno, y el estado se limpia; si se vuelve a caer, vuelve a avisar.
//   §3 C2 · 48 horas antes del tope de la ventana, el aviso del tope, una vez por última lectura.
//   §4 C4 · la salud: ok con 48 horas o menos, no ok con más o sin lectura; la ruta responde 200/503 con SOLO {ok} (la fecha
//      es de adentro: 13-dic-2026) y sin caché.
//   §5 el cableado: vigilar-crons llama a vigilarLectura cada 6 horas y suma sus avisos; el servidor guarda el estado ANTES
//      de avisar (un correo que falla no se repite cada 6 horas).
//
// ACTA DE MUTACIONES (13-dic-2026, rama claude/lectura-avisos): ver el reporte; cada una dejó el tier en ROJO.
// Solo:  node --env-file=.env.local --import tsx scripts/eval/golden/alertas-lectura-catch-test.ts
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as A from "../../../src/lib/avisos/alertas-lectura";

const RAIZ = join(__dirname, "..", "..", "..");
const leer = (p: string) => readFileSync(join(RAIZ, p), "utf8").replace(/\r\n/g, "\n");
const sinComentarios = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "").replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
const H = 3600e3, D = 864e5;

export async function runAlertasLecturaTier(): Promise<{ hard: number }> {
  console.log("\n─── TIER ALERTAS-LECTURA (las alertas de la lectura de avisos y su salud · 0 tokens) ───");
  const fallas: string[] = [];
  const F = (m: string) => fallas.push(m);
  const I = A.ESTADO_ALERTAS_INICIAL;
  const ultima = new Date("2026-12-08T03:02:55Z");

  // §1 C1
  {
    const ahora = new Date("2026-12-12T12:00:00Z");
    const sin = A.sinEntradaDeSesion({ status: 403, conToken: false });
    if (sin?.codigo !== "estado-http") F(`§1 un 403 no se lee como estado-http: ${sin?.codigo}`);
    if (A.sinEntradaDeSesion({ status: null, conToken: false })?.codigo !== "sin-respuesta") F("§1 sin respuesta no se lee como tal");
    if (A.sinEntradaDeSesion({ status: 200, conToken: false })?.codigo !== "sin-token") F("§1 un 200 sin token no se lee como sin-token");
    if (A.sinEntradaDeSesion({ status: 200, conToken: true }) !== null) F("§1 un 200 con token se lee como falla");
    const r1 = A.alEntrarLector(I, sin, ahora);
    if (r1.aviso?.clave !== "sin-entrada") F("§1 la primera corrida sin entrada no avisa");
    const r2 = A.alEntrarLector(r1.estado, sin, new Date(ahora.getTime() + 2 * H));
    if (r2.aviso) F("§1 la segunda corrida del mismo día volvió a avisar");
    const r3 = A.alEntrarLector(r1.estado, sin, new Date(ahora.getTime() + D));
    if (r3.aviso?.clave !== "sin-entrada") F("§1 al día siguiente no volvió a avisar");
    if (A.alEntrarLector(I, null, ahora).aviso) F("§1 avisó con el lector entrando bien");
  }
  // §2 C3
  {
    const t = new Date(ultima.getTime() + 49 * H);
    const r1 = A.alVigilarLectura(I, ultima, t);
    if (!r1.avisos.some((a) => a.clave === "sin-leer")) F("§2 con 49 horas sin leer la vigilancia no avisó");
    const r2 = A.alVigilarLectura(r1.estado, ultima, new Date(t.getTime() + 6 * H));
    if (r2.avisos.some((a) => a.clave === "sin-leer") && A.diaDeChile(t) === A.diaDeChile(new Date(t.getTime() + 6 * H))) F("§2 la vigilancia avisó dos veces el mismo día");
    const r3 = A.alVigilarLectura(r1.estado, ultima, new Date(t.getTime() + D));
    if (!r3.avisos.some((a) => a.clave === "sin-leer")) F("§2 al día siguiente, todavía caída, no volvió a avisar");
    if (A.alVigilarLectura(I, ultima, new Date(ultima.getTime() + 47 * H)).avisos.length) F("§2 con 47 horas sin leer avisó");
    const vuelta = A.alVigilarLectura(r3.estado, new Date(t.getTime() + D), new Date(t.getTime() + D + H));
    if (vuelta.avisos.length || vuelta.estado.diaFalla !== null || vuelta.estado.topeDe !== null) F("§2 al volver la lectura el estado no se limpió sin correo");
    // El lector y la vigilancia comparten el día: si el lector ya avisó hoy, la vigilancia no repite el «sin-leer».
    const lec = A.alEntrarLector(I, { codigo: "estado-http", detalle: "x" }, t);
    if (A.alVigilarLectura(lec.estado, ultima, new Date(t.getTime() + H)).avisos.some((a) => a.clave === "sin-leer")) F("§2 la vigilancia repitió el aviso que el lector ya dio hoy");
  }
  // §3 C2
  {
    const tope = new Date(ultima.getTime() + 14 * D);
    const antes = A.alVigilarLectura({ ...I, diaFalla: "x" }, ultima, new Date(tope.getTime() - 49 * H));
    if (antes.avisos.some((a) => a.clave === "tope")) F("§3 avisó el tope 49 horas antes");
    const r1 = A.alVigilarLectura({ ...I, diaFalla: "x" }, ultima, new Date(tope.getTime() - 47 * H));
    if (!r1.avisos.some((a) => a.clave === "tope")) F("§3 47 horas antes del tope no avisó");
    const r2 = A.alVigilarLectura({ ...r1.estado, diaFalla: "x" }, ultima, new Date(tope.getTime() - 20 * H));
    if (r2.avisos.some((a) => a.clave === "tope")) F("§3 el aviso del tope se repitió para la misma última lectura");
  }
  // §4 C4
  {
    if (!A.saludDeLectura(ultima, new Date(ultima.getTime() + 47 * H)).ok) F("§4 con 47 horas la salud no es ok");
    if (A.saludDeLectura(ultima, new Date(ultima.getTime() + 49 * H)).ok) F("§4 con 49 horas la salud es ok");
    if (A.saludDeLectura(null, new Date()).ok) F("§4 sin lectura la salud es ok");
    const ruta = sinComentarios(leer("src/app/api/salud/lectura-avisos/route.ts"));
    if (!/status: ok \? 200 : 503/.test(ruta)) F("§4 la ruta de salud no responde 200/503 según ok");
    if (!/NextResponse\.json\(\{ ok \}, \{/.test(ruta) || /ultimaLectura:|horasSinLeer:|NextResponse\.json\(s,/.test(ruta)) F("§4 la ruta de salud dice más que {ok}: la fecha es de adentro");
    if (!/"Cache-Control": "no-store"/.test(ruta) || !/export const dynamic = "force-dynamic"/.test(ruta)) F("§4 la ruta de salud puede quedar en caché");
    if (!/catch \{\n\s*return NextResponse\.json\(\{ ok: false \}, \{ status: 503/.test(ruta)) F("§4 si no puede leer la base, la ruta no responde 503");
  }
  // §5 el cableado
  {
    const vig = sinComentarios(leer("src/app/api/cron/vigilar-crons/route.ts"));
    if (!/const avisosLectura = await vigilarLectura\(sb, ahora\);\n\s*alertas \+= avisosLectura\.length;/.test(vig)) F("§5 vigilar-crons no vigila la lectura de avisos");
    const iVig = vig.indexOf("await vigilarLectura(");
    const iCierre = vig.indexOf("return cerrarCron(sb, NOMBRE, { procesados");
    if (iVig < 0 || iCierre < 0 || iVig > iCierre) F("§5 la vigilancia de la lectura no corre antes de cerrar la corrida");
    const srv = sinComentarios(leer("src/lib/avisos/alertas-lectura-servidor.ts"));
    const m = srv.match(/async function aplicar\([^)]*\)[^{]*\{([\s\S]*?)\n\}/);
    const cuerpo = m?.[1] ?? "";
    const iG = cuerpo.indexOf("await guardarEstado(sb, despues)"), iA = cuerpo.indexOf("await avisar(sb, NOMBRE_ALERTAS_LECTURA, a)");
    if (iG < 0 || iA < 0 || iG > iA) F("§5 el servidor avisa antes de guardar el estado (repetiría el correo cada 6 horas)");
    if (!/const r = alVigilarLectura\(e, ultima, ahora\);/.test(srv) || !/const ultima = await leerUltimaLectura\(sb\);/.test(srv)) F("§5 la vigilancia no decide con la última lectura de la base");
  }

  if (fallas.length) {
    console.log(`  ✗ ALERTAS-LECTURA · ${fallas.length} falla(s):`);
    for (const f of fallas) console.log(`    · ${f}`);
  } else console.log("  ✓ ALERTAS-LECTURA · la entrada, el aviso diario, el tope, la salud y el cableado");
  return { hard: fallas.length };
}

if (process.argv[1] && /alertas-lectura-catch-test/.test(process.argv[1])) {
  runAlertasLecturaTier().then((r) => process.exit(r.hard ? 1 : 0));
}
