// ─────────────────────────────────────────────────────────────────────────────
// Tier ALERTAS-LECTURA (13-dic-2026, 0 tokens, sin red ni base) — las alertas de la lectura de avisos (Parte C del arreglo
// de la lectura, alertas-lectura.ts), ajustadas al calendario semanal (7 noches, un grupo de rutas por noche), y la dirección
// de salud para un vigilante externo.
//
//   §1 C1 · el lector no pudo leer (control, 403, 429, sin respuesta): avisa en la PRIMERA corrida, una vez por día de Chile.
//   §2 C3 · una noche sin lectura es alerta: con más de 30 horas sin escribir, un aviso por día (venga de la vigilancia o del
//      lector); con 30 horas o menos, ninguno, y el estado se limpia; si se vuelve a caer, vuelve a avisar.
//   §3 C2 · 48 horas antes de que lo leído salga del mapa (lectura + 21 días), ese aviso, una vez por última lectura.
//   §3b C5 · un grupo de rutas con más de 8 días sin leer es alerta, una vez por día; con 8 días o menos, ninguna; sin las
//      fechas por grupo (el lector todavía no corre), nada.
//   §4 C4 · la salud: ok con 30 horas o menos, no ok con más o sin lectura; la ruta responde 200/503 con SOLO {ok} y sin caché.
//   §5 el cableado: vigilar-crons llama a vigilarLectura cada 6 horas y suma sus avisos; el servidor lee las fechas por grupo y
//      guarda el estado ANTES de avisar (un correo que falla no se repite cada 6 horas).
//
// ACTA DE MUTACIONES (13-dic-2026, rama claude/lectura-avisos), cada una dejó el tier en ROJO: (a) una noche a 48 horas;
// (b) el grupo a 14 días; (c) el grupo atrasado repetido el mismo día; (d) el grupo nunca leído ignorado; (e) el servidor sin
// las fechas por grupo; (f) la salud a 48 horas; (g) un captcha con 200 no cuenta como control; (h) la salida a 14 días;
// (i) avisar antes de guardar el estado.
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
    const sin = A.sinEntradaDeCorrida({ status: 403, control: false });
    if (sin?.codigo !== "control") F(`§1 un 403 no se lee como control: ${sin?.codigo}`);
    if (A.sinEntradaDeCorrida({ status: 429, control: false })?.codigo !== "control") F("§1 un 429 no se lee como control");
    if (A.sinEntradaDeCorrida({ status: 200, control: true })?.codigo !== "control") F("§1 un 200 con captcha no se lee como control");
    if (A.sinEntradaDeCorrida({ status: null, control: false })?.codigo !== "sin-respuesta") F("§1 sin respuesta no se lee como tal");
    if (A.sinEntradaDeCorrida({ status: 500, control: false })?.codigo !== "estado-http") F("§1 un 500 no se lee como estado-http");
    if (A.sinEntradaDeCorrida({ status: 200, control: false }) !== null) F("§1 un 200 limpio se lee como falla");
    const r1 = A.alEntrarLector(I, sin, ahora);
    if (r1.aviso?.clave !== "sin-entrada") F("§1 la primera corrida sin entrada no avisa");
    const r2 = A.alEntrarLector(r1.estado, sin, new Date(ahora.getTime() + 2 * H));
    if (r2.aviso) F("§1 la segunda corrida del mismo día volvió a avisar");
    const r3 = A.alEntrarLector(r1.estado, sin, new Date(ahora.getTime() + D));
    if (r3.aviso?.clave !== "sin-entrada") F("§1 al día siguiente no volvió a avisar");
    if (A.alEntrarLector(I, null, ahora).aviso) F("§1 avisó con el lector leyendo bien");
  }
  // §2 C3 · una noche sin lectura
  {
    if (A.HORAS_NOCHE_SIN_LECTURA !== 30) F(`§2 el umbral de una noche sin lectura cambió a ${A.HORAS_NOCHE_SIN_LECTURA} horas sin pasar por este tier`);
    const t = new Date(ultima.getTime() + 31 * H);
    const r1 = A.alVigilarLectura(I, ultima, t);
    if (!r1.avisos.some((a) => a.clave === "sin-leer")) F("§2 con 31 horas sin leer (una noche faltó) la vigilancia no avisó");
    const r2 = A.alVigilarLectura(r1.estado, ultima, new Date(t.getTime() + 6 * H));
    if (r2.avisos.some((a) => a.clave === "sin-leer") && A.diaDeChile(t) === A.diaDeChile(new Date(t.getTime() + 6 * H))) F("§2 la vigilancia avisó dos veces el mismo día");
    const r3 = A.alVigilarLectura(r1.estado, ultima, new Date(t.getTime() + D));
    if (!r3.avisos.some((a) => a.clave === "sin-leer")) F("§2 al día siguiente, todavía caída, no volvió a avisar");
    if (A.alVigilarLectura(I, ultima, new Date(ultima.getTime() + 29 * H)).avisos.length) F("§2 con 29 horas sin leer avisó");
    const vuelta = A.alVigilarLectura(r3.estado, new Date(t.getTime() + D), new Date(t.getTime() + D + H));
    if (vuelta.avisos.length || vuelta.estado.diaFalla !== null || vuelta.estado.topeDe !== null) F("§2 al volver la lectura el estado no se limpió sin correo");
    // El lector y la vigilancia comparten el día: si el lector ya avisó hoy, la vigilancia no repite el «sin-leer».
    const lec = A.alEntrarLector(I, { codigo: "control", detalle: "x" }, t);
    if (A.alVigilarLectura(lec.estado, ultima, new Date(t.getTime() + H)).avisos.some((a) => a.clave === "sin-leer")) F("§2 la vigilancia repitió el aviso que el lector ya dio hoy");
  }
  // §3 C2 · lo leído sale del mapa a los 21 días
  {
    const salida = new Date(ultima.getTime() + 21 * D);
    const antes = A.alVigilarLectura({ ...I, diaFalla: "x" }, ultima, new Date(salida.getTime() - 49 * H));
    if (antes.avisos.some((a) => a.clave === "tope")) F("§3 avisó la salida 49 horas antes");
    const r1 = A.alVigilarLectura({ ...I, diaFalla: "x" }, ultima, new Date(salida.getTime() - 47 * H));
    if (!r1.avisos.some((a) => a.clave === "tope")) F("§3 47 horas antes de la salida no avisó");
    const r2 = A.alVigilarLectura({ ...r1.estado, diaFalla: "x" }, ultima, new Date(salida.getTime() - 20 * H));
    if (r2.avisos.some((a) => a.clave === "tope")) F("§3 el aviso de la salida se repitió para la misma última lectura");
  }
  // §3b C5 · un grupo de rutas atrasado
  {
    if (A.DIAS_GRUPO_SIN_LEER !== 8) F(`§3b el umbral por grupo cambió a ${A.DIAS_GRUPO_SIN_LEER} días sin pasar por este tier`);
    const ahora = new Date("2026-12-28T12:00:00Z");
    const lecturaHoy = new Date(ahora.getTime() - 6 * H);
    const al = (dias: number) => ({ grupo: "noche-3", ultima: new Date(ahora.getTime() - dias * D) });
    const ok = A.alVigilarLectura(I, lecturaHoy, ahora, [al(7.9), { grupo: "noche-4", ultima: new Date(ahora.getTime() - D) }]);
    if (ok.avisos.length) F("§3b con un grupo leído hace 7,9 días avisó");
    const r1 = A.alVigilarLectura(I, lecturaHoy, ahora, [al(8.1)]);
    if (!r1.avisos.some((a) => a.clave === "grupo-atrasado" && a.texto.includes("noche-3"))) F("§3b con un grupo de 8,1 días sin leer no avisó (o no lo nombra)");
    const r2 = A.alVigilarLectura(r1.estado, lecturaHoy, new Date(ahora.getTime() + 2 * H), [al(8.2)]);
    if (r2.avisos.some((a) => a.clave === "grupo-atrasado")) F("§3b el grupo atrasado se avisó dos veces el mismo día");
    const r3 = A.alVigilarLectura(r1.estado, lecturaHoy, new Date(ahora.getTime() + D), [{ grupo: "noche-3", ultima: new Date(ahora.getTime() - 9.1 * D + D) }]);
    if (!r3.avisos.some((a) => a.clave === "grupo-atrasado")) F("§3b al día siguiente, todavía atrasado, no volvió a avisar");
    if (!A.alVigilarLectura(I, lecturaHoy, ahora, [{ grupo: "noche-5", ultima: null }]).avisos.some((a) => a.clave === "grupo-atrasado")) F("§3b un grupo nunca leído no avisa");
    if (A.alVigilarLectura(I, lecturaHoy, ahora, []).avisos.length) F("§3b sin fechas por grupo avisó");
    const g = A.gruposDe({ "noche-1": "2026-12-20T04:00:00Z", "noche-2": "x" });
    if (g.length !== 2 || g[0].ultima?.toISOString() !== "2026-12-20T04:00:00.000Z" || g[1].ultima !== null) F("§3b las fechas por grupo se leen mal");
  }
  // §4 C4
  {
    if (!A.saludDeLectura(ultima, new Date(ultima.getTime() + 29 * H)).ok) F("§4 con 29 horas la salud no es ok");
    if (A.saludDeLectura(ultima, new Date(ultima.getTime() + 31 * H)).ok) F("§4 con 31 horas (una noche sin lectura) la salud es ok");
    if (JSON.stringify(Object.keys(A.saludDeLectura(ultima, new Date())))!== '["ok"]') F("§4 la salud dice más que {ok}");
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
    if (!/const avisosLectura = await vigilarLectura\(createServiceClient\(\), ahora\);\n\s*alertas \+= avisosLectura\.length;/.test(vig)) F("§5 vigilar-crons no vigila la lectura de avisos");
    const iVig = vig.indexOf("await vigilarLectura(");
    const iCierre = vig.indexOf("return cerrarCron(sb, NOMBRE, { procesados");
    if (iVig < 0 || iCierre < 0 || iVig > iCierre) F("§5 la vigilancia de la lectura no corre antes de cerrar la corrida");
    const srv = sinComentarios(leer("src/lib/avisos/alertas-lectura-servidor.ts"));
    const m = srv.match(/async function aplicarAlertasLectura\([^)]*\)[^{]*\{([\s\S]*?)\n\}/);
    const cuerpo = m?.[1] ?? "";
    const iG = cuerpo.indexOf("await guardarEstadoAlertasLectura(sb, despues)"), iA = cuerpo.indexOf("await avisar(sb, NOMBRE_ALERTAS_LECTURA, a)");
    if (iG < 0 || iA < 0 || iG > iA) F("§5 el servidor avisa antes de guardar el estado (repetiría el correo cada 6 horas)");
    if (!/const r = alVigilarLectura\(e, ultima, ahora, grupos\);/.test(srv) || !/const ultima = await leerUltimaLectura\(sb\);/.test(srv)) F("§5 la vigilancia no decide con la última lectura de la base");
    if (!/const grupos = await leerGruposLectura\(sb\);/.test(srv) || !/\.eq\("key", CLAVE_GRUPOS_LEIDOS\)/.test(srv)) F("§5 la vigilancia no lee las fechas por grupo del lector");
  }

  if (fallas.length) {
    console.log(`  ✗ ALERTAS-LECTURA · ${fallas.length} falla(s):`);
    for (const f of fallas) console.log(`    · ${f}`);
  } else console.log("  ✓ ALERTAS-LECTURA · la entrada, la noche sin lectura, la salida a los 21 días, el grupo atrasado, la salud y el cableado");
  return { hard: fallas.length };
}

if (process.argv[1] && /alertas-lectura-catch-test/.test(process.argv[1])) {
  runAlertasLecturaTier().then((r) => process.exit(r.hard ? 1 : 0));
}
