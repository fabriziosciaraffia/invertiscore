// ─────────────────────────────────────────────────────────────────────────────
// Tier ALERTAS-LECTURA (13-dic-2026; reescrito el 14-dic-2026, decisión de Fabrizio: una misma falla avisa como mucho una vez
// al día con los días que lleva, un solo correo de «resuelto», y el lector nuevo con su alerta propia) — 0 tokens, sin red ni
// base. Las alertas de alertas-lectura.ts y la dirección de salud para un vigilante externo.
//
//   §0 la regla de repetición: un episodio avisa al abrirse, se repite solo pasadas 23 horas del último aviso (nunca dos veces
//      en 12 horas aunque cambie el día de Chile: lo que pasó el 13 y el 14-dic), y al cerrarse manda UN «resuelto».
//   §1 C1 · el lector nuevo detenido (control o fusible): avisa con el nombre lector-noche; NO lo tapa que la falta de
//      escritura ya se haya avisado ese día (antes se tragaba); el fusible solo, visto por la vigilancia, también avisa.
//   §2 C3 · sin escritura de avisos (la última escritura real, de cualquier lector): más de 30 horas es falla, con los días
//      que lleva y de qué lector fue la última; con 30 o menos se cierra con un «resuelto»; el estado de antes se traduce
//      sin mandar un correo de más.
//   §3 C2 · 48 horas antes de que lo leído salga del mapa, una vez por última lectura.
//   §3b C5 · un grupo de rutas con más de 8 días sin leer, con los días; «resuelto» al ponerse al día.
//   §3c C6 · una noche que no corrió o quedó a medias, pasada su ventana; nada con el interruptor apagado, ni con el lector
//      detenido (lo dice C1), ni antes de la noche 1.
//   §4 C4 · la salud: ok con 30 horas o menos; 200/503 con SOLO {ok} y sin caché.
//   §5 el cableado: vigilar-crons llama a vigilarLectura; el servidor guarda el estado ANTES de avisar, lee la vista del
//      lector, manda cada aviso con su nombre y el «resuelto» con su asunto propio.
//
// ACTA DE MUTACIONES (14-dic-2026, rama claude/alertas-lectura-noche), cada una dejó el tier en ROJO: (a) repetir a las 6 horas;
// (b) el control comparte el episodio con la falta de escritura; (c) sin «resuelto»; (d) el aviso sin los días; (e) la noche
// con el interruptor apagado; (f) la noche con el lector detenido; (g) el estado de antes ignorado; (h) un error da por resuelto
// el control; (i) la noche revisada antes de su ventana; (j) avisar antes de guardar; (k) avisar sin pasar el «resuelto»;
// (l) el «resuelto» con asunto de falla; (m) las rutas de la noche sin acotar al día; (n) con el lector detenido, repetir
// también la falta de escritura.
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
  const ultima = new Date("2026-12-08T03:02:55Z"); // la última escritura real antes de la noche 1

  // §0 la regla de repetición
  {
    if (A.HORAS_ENTRE_AVISOS !== 23) F(`§0 la repetición cambió a ${A.HORAS_ENTRE_AVISOS} horas sin pasar por este tier`);
    const t0 = new Date("2026-12-13T18:45:00Z");
    const a = A.pasoDeEpisodio(null, true, t0);
    if (a.paso !== "nuevo") F("§0 una falla nueva no avisa");
    // El 13-dic a las 15:45 y el 14-dic a las 03:45 de Chile: 12 horas, otro día de Chile, y NO se repite.
    const b = A.pasoDeEpisodio(a.ep, true, new Date(t0.getTime() + 12 * H));
    if (b.paso !== null) F("§0 la misma falla se repitió a las 12 horas (cambió el día de Chile)");
    if (A.pasoDeEpisodio(a.ep, true, new Date(t0.getTime() + 18 * H)).paso !== null) F("§0 la misma falla se repitió a las 18 horas");
    const c = A.pasoDeEpisodio(a.ep, true, new Date(t0.getTime() + D));
    if (c.paso !== "repite") F("§0 a las 24 horas, todavía en falla, no se repitió");
    const d = A.pasoDeEpisodio(c.ep, false, new Date(t0.getTime() + D + 6 * H));
    if (d.paso !== "resuelto" || d.ep !== null) F("§0 al resolverse no manda un «resuelto»");
    if (A.pasoDeEpisodio(null, false, t0).paso !== null) F("§0 sin falla abierta mandó un «resuelto»");
    if (A.pasoDeEpisodio(a.ep, null, new Date(t0.getTime() + 3 * D)).paso !== null) F("§0 sin saber, el episodio cambió");
  }
  // §1 C1 · el lector nuevo detenido
  {
    const ahora = new Date("2026-12-16T01:10:00Z");
    const sin = A.sinEntradaDeCorrida({ status: 403, control: false });
    if (sin?.codigo !== "control") F(`§1 un 403 no se lee como control: ${sin?.codigo}`);
    if (A.sinEntradaDeCorrida({ status: 429, control: false })?.codigo !== "control") F("§1 un 429 no se lee como control");
    if (A.sinEntradaDeCorrida({ status: 200, control: true })?.codigo !== "control") F("§1 un 200 con captcha no se lee como control");
    if (A.sinEntradaDeCorrida({ status: null, control: false })?.codigo !== "sin-respuesta") F("§1 sin respuesta no se lee como tal");
    if (A.sinEntradaDeCorrida({ status: 500, control: false })?.codigo !== "estado-http") F("§1 un 500 no se lee como estado-http");
    if (A.sinEntradaDeCorrida({ status: 200, control: false }) !== null) F("§1 un 200 limpio se lee como falla");
    // El caso que se tragaba: la falta de escritura ya avisada hoy (desde otro día de Chile o el mismo).
    const conSinLeer = { ...I, sinLeer: { desde: ultima.toISOString(), avisado: new Date(ahora.getTime() - 2 * H).toISOString() } };
    const r1 = A.alEntrarLector(conSinLeer, sin, ahora);
    if (r1.aviso?.clave !== "parado" || r1.aviso.nombre !== A.NOMBRE_ALERTAS_LECTOR) F("§1 el control del lector no avisó con el nombre lector-noche (la falta de escritura ya avisada lo tapó)");
    if (A.alEntrarLector(r1.estado, sin, new Date(ahora.getTime() + 20 * H)).aviso) F("§1 el control se repitió antes de 23 horas");
    const r3 = A.alEntrarLector(r1.estado, sin, new Date(ahora.getTime() + D));
    if (r3.aviso?.clave !== "parado" || !/lleva 1 día/.test(r3.aviso.texto)) F("§1 al día siguiente, otra vez un control, no repitió con los días que lleva");
    if (A.alEntrarLector(I, null, ahora).aviso) F("§1 avisó con el lector leyendo bien");
    // La vigilancia: el fusible solo también avisa; con el lector ya avisado no repite; al volver a leer, «resuelto».
    const lector = (p: Partial<A.VistaLector>): A.VistaLector => ({ ...A.VISTA_LECTOR_VACIA, ...p });
    const fus = { hasta: new Date(ahora.getTime() + 20 * H), motivo: "captcha" };
    const v1 = A.alVigilarLectura(I, null, ahora, [], lector({ fusible: fus }));
    if (!v1.avisos.some((a) => a.clave === "parado" && a.nombre === A.NOMBRE_ALERTAS_LECTOR)) F("§1 el fusible puesto no avisa");
    if (A.alVigilarLectura(r1.estado, null, new Date(ahora.getTime() + 5 * H), [], lector({ fusible: fus })).avisos.length) F("§1 la vigilancia repitió el control que el lector avisó hace 5 horas");
    const ctl = { inicio: ahora, estado: "control" as const, control: "captcha" };
    if (A.alVigilarLectura(r1.estado, null, new Date(ahora.getTime() + D + H), [], lector({ ultimaCorrida: ctl })).avisos.filter((a) => a.clave === "parado").length !== 1) F("§1 con el fusible vencido y la noche siguiente sin leer bien, no repite que sigue detenido");
    const ok = { inicio: new Date(ahora.getTime() + D), estado: "ok" as const, control: null };
    const v4 = A.alVigilarLectura(r1.estado, null, new Date(ahora.getTime() + D + 2 * H), [], lector({ ultimaCorrida: ok }));
    if (!v4.avisos.some((a) => a.clave === "parado-resuelto" && a.resuelto) || v4.estado.parado !== null) F("§1 al volver a leer no manda un solo «resuelto»");
    if (A.alVigilarLectura(v4.estado, null, new Date(ahora.getTime() + D + 8 * H), [], lector({ ultimaCorrida: ok })).avisos.length) F("§1 el «resuelto» se repitió");
    const err = { inicio: ahora, estado: "error" as const, control: null };
    if (A.alVigilarLectura(r1.estado, null, new Date(ahora.getTime() + 3 * D), [], lector({ ultimaCorrida: err })).avisos.some((a) => a.clave === "parado-resuelto")) F("§1 un error que no es control dio por resuelto el control");
  }
  // §2 C3 · sin escritura de avisos
  {
    if (A.HORAS_NOCHE_SIN_LECTURA !== 30) F(`§2 el umbral de una noche sin lectura cambió a ${A.HORAS_NOCHE_SIN_LECTURA} horas sin pasar por este tier`);
    const t = new Date("2026-12-13T18:45:00Z");
    const r1 = A.alVigilarLectura(I, ultima, t);
    const a1 = r1.avisos.find((a) => a.clave === "sin-leer");
    if (!a1 || a1.nombre !== A.NOMBRE_ALERTAS_LECTURA) F("§2 con 5 días sin escribir la vigilancia no avisó");
    else {
      if (!/lleva 5 días/.test(a1.texto)) F(`§2 el aviso no dice cuántos días lleva: ${a1.texto}`);
      if (!/lector anterior/.test(a1.texto)) F("§2 el aviso no dice que la última escritura fue del lector anterior");
    }
    const r2 = A.alVigilarLectura(r1.estado, ultima, new Date(t.getTime() + 12 * H));
    if (r2.avisos.some((a) => a.clave === "sin-leer")) F("§2 la vigilancia repitió la falta de escritura a las 12 horas (13 y 14-dic)");
    const r3 = A.alVigilarLectura(r2.estado, ultima, new Date(t.getTime() + D));
    if (!r3.avisos.some((a) => a.clave === "sin-leer" && /lleva 6 días/.test(a.texto))) F("§2 al día siguiente, todavía sin escribir, no repitió con los días");
    const conLector = A.alVigilarLectura(I, ultima, t, [], { ...A.VISTA_LECTOR_VACIA, ultimaEscritura: new Date("2026-12-10T02:00:00Z") });
    if (!conLector.avisos.some((a) => /lector-noche\) fue el 9 de diciembre/.test(a.texto))) F("§2 el aviso no nombra la última escritura de lector-noche");
    if (A.alVigilarLectura(I, ultima, new Date(ultima.getTime() + 29 * H)).avisos.length) F("§2 con 29 horas sin escribir avisó");
    // Escribe la noche 1 (de cualquier lector): un solo «resuelto», con los días.
    const nueva = new Date("2026-12-15T01:20:00Z");
    const v = A.alVigilarLectura(r3.estado, nueva, new Date("2026-12-15T06:45:00Z"));
    const res = v.avisos.find((a) => a.clave === "sin-leer-resuelto");
    if (!res || !res.resuelto || v.estado.sinLeer !== null || v.estado.topeDe !== null) F("§2 al volver la escritura no manda un «resuelto» o el estado no se limpia");
    else if (!/tras 6 días sin escribir/.test(res.texto)) F(`§2 el «resuelto» no dice cuántos días duró: ${res.texto}`);
    if (A.alVigilarLectura(v.estado, nueva, new Date("2026-12-15T12:45:00Z")).avisos.length) F("§2 el «resuelto» se repitió");
    // El estado de antes del 14-dic: no manda un correo de más a las 12 horas, y el «resuelto» igual dice los días.
    const viejo = A.estadoDe({ diaFalla: "2026-12-14", topeDe: null, diaGrupos: null });
    const m1 = A.alVigilarLectura(viejo, ultima, new Date("2026-12-14T18:45:00Z"));
    if (m1.avisos.length) F("§2 el estado de antes del cambio mandó un correo de más");
    if (A.alVigilarLectura(m1.estado, ultima, new Date("2026-12-15T00:45:00Z")).avisos.length) F("§2 el estado de antes del cambio avisó antes de 23 horas");
    const m2 = A.alVigilarLectura(m1.estado, nueva, new Date("2026-12-15T06:45:00Z"));
    if (!m2.avisos.some((a) => a.clave === "sin-leer-resuelto" && /tras 6 días/.test(a.texto))) F("§2 tras el estado de antes, el «resuelto» no llega o no dice los días");
    // Con el lector detenido, la falta de escritura ya avisada no se repite (lo dice C1).
    const det = { ...A.VISTA_LECTOR_VACIA, fusible: { hasta: new Date(t.getTime() + 2 * D), motivo: "x" } };
    const d1 = A.alVigilarLectura({ ...r1.estado, parado: { desde: t.toISOString(), avisado: t.toISOString() } }, ultima, new Date(t.getTime() + D), [], det);
    if (d1.avisos.some((a) => a.clave === "sin-leer")) F("§2 con el lector detenido repitió también la falta de escritura");
  }
  // §3 C2 · lo leído sale del mapa a los 21 días
  {
    const salida = new Date(ultima.getTime() + 21 * D);
    const antes = A.alVigilarLectura(I, ultima, new Date(salida.getTime() - 49 * H));
    if (antes.avisos.some((a) => a.clave === "tope")) F("§3 avisó la salida 49 horas antes");
    const r1 = A.alVigilarLectura(I, ultima, new Date(salida.getTime() - 47 * H));
    if (!r1.avisos.some((a) => a.clave === "tope")) F("§3 47 horas antes de la salida no avisó");
    const r2 = A.alVigilarLectura(r1.estado, ultima, new Date(salida.getTime() - 20 * H));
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
    if (!r1.avisos.some((a) => a.clave === "grupo-atrasado" && a.texto.includes("noche-3") && /hace 8 días/.test(a.texto))) F("§3b con un grupo de 8,1 días sin leer no avisó (o no lo nombra con sus días)");
    if (A.alVigilarLectura(r1.estado, lecturaHoy, new Date(ahora.getTime() + 12 * H), [al(8.6)]).avisos.some((a) => a.clave === "grupo-atrasado")) F("§3b el grupo atrasado se avisó dos veces en 12 horas");
    const r3 = A.alVigilarLectura(r1.estado, lecturaHoy, new Date(ahora.getTime() + D), [al(8.1)]);
    if (!r3.avisos.some((a) => a.clave === "grupo-atrasado")) F("§3b al día siguiente, todavía atrasado, no volvió a avisar");
    const r4 = A.alVigilarLectura(r3.estado, lecturaHoy, new Date(ahora.getTime() + D + H), [al(0.1)]);
    if (!r4.avisos.some((a) => a.clave === "grupo-atrasado-resuelto" && a.resuelto)) F("§3b al ponerse al día no manda un «resuelto»");
    if (!A.alVigilarLectura(I, lecturaHoy, ahora, [{ grupo: "noche-5", ultima: null }]).avisos.some((a) => a.clave === "grupo-atrasado")) F("§3b un grupo nunca leído no avisa");
    if (A.alVigilarLectura(I, lecturaHoy, ahora, []).avisos.length) F("§3b sin fechas por grupo avisó");
    const g = A.gruposDe({ "noche-1": "2026-12-20T04:00:00Z", "noche-2": "x" });
    if (g.length !== 2 || g[0].ultima?.toISOString() !== "2026-12-20T04:00:00.000Z" || g[1].ultima !== null) F("§3b las fechas por grupo se leen mal");
  }
  // §3c C6 · una noche que no corrió o quedó a medias
  {
    if (A.nocheARevisar(new Date("2026-12-15T00:45:00Z")) !== null) F("§3c antes de la noche 1 hay una noche que revisar");
    if (A.nocheARevisar(new Date("2026-12-15T02:45:00Z")) !== null) F("§3c la noche 1 se revisa antes de que termine su ventana");
    const n1 = A.nocheARevisar(new Date("2026-12-15T06:45:00Z"));
    if (n1?.noche !== 1 || n1.dia.toISOString() !== "2026-12-15T00:00:00.000Z") F(`§3c a las 06:45 del 15-dic no se revisa la noche 1: ${JSON.stringify(n1)}`);
    const n2 = A.nocheARevisar(new Date("2026-12-17T00:45:00Z"));
    if (n2?.noche !== 2 || n2.dia.toISOString() !== "2026-12-16T00:00:00.000Z") F("§3c a las 00:45 se revisa una noche que todavía no corre");
    const ahora = new Date("2026-12-16T06:45:00Z");
    const vista = (leidas: number, p: Partial<A.VistaLector> = {}): A.VistaLector => ({ ...A.VISTA_LECTOR_VACIA, noche: { noche: 2, dia: new Date("2026-12-16T00:00:00Z"), leidas, total: 40 }, ...p });
    const lec = new Date("2026-12-16T01:30:00Z");
    if (A.alVigilarLectura(I, lec, ahora, [], vista(40)).avisos.length) F("§3c una noche completa avisó");
    const r0 = A.alVigilarLectura(I, lec, ahora, [], vista(0));
    if (!r0.avisos.some((a) => a.clave === "noche" && a.nombre === A.NOMBRE_ALERTAS_LECTOR && /no corrió: 0 de 40/.test(a.texto))) F("§3c una noche que no corrió no avisa");
    const r1 = A.alVigilarLectura(I, lec, ahora, [], vista(25));
    if (!r1.avisos.some((a) => a.clave === "noche" && /a medias: 25 de 40/.test(a.texto))) F("§3c una noche a medias no avisa");
    if (A.alVigilarLectura(I, lec, ahora, [], vista(0, { apagado: true })).avisos.length) F("§3c con el interruptor apagado avisó la noche");
    const det = A.alVigilarLectura({ ...I, parado: { desde: lec.toISOString(), avisado: lec.toISOString() } }, lec, ahora, [], vista(0, { fusible: { hasta: new Date(ahora.getTime() + H), motivo: "x" } }));
    if (det.avisos.some((a) => a.clave === "noche")) F("§3c con el lector detenido avisó también la noche");
    if (A.alVigilarLectura(r0.estado, lec, new Date(ahora.getTime() + 6 * H), [], vista(0)).avisos.length) F("§3c la misma noche se avisó dos veces");
    const sig = { ...A.VISTA_LECTOR_VACIA, noche: { noche: 3, dia: new Date("2026-12-17T00:00:00Z"), leidas: 0, total: 50 } };
    const r2 = A.alVigilarLectura(r0.estado, lec, new Date(ahora.getTime() + D), [], sig);
    if (!r2.avisos.some((a) => a.clave === "noche" && /Lleva 2 días/.test(a.texto))) F("§3c la segunda noche seguida sin correr no repite con los días");
    const sigOk = { ...sig, noche: { ...sig.noche, leidas: 50 } };
    const r3 = A.alVigilarLectura(r2.estado, lec, new Date(ahora.getTime() + D + H), [], sigOk);
    if (!r3.avisos.some((a) => a.clave === "noche-resuelto" && a.resuelto)) F("§3c una noche completa no manda el «resuelto»");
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
    const iG = cuerpo.indexOf("await guardarEstadoAlertasLectura(sb, despues)"), iA = cuerpo.indexOf("await avisar(sb, a.nombre, { clave: a.clave, texto: a.texto }, a.resuelto ? { resuelto: true } : {})");
    if (iG < 0 || iA < 0 || iG > iA) F("§5 el servidor avisa antes de guardar el estado (repetiría el correo cada 6 horas)");
    if (!/const r = alVigilarLectura\(e, ultima, ahora, grupos, lector\);/.test(srv) || !/const ultima = await leerUltimaLectura\(sb\);/.test(srv)) F("§5 la vigilancia no decide con la última lectura de la base");
    if (!/const lector = await leerVistaLector\(sb, ahora\);/.test(srv) || !/from\("lecturas_lector"\)\.select\("inicio, estado, control"\)\.eq\("seco", false\)\.order\("inicio", \{ ascending: false \}\)/.test(srv) || !/fusible: fusibleVigente\(fusible, ahora\)/.test(srv) || !/apagado: apagado\(interruptor\)/.test(srv)) F("§5 la vigilancia no lee la vista del lector (última corrida, fusible, interruptor)");
    if (!/\.select\("fin"\)\.eq\("seco", false\)\.eq\("estado", "ok"\)\.gt\("paginas", 0\)/.test(srv)) F("§5 una corrida en seco cuenta como escritura del lector");
    if (!/\.gte\("ultima_lectura", aRevisar\.dia\.toISOString\(\)\)\.lt\("ultima_lectura", hasta\.toISOString\(\)\)/.test(srv)) F("§5 la noche no se cuenta con las rutas leídas ese día");
    const res = sinComentarios(leer("src/lib/cron-resultado.ts"));
    if (!/const \{ resuelto, \.\.\.resto \} = extra;\n\s*await guardarMetrica\([^\n]*\n\s*await correoDeAlertas\.enviar\(\{ cron: nombre, problema: a\.texto, detalle: detalleDe\(resto\), \.\.\.\(resuelto === true \? \{ resuelto: true \} : \{\}\) \}\);/.test(res)) F("§5 avisar no pasa el «resuelto» al correo");
    const cor = sinComentarios(leer("src/lib/email/correos.ts"));
    if (!/if \(p\.resuelto\) \{\n\s*return \{\n\s*subject: `Resuelto: \$\{p\.cron\}`/.test(cor)) F("§5 el correo de «resuelto» sale con el asunto de una falla");
    if (!/const grupos = await leerGruposLectura\(sb\);/.test(srv) || !/leerValorConfig\(sb, CLAVE_GRUPOS_LEIDOS\)/.test(srv)) F("§5 la vigilancia no lee las fechas por grupo del lector");
  }

  if (fallas.length) {
    console.log(`  ✗ ALERTAS-LECTURA · ${fallas.length} falla(s):`);
    for (const f of fallas) console.log(`    · ${f}`);
  } else console.log("  ✓ ALERTAS-LECTURA · la repetición, el lector detenido, la falta de escritura, la salida a los 21 días, el grupo atrasado, la noche, la salud y el cableado");
  return { hard: fallas.length };
}

if (process.argv[1] && /alertas-lectura-catch-test/.test(process.argv[1])) {
  runAlertasLecturaTier().then((r) => process.exit(r.hard ? 1 : 0));
}
