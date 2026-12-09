// ─────────────────────────────────────────────────────────────────────────────
// TIER FRANCO-DEPTO · §17 F (Franco recuerda entre visitas) y §18 LAS DOS PUERTAS EN LA COMPARACIÓN (08-dic-2026, encargo de Fabrizio
// tras el rediseño). Corre dentro de franco-depto-catch-test.ts (el QUICK). Puro y estático: no escribe en la base ni llama al modelo.
//  §17 · ningún texto escrito por la persona entra a la base sin pasar por sinDatos, tampoco dentro de los jsonb (en rojo con un correo,
//        un RUT y un teléfono escritos en el chat); el recuerdo lo anota el código y la frase de retomar sale de él (nunca el modelo); se
//        retoma pasadas 6 horas; adoptar al entrar a la cuenta y vencer una vez al día.
//  §18 · un depto sin abrir trae las dos puertas de la lámina 13e: «Ver ese depto» con lo que cuesta abrirlo e «Invertir con Franco» con
//        «Sin costo · firmas la orden», lado a lado.
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { GOLDEN_SEEDS, GOLDEN_UF, GOLDEN_ASOF } from "./seeds";
import { recomputeResultsForLegacy } from "../../../src/lib/analysis/recompute-results-for-legacy";
import { deptoDelInforme, type DeptoAbierto, type TarjetaPublica } from "../../../src/lib/franco-conversa/depto/depto-abierto";
import { motorDelInforme } from "../../../src/lib/franco-conversa/depto/motor-sim";
import { aplicarPedido, simVacia } from "../../../src/lib/franco-conversa/depto/simular";
import { claveSaludo, decidirEnDepto, puertasTarjeta, type CtxDepto } from "../../../src/lib/franco-conversa/depto/responder";
import { estadoInicial, type EstadoConversacion, type Evento } from "../../../src/lib/franco-conversa/base/estado";
import { armarRespuesta, type MensajeFranco } from "../../../src/lib/franco-conversa/base/conversar";
import { debeRetomar, filasDelTurno, fraseRetomarDepto, fraseRetomarMapa, limpio, recuerdoTras, RETOMAR_COPY, type Recuerdo } from "../../../src/lib/franco-conversa/memoria/recuerdo";
import { HORAS_RETOMAR } from "../../../src/lib/franco-conversa/memoria/constantes";
import { guardadoDeServidor, pideMemoria, type MemoriaServidor } from "../../../src/lib/franco-conversa/memoria/pantalla";
import { INVERTIR_CON_FRANCO, NOTA_INVERTIR, notaVer } from "../../../src/lib/franco-conversa/base/puertas";
import { CMP_COPY } from "../../../src/lib/franco-conversa/depto/comparar";
import type { AnalisisInput, FullAnalysisResult } from "../../../src/lib/types";

const leer = (p: string) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");
const sinComentarios = (s: string) => s.replace(/\/\*[^]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
/** Un correo, un RUT y un teléfono: lo que nunca puede llegar a la base. */
const CORREO = /[\w.+-]+@[\w-]+(\.[\w-]+)+/, RUT = /\b\d{1,2}\.?\d{3}\.?\d{3}-[\dkK]\b/, FONO = /(\+?56[\s-]?)?\b9[\s-]?\d{4}[\s-]?\d{4}\b/;
const conDato = (x: unknown) => { const j = JSON.stringify(x); return CORREO.test(j) || RUT.test(j) || FONO.test(j); };

export async function runFrancoDeptoP5(F: (m: string) => void): Promise<void> {
  const AVISO = "11111111-2222-4333-8444-555555555555", ANALISIS = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
  const s0 = GOLDEN_SEEDS[0];
  const in0 = s0.input as AnalisisInput;
  const r0 = recomputeResultsForLegacy(in0, GOLDEN_UF, s0.mediana as never, GOLDEN_ASOF) as FullAnalysisResult;
  const args = { analisisId: ANALISIS, avisoId: AVISO, lugar: "Ñuñoa", conCalle: false, loQueVe: [], firmado: false, invertir: "/invierte/contacto" };
  const d0: DeptoAbierto = { ...deptoDelInforme({ ...args, results: r0, input: in0, veredicto: (r0.veredicto ?? "COMPRAR") as never }), comuna: "Ñuñoa" };
  const motor0 = motorDelInforme({ input: in0, results: r0, ufFrozen: GOLDEN_UF, medianaComuna: s0.mediana, asOf: GOLDEN_ASOF, args });
  const nuevo = () => estadoInicial({ cuenta: true });
  const k0 = claveSaludo(d0);

  // ── §17.1 LA LIMPIEZA: un correo, un RUT y un teléfono escritos en el chat no llegan a la base, en ningún campo ──
  {
    const escrito = "Escríbeme a juan.perez@gmail.com, mi rut es 12.345.678-9 y mi fono +56 9 8765 4321";
    const ev: Evento = { tipo: "dice", texto: escrito };
    const estado: EstadoConversacion = { ...nuevo(), dichos: [escrito], opciones: [{ id: "x", texto: escrito }], preguntadas: [escrito] };
    const salida = { mensajes: [{ tipo: "texto", texto: `Anoté ${escrito}` } as MensajeFranco], opciones: [{ id: "y", texto: escrito }], sugerencias: [escrito], campo: null, enlaces: [{ texto: escrito }], enDepto: null, nada: false };
    const recuerdo: Recuerdo = { v: 1, mapa: { lugar: escrito, tope: 3200 }, deptos: { [k0]: { que: "cmp", nombre: escrito } } };
    const filas = filasDelTurno({ n: 1, ev, opcionesAntes: estado.opciones, estado, salida, clasificacion: { texto: escrito, partes: [escrito] }, recuerdo, modelo: false, costoUSD: 0, ms: 10 });
    if (conDato(filas)) F("17.1 · un correo, un RUT o un teléfono escrito en el chat llega a la base (evento, texto, clasificación, estado, decisión o recuerdo)");
    if (!JSON.stringify(filas).includes("[dato]")) F("17.1 · la limpieza no deja la marca [dato] donde estaba el dato");
    if (filas.turnos.length !== 2 || filas.turnos[0].quien !== "persona" || filas.turnos[1].quien !== "franco") F("17.1 · el turno no guarda a la persona y a Franco");
    // Las filas van en UNA inserción: supabase-js manda NULL en la columna que falta en una fila. Mismas columnas en las dos, y toda
    // columna not null de la migración (sin default que la cubra al omitirla) con valor en cada fila. Lo cazó la base de verdad el
    // 08-dic-2026: el turno de la persona sin `modelo` hacía fallar la inserción entera.
    {
      const mig = leer("supabase/migrations/20261208_franco_conversaciones_y_turnos.sql");
      const cuerpoT = /create table if not exists public\.franco_turnos \(([^]*?)\r?\n\);/.exec(mig)?.[1] ?? "";
      const notNull = cuerpoT.split(/\r?\n/).map((l) => /^\s*([a-z_]+)\s+[^-]*\bnot null\b/.exec(l)?.[1]).filter((c): c is string => !!c && !["id", "conversacion_id", "creado_at"].includes(c));
      if (notNull.length < 5) F(`17.1 · no se pudieron leer las columnas not null de franco_turnos (${notNull.join(", ")}): la prueba no mediría`);
      const claves = filas.turnos.map((t) => Object.keys(t).sort().join(","));
      if (new Set(claves).size !== 1) F(`17.1 · las filas del turno no llevan las mismas columnas (supabase-js manda NULL en la que falta): ${claves.join(" | ")}`);
      for (const t of filas.turnos) for (const c of notNull) if (t[c] === null || t[c] === undefined) F(`17.1 · la fila de «${String(t.quien)}» deja en NULL «${c}», que es not null en la base`);
    }
    if (!conDato({ escrito })) F("17.1 · el detector de datos no ve el correo, el RUT o el teléfono (la prueba no mediría)");
    if (limpio(42) !== 42 || limpio(null) !== null || (limpio({ a: [1, "x"] }) as { a: unknown[] }).a[0] !== 1) F("17.1 · la limpieza toca lo que no es texto");
    // Lo que se escribe en la base sale SOLO de filasDelTurno (la limpieza): ni el evento, ni el estado, ni la salida crudos.
    const srv = sinComentarios(leer("src/lib/franco-conversa/memoria/memoria-servidor.ts"));
    const cuerpo = /export async function guardarTurno[^]*?\n\}\n/.exec(srv)?.[0] ?? "";
    // ⚠ ACTA (08-dic-2026): ante el choque de dos turnos seguidos, las filas se rearman con el n nuevo (`let filas`, dos llamadas);
    // la regla sigue siendo que TODA fila sale de filasDelTurno sobre p.datos. El choque mismo lo prueba §20 (franco-depto-p6.ts).
    const llamadas = cuerpo.match(/filasDelTurno\([^)]*\)/g) ?? [];
    if (!/let filas = filasDelTurno\(\{ \.\.\.p\.datos, n: n0 \}\);/.test(cuerpo) || llamadas.some((x) => x !== "filasDelTurno({ ...p.datos, n: n0 })")) F("17.1 · guardarTurno no arma las filas con filasDelTurno");
    if (!/\.from\("franco_turnos"\)\.insert\(filas\.turnos\.map\(/.test(cuerpo)) F("17.1 · los turnos no se escriben desde las filas limpias");
    if ((cuerpo.match(/\.\.\.filas\.conversacion/g) ?? []).length !== 2) F("17.1 · la conversación no se escribe desde las filas limpias (alta y actualización)");
    if (/p\.datos\.(ev|estado|salida|recuerdo|clasificacion)/.test(cuerpo)) F("17.1 · guardarTurno escribe algo crudo de p.datos, sin pasar por la limpieza");
    // La ruta: cada respuesta se guarda por `listo`, y la frase escrita ya llega filtrada.
    const ruta = sinComentarios(leer("src/app/api/asesoria/conversar/route.ts"));
    if (/return NextResponse\.json\((?!\{ error|body\))/.test(ruta)) F("17.1 · alguna respuesta de conversar sale sin pasar por `listo` (no se guarda)");
    // El guardado va como sentencia propia, al empezar su línea (la mutación «if (false) await guardarTurno(…)» lo dejaba verde).
    if (!/const listo = \(body: RespuestaConversar\) => \{\s*waitUntil\(\(async \(\) => \{[^]*?\n[ \t]*await guardarTurno\(admin, \{[^]*?\n[ \t]*\}\)\(\)\);\n[ \t]*return NextResponse\.json\(body\);/.test(ruta)) F("17.1 · `listo` no guarda el turno");
    if (!/if \(ev\.tipo === "dice"\) ev\.texto = sinDatos\(ev\.texto\);/.test(ruta)) F("17.1 · la frase escrita no pasa por sinDatos al entrar");
  }

  // ── §17.2 EL RECUERDO LO ANOTA EL CÓDIGO; LA FRASE SALE DE ÉL ──
  {
    const depto = { clave: k0, claveEstado: d0.clave, nombre: "Ñuñoa", veredicto: "COMPRAR" };
    const e = nuevo();
    const sim = recuerdoTras({ v: 1 }, { estado: { ...e, simDepto: { clave: d0.clave, cambios: { pie: { uf: 900, forma: "uf" } }, frases: {}, orden: ["pie"] } }, ev: { tipo: "dice", texto: "¿y si pongo UF 900 de pie?" },
      mensajes: [{ tipo: "simulacion", titulo: "x", filas: [], chip: null, texto: "y" }], depto });
    if (fraseRetomarDepto(sim.deptos?.[k0]) !== "La última vez vimos este depto con UF 900 de pie. ¿Seguimos desde ahí?") F(`17.2 · tras simular, la frase de retomar no dice la simulación («${fraseRetomarDepto(sim.deptos?.[k0])}»)`);
    // PUNTO 10 (detalles de F, 08-dic-2026): si el pie se dijo en pesos, la frase lo dice en pesos, con el redondeo de la simulación.
    const simP = recuerdoTras({ v: 1 }, { estado: { ...e, simDepto: { clave: d0.clave, cambios: { pie: { uf: 250, forma: "pesos", clp: 9_850_000 } }, frases: {}, orden: ["pie"] } }, ev: { tipo: "dice", texto: "¿y si pongo 9.850.000 de pie?" },
      mensajes: [{ tipo: "simulacion", titulo: "x", filas: [], chip: null, texto: "y" }], depto });
    if (fraseRetomarDepto(simP.deptos?.[k0]) !== "La última vez vimos este depto con $9.850.000 de pie. ¿Seguimos desde ahí?") F(`17.2 · el pie en pesos vuelve en UF en la frase de retomar («${fraseRetomarDepto(simP.deptos?.[k0])}»)`);
    // Y el estado lo guarda al simular: el monto en pesos de la tarjeta, no el que tecleó sin redondear.
    {
      const valor = 9_849_700, esperado = Math.round(valor / 1000) * 1000;
      const s1 = aplicarPedido(simVacia(d0.clave), { k: "pie", modo: "total", valor, forma: "pesos" }, motor0);
      const pie = s1.cambios.pie as { forma: string; clp?: number } | undefined;
      if (pie?.forma !== "pesos" || pie.clp !== esperado) F(`17.2 · al simular el pie en pesos no se guarda el monto de la tarjeta (${JSON.stringify(pie)})`);
    }
    const cmp = recuerdoTras(sim, { estado: e, ev: { tipo: "dice", texto: "compáralo" }, mensajes: [{ tipo: "comparacion", titulo: "x", columnas: ["Este", "El de Manuel Montt"], filas: [], texto: "z" }], depto });
    if (fraseRetomarDepto(cmp.deptos?.[k0]) !== "La última vez lo comparamos con el de Manuel Montt. ¿Seguimos desde ahí?") F("17.2 · tras comparar, la frase de retomar no dice con cuál");
    const tema = recuerdoTras(cmp, { estado: e, ev: { tipo: "dice", texto: "¿Por qué dice eso?" }, mensajes: [{ tipo: "texto", texto: "Porque…" }], depto, tema: "porque" });
    if (fraseRetomarDepto(tema.deptos?.[k0]) !== "La última vez te conté por qué dice Comprar. ¿Seguimos desde ahí?") F(`17.2 · tras un tema, la frase no lo dice («${fraseRetomarDepto(tema.deptos?.[k0])}»)`);
    // Lo que contestó el modelo no se recuerda como tema (el recuerdo es del código).
    const duda = recuerdoTras({ v: 1 }, { estado: e, ev: { tipo: "dice", texto: "¿cuál es su mayor riesgo, en tu opinión?" }, mensajes: [{ tipo: "texto", texto: "x", duda: true }], depto, tema: "riesgo" });
    if (duda.deptos?.[k0]) F("17.2 · una respuesta del modelo queda en el recuerdo");
    // El mapa: el tope y la zona; si lo último fue en un depto, ese depto.
    const mapa = recuerdoTras({ v: 1 }, { estado: { ...e, tope: { tipo: "estimado", uf: 3200, limita: "pie", plazo: 30, supuestos: [] }, mirando: { ...e.mirando, lugar: { tipo: "comuna", nombre: "Ñuñoa", lat: 0, lng: 0 } } }, ev: { tipo: "toca", id: "x" }, mensajes: [{ tipo: "texto", texto: "ok" }], depto: null });
    if (fraseRetomarMapa(mapa.mapa)?.texto !== "La última vez vimos que puedes comprar hasta UF 3.200, buscando en Ñuñoa. ¿Seguimos desde ahí?") F(`17.2 · la frase del mapa no dice el tope y la zona («${fraseRetomarMapa(mapa.mapa)?.texto}»)`);
    const trasDepto = recuerdoTras(mapa, { estado: e, ev: { tipo: "en_depto" }, mensajes: [{ tipo: "texto", texto: "hola" }], depto });
    const fm = fraseRetomarMapa(trasDepto.mapa);
    if (fm?.texto !== "La última vez conversamos de un depto en Ñuñoa. ¿Seguimos desde ahí?" || fm.depto !== d0.clave) F("17.2 · tras un depto, la frase del mapa no vuelve a él");
    if (fraseRetomarMapa({}) !== null || fraseRetomarDepto(null) !== null) F("17.2 · sin recuerdo, Franco inventa una frase");
    // La frase se arma con las piezas de RETOMAR_COPY: ningún texto del modelo entra.
    const rec = sinComentarios(leer("src/lib/franco-conversa/memoria/recuerdo.ts"));
    if (/anthropic|contestarDuda|leerFrase/i.test(rec)) F("17.2 · el recuerdo o la frase de retomar usan el modelo");
    if (!RETOMAR_COPY.seguimos) F("17.2 · falta «¿Seguimos desde ahí?»");
  }

  // ── §17.3 SE RETOMA PASADAS 6 HORAS, EN LA BIENVENIDA DEL DEPTO Y AL VOLVER AL MAPA ──
  {
    const ahora = Date.parse("2026-12-09T12:00:00Z");
    if (!debeRetomar(new Date(ahora - (HORAS_RETOMAR + 1) * 3_600_000).toISOString(), ahora)) F("17.3 · a las 7 horas no retoma");
    if (debeRetomar(new Date(ahora - (HORAS_RETOMAR - 1) * 3_600_000).toISOString(), ahora)) F("17.3 · a las 5 horas ya retoma");
    if (debeRetomar(null, ahora)) F("17.3 · sin conversación, retoma");
    const ctx: CtxDepto = { depto: d0, motor: motor0, retomar: { que: "tema", tema: "mes", veredicto: d0.veredicto } };
    const saludado = { ...nuevo(), deptosSaludados: [k0] };
    const r = decidirEnDepto(saludado, { tipo: "en_depto" }, ctx);
    const txt = armarRespuesta({ estado: r.estado, decision: r.decision, duda: () => "", puntoMuertoS: 40 }).mensajes.map((m) => m.texto).join(" ");
    if (txt !== "La última vez te conté cuánto te queda al mes. ¿Seguimos desde ahí?") F(`17.3 · al volver otro día a un depto ya saludado, la bienvenida no retoma («${txt}»)`);
    if (!r.decision.sugerencias?.length) F("17.3 · la frase de retomar queda sin sugerencias para seguir");
    const sinVolver = decidirEnDepto(saludado, { tipo: "en_depto" }, { depto: d0, motor: motor0 });
    if (armarRespuesta({ estado: sinVolver.estado, decision: sinVolver.decision, duda: () => "", puntoMuertoS: 40 }).mensajes.length) F("17.3 · sin recuerdo, un depto ya saludado dice algo al abrirse");
    const ruta = sinComentarios(leer("src/app/api/asesoria/conversar/route.ts"));
    if (!/const retomar = conv && depto\.tipo === "abierto" && debeRetomar\(conv\.actualizadaAt\) \? conv\.recuerdo\.deptos\?\.\[claveSaludo\(depto\)\] \?\? null : null;/.test(ruta) || !/pedidos: lecturaSim\?\.pedidos \?\? null, otro, retomar \}\);/.test(ruta)) F("17.3 · la ruta no pasa el recuerdo del depto a la bienvenida pasadas 6 horas");
    const get = sinComentarios(leer("src/app/api/asesoria/conversacion/route.ts"));
    // ⚠ ACTA (08-dic-2026, Franco te lleva y te trae): cada lugar tiene su conversación; la del mapa retoma con la más nueva de la persona
    // (si habló último en un depto, la frase lo dice). La regla —pasadas 6 horas, solo en el mapa— es la misma.
    if (!/const retomar = lugar\.origen === "mapa" && debeRetomar\(masNueva\?\.actualizadaAt \?\? conv\.actualizadaAt\) \? fraseRetomarMapa\(rm\) : null;/.test(get)) F("17.3 · la carga del mapa no trae la frase de retomar pasadas 6 horas");
    if (!/if \(!acceso\.habilitada \|\| !acceso\.prueba\) return NextResponse\.json\(\{ error: "no-existe" \}, \{ status: 404 \}\);/.test(get)) F("17.3 · la conversación guardada se entrega fuera de los dispositivos habilitados");
  }

  // ── §17.4 LA PANTALLA RECARGA DEL SERVIDOR (sin copia o con una de más de 6 horas) ──
  {
    const ahora = Date.now();
    const vacio = { estado: null, hilo: [], opciones: [], campo: null, esperaMapa: false, puntoMuertoS: 40, contacto: false, sugerencias: [] };
    if (!pideMemoria(vacio, ahora)) F("17.4 · sin copia en la pestaña, no pide la conversación guardada");
    if (pideMemoria({ ...vacio, estado: nuevo(), at: ahora - 60_000 }, ahora)) F("17.4 · con una copia reciente, igual la pide");
    if (!pideMemoria({ ...vacio, estado: nuevo(), at: ahora - (HORAS_RETOMAR + 1) * 3_600_000 }, ahora)) F("17.4 · con una copia de otro día, no la pide");
    const est = { ...nuevo(), vueltaDepto: { clave: d0.clave, nombre: "Ñuñoa", simulado: false } };
    const m: MemoriaServidor = {
      conversacion: { at: new Date(ahora - 8 * 3_600_000).toISOString(), estado: est, turnos: [
        { quien: "persona", texto: "Hola", salida: null },
        { quien: "franco", texto: "Hola, te ayudo", salida: { mensajes: [{ tipo: "texto", texto: "Hola, te ayudo" }], opciones: [{ id: "a", texto: "A" }], sugerencias: [], campo: null, enlaces: [], enDepto: d0.clave, nada: false } },
      ] },
      retomar: { texto: "La última vez conversamos de un depto en Ñuñoa. ¿Seguimos desde ahí?", depto: d0.clave },
    };
    const g = guardadoDeServidor(vacio, m);
    const textos = g.hilo.map((x) => (x.quien === "franco" ? x.m.texto : x.texto));
    if (textos.join(" | ") !== "Hola | Hola, te ayudo | La última vez conversamos de un depto en Ñuñoa. ¿Seguimos desde ahí?") F(`17.4 · el hilo recargado no trae los turnos y la frase al final («${textos.join(" | ")}»)`);
    if (g.opciones[0]?.id !== "volver_depto" || !g.estado?.vueltaDepto?.dicha || g.enDepto !== null) F("17.4 · tras la frase del depto, falta «Volver a él» o la vuelta queda por decir otra vez");
    const local = { ...vacio, estado: nuevo(), hilo: [{ id: 1, quien: "yo" as const, texto: "Mío" }], at: ahora };
    if (guardadoDeServidor(local, { ...m, retomar: null }).hilo[0]?.quien !== "yo" || guardadoDeServidor(local, { ...m, retomar: null }).hilo.length !== 1) F("17.4 · una copia de la pestaña más nueva que la del servidor se pisa");
    if (guardadoDeServidor(vacio, null) !== vacio) F("17.4 · sin respuesta del servidor, la pantalla no sigue con lo que tenía");
  }

  // ── §17.5 ADOPTAR AL ENTRAR A LA CUENTA Y VENCER UNA VEZ AL DÍA ──
  {
    for (const [f, quien] of [["src/app/api/analisis/claim/route.ts", "el inicio de sesión y el alta en el navegador"], ["src/app/auth/callback/route.ts", "Google y el enlace del correo"], ["src/lib/deptos/alta-servidor.ts", "el alta de /deptos y /explorar"]] as const) {
      if (!/adoptarConversacion\(/.test(sinComentarios(leer(f)))) F(`17.5 · ${quien} no pasa la conversación del dispositivo a la cuenta`);
    }
    const srv = sinComentarios(leer("src/lib/franco-conversa/memoria/memoria-servidor.ts"));
    if (!/admin\.rpc\("franco_conversaciones_adoptar", \{ p_user: userId, p_disp: disp \}\)/.test(srv)) F("17.5 · adoptar no llama a la función SQL");
    if (!/if \(q\.userId && filas\.some\(\(f\) => f\.user_id == null\)\) await adoptarConversacion\(admin, q\.userId, q\.disp\);/.test(srv)) F("17.5 · la primera lectura con sesión no adopta la del dispositivo (red del inicio de sesión)");
    const vj = JSON.parse(leer("vercel.json")) as { crons: Array<{ path: string; schedule: string }> };
    const cron = vj.crons.find((c) => c.path === "/api/cron/franco-vencer");
    if (!cron || !/^\d+ \d+ \* \* \*$/.test(cron.schedule)) F("17.5 · franco-vencer no está programado una vez al día en vercel.json");
    if (!/admin\.rpc\("franco_conversaciones_vencer"\)/.test(srv) || !/vencerConversaciones\(admin\)/.test(leer("src/app/api/cron/franco-vencer/route.ts"))) F("17.5 · el cron no llama a franco_conversaciones_vencer");
    if (!/nombre: "franco-vencer"/.test(leer("src/lib/cron-heartbeat.ts"))) F("17.5 · franco-vencer no está en el panel de los crons");
    const mig = leer("supabase/migrations/20261208_franco_conversaciones_y_turnos.sql");
    if (!/where actualizada_at < now\(\) - interval '90 days' and revision is null and prueba_id is null;/.test(mig)) F("17.5 · los 90 días no se cuentan desde el último turno");
    if (!/revoke all on public\.franco_turnos from anon, authenticated;/.test(mig) || !/alter table public\.franco_turnos enable row level security;/.test(mig)) F("17.5 · la migración no deja los turnos solo para el servidor");
  }

  // ── §18 LAS DOS PUERTAS EN LA COMPARACIÓN CON UN DEPTO SIN ABRIR (lámina 13e) ──
  {
    const t: TarjetaPublica = { tipo: "publica", clave: `aviso:${AVISO}`, comuna: "Providencia", dormitorios: 1, m2: 40, precioUF: 2640 };
    const dos = puertasTarjeta({ ...t, notaVer: notaVer({ cuenta: true, creditos: 3 }), invertir: "/invierte/x?desde=explorar" });
    if (dos.length !== 2 || dos[0].texto !== CMP_COPY.verEse || dos[0].nota !== "1 crédito · te quedan 3" || dos[1].tipo !== "invertir" || dos[1].texto !== INVERTIR_CON_FRANCO || dos[1].nota !== NOTA_INVERTIR) F(`18 · un depto sin abrir no trae las dos puertas con sus rótulos (${JSON.stringify(dos)})`);
    const una = puertasTarjeta({ ...t, notaVer: "1 crédito", invertir: null });
    if (una.length !== 1 || una[0].tipo !== "otro") F("18 · sin acceso a invertir, igual ofrece «Invertir con Franco»");
    // Por el responder: comparar con uno sin abrir trae las dos puertas bajo «Del otro te muestro lo que se ve en el mapa».
    const ctx: CtxDepto = { depto: d0, motor: motor0, otro: { tipo: "uno", depto: { ...t, notaVer: "1 crédito · te quedan 3", invertir: "/invierte/x?desde=explorar" } } };
    const r = decidirEnDepto(nuevo(), { tipo: "dice", texto: "compáralo con el de Providencia" }, ctx);
    if (r.enlaces.map((e) => e.tipo).join(",") !== "otro,invertir") F(`18 · la comparación con uno sin abrir no trae «Ver ese depto» e «Invertir con Franco» (${r.enlaces.map((e) => e.texto).join(" · ")})`);
    // La ruta: la tarjeta pública lleva la nota de créditos y la puerta de invertir solo con acceso, en el mapa y sin firmar.
    const ruta = sinComentarios(leer("src/app/api/asesoria/conversar/route.ts"));
    if (!/invertir: conAcceso && enMapa && !yaEn \? urlContacto\(aviso, "explorar"\) : null/.test(ruta) || !/notaVer: notaVer\(\{ cuenta: !!user, creditos \}\)/.test(ruta)) F("18 · la ruta no arma las dos puertas (créditos, acceso, en el mapa y sin firmar)");
    if (!/depto: o\.tipo === "publica" \? await puertasDe\(o\) : o/.test(ruta)) F("18 · el otro depto sin abrir no pasa por las dos puertas");
    // La barra: lado a lado, la primera llena, cada una con su rótulo debajo; botones de 48 px.
    const barra = sinComentarios(leer("src/components/franco/BarraDepto.tsx"));
    if (!/const dosPuertas = enlacesVisibles\.length === 2 && enlacesVisibles\[0\]\.tipo === "otro" && enlacesVisibles\[1\]\.tipo === "invertir";/.test(barra) || !/\{dosPuertas \? \(/.test(barra)) F("18 · la barra no dibuja las dos puertas juntas");
    if (!/className=\{e\.tipo === "otro" \? "fd-puerta-boton fd-puerta-llena" : "fd-puerta-boton"\}/.test(barra) || !/\{e\.nota && <small data-franco-depto=\{`rotulo-\$\{e\.tipo\}`\}>\{e\.nota\}<\/small>\}/.test(barra)) F("18 · las puertas no siguen la lámina (la primera llena, el rótulo debajo)");
    const css = leer("src/components/franco/barra-depto.css");
    if (!/\.fd-puertas \{ display: flex; gap: 8px; \}/.test(css) || !/\.fd-puerta-boton \{[^}]*min-height: 48px;/.test(css) || !/\.fd-puerta \+ \.fd-puerta \{ flex: 1\.25; \}/.test(css)) F("18 · el CSS de las dos puertas no las pone lado a lado con botones de 48 px");
  }
}
