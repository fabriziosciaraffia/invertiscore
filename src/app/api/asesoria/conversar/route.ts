import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { captureApiError } from "@/lib/observabilidad";
import { huellaDeRequest } from "@/lib/regalo-alta-servidor";
import { accesoAsesoriaDe } from "@/lib/asesoria/acceso-servidor";
import { sesionAsesoria } from "@/lib/asesoria/servidor";
import { CRITERIO_MD } from "@/lib/franco-conversa/criterio-md";
import { sinDatos } from "@/lib/franco-conversa/prompt";
import { lineaPreciosVigentes } from "@/lib/franco-conversa/precios";
import { anotarPregunta, topeCosto, topePreguntas } from "@/lib/franco-conversa/topes-servidor";
import { decidir, type Ctx } from "@/lib/franco-conversa/base/decidir";
import { armarRespuesta, creditosDe, despuesDeLaDuda, estadoValido, eventoValido, mensajesDe, type RespuestaConversar } from "@/lib/franco-conversa/base/conversar";
import { ctxConversacion } from "@/lib/franco-conversa/conversar-servidor";
import { DUDA_ERROR, DUDA_TOPE, fraseDeEntendido, LIMITE_DUDA_MS, perfilSabido, variableDuda } from "@/lib/franco-conversa/base/prompt-duda";
import { contestarDuda } from "@/lib/franco-conversa/turno-duda";
import { soloSinRespuesta } from "@/lib/franco-conversa/base/sin-respuesta";
import { leerFrase, type Lectura } from "@/lib/franco-conversa/lector";
import { esSugerencia } from "@/lib/franco-conversa/base/sugerencias";
import { waitUntil } from "@vercel/functions";
import { huellaPerfil, perfilDeConversacion, sembrarDesdeFila } from "@/lib/franco-conversa/base/perfil-guardado";
import { lineasComparacion, planComparar, quietoTrasComparar, respuestaComparar } from "@/lib/franco-conversa/base/comparar-mapa-charla";
import { codigosEnTexto } from "@/lib/explorar/codigo";
import { codigosDeAvisos, resolverCodigos } from "@/lib/explorar/codigo-servidor";
import { respuestaCodigo } from "@/lib/franco-conversa/base/codigos-charla";
import { avisosCargables, columnasDelServidor, pantallaCmpValida } from "@/lib/franco-conversa/comparar-mapa-servidor";
import { PLAZO_POR_DEFECTO, tasaElegidaDe } from "@/lib/deptos/estandar";
import { flujosDelUniverso, PIE_PLAZO_PERFIL, universoConFlujos } from "@/lib/regla-comprar/tasa-servidor";
import { ctxConTasa } from "@/lib/regla-comprar/tasa";
import { esRecalculoEnEspera } from "@/lib/explorar/turnos-recalculo";
import type { PlazoMascara } from "@/lib/asesoria/aporte";
import type { DeptoCmpMapa } from "@/lib/explorar/comparar-mapa";
import { guardarPerfilConversacion } from "@/lib/franco-conversa/perfil-servidor";
import type { EstadoConversacion, Evento } from "@/lib/franco-conversa/base/estado";
import { refDeptoValida, type RefDepto } from "@/lib/franco-conversa/depto/depto-abierto";
import { datosDelDepto } from "@/lib/franco-conversa/depto/datos-servidor";
import { claveSaludo, decidirEnDepto, SIN_DEPTO, sinRespuestaDuda, temaDepto, vaAlLectorSim, vueltaDe, type CtxDepto } from "@/lib/franco-conversa/depto/responder";
import type { MotorSim } from "@/lib/franco-conversa/depto/simular";
import { leerSimulacion, type LecturaSim } from "@/lib/franco-conversa/depto/lector-sim";
import { perfilTopeDeFila } from "@/lib/franco-conversa/base/perfil-guardado";
import { perfilTope } from "@/lib/franco-conversa/base/decidir";
import { getAvailableCredits } from "@/lib/credits-grant";
import { notaVer } from "@/lib/franco-conversa/base/puertas";
import { elegirOtro, etiquetaOtro, nombraOtro, parecidosDelMapa, pideParecidos, refiereAlPar, tarjetaParecido, type CandidatoOtro } from "@/lib/franco-conversa/depto/comparar";
import { candidatosOtro } from "@/lib/franco-conversa/depto/otro-servidor";
import { metroCercano } from "@/lib/explorar/lugar";
import { capRatePct } from "@/lib/explorar/explorar";
import { leerConversacion, guardarTurno, lugarDeClave, MAPA, type ConversacionGuardada, type Lugar, type Quien } from "@/lib/franco-conversa/memoria/memoria-servidor";
import { debeRetomar, recuerdoTras } from "@/lib/franco-conversa/memoria/recuerdo";
import { esVerificado, type DeptoVerificado } from "@/lib/franco-conversa/depto/verificado";
import { controlesDudaDepto, DECISION_TUYA, DUDA_DEPTO_ERROR, DUDA_DEPTO_TOPE, pideDecidir, REGLAS_DUDA_DEPTO, sensibilidadDe, variableDudaDepto } from "@/lib/franco-conversa/depto/prompt-duda-depto";
import { rindeComunas } from "@/lib/franco-conversa/herramienta-comuna";
import { reglaEncendida } from "@/lib/regla-comprar/interruptor";

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/asesoria/conversar (base de la conversación, parte 2, 03-dic-2026). La conversación con Franco en la asesoría: SOLO para los
// dispositivos habilitados en /admin/asesoria (`acceso.prueba`); para los demás, 404, igual que /api/asesoria/preguntar.
// Recibe {estado, evento}; corre `decidir` (el código elige el paso) y devuelve el estado nuevo, los mensajes ya escritos, las opciones, el
// campo, las acciones del mapa y los segundos del punto muerto. El modelo se llama SOLO si la decisión trae una duda: la contesta y, si la
// frase traía un dato que el código no leyó, el código vuelve a decidir con ese dato. Topes: los de las preguntas y US$ 0,50 al día por
// dispositivo para el modelo; los demás eventos, en memoria. F (08-dic-2026): cada turno se guarda (franco_conversaciones y
// franco_turnos), ya filtrado por sinDatos, y la fila de costo de cada duda sigue como antes.
// EL LECTOR (05-dic-2026, encargo de Fabrizio): toda frase ESCRITA (no los toques ni el monto del campo guiado) la lee primero Haiku y el
// código decide con su ficha; si el modelo falla, tarda más de 1,8 s o el dispositivo ya gastó su tope del día, leen las reglas. Su costo
// se anota en `franco_preguntas` (paso «lector», que no cuenta como pregunta) y suma al tope de US$ 0,50 por dispositivo.
// ─────────────────────────────────────────────────────────────────────────────
export const maxDuration = 30;

const MAX_BYTES = 32_000;
const EVENTOS_POR_HORA = 400;
const eventos = new Map<string, number[]>();
function pasaEventos(clave: string | null, ahora = Date.now()): boolean {
  if (!clave) return true;
  const xs = (eventos.get(clave) ?? []).filter((t) => ahora - t < 3_600_000);
  if (xs.length >= EVENTOS_POR_HORA) { eventos.set(clave, xs); return false; }
  xs.push(ahora);
  eventos.set(clave, xs);
  return true;
}

/** Lo último que dijo Franco (lo manda la pantalla): solo contexto para el lector; hasta 4 textos de 400 caracteres. */
function francoDe(x: unknown): string[] {
  return Array.isArray(x) ? x.filter((t): t is string => typeof t === "string").slice(-4).map((t) => t.slice(0, 400)) : [];
}

export async function POST(request: Request) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const huella = huellaDeRequest(request);
  const acceso = await accesoAsesoriaDe({ dispositivoHash: huella.dispositivo, userId: user?.id ?? null });
  if (!acceso.habilitada || !acceso.prueba) return NextResponse.json({ error: "no-existe" }, { status: 404 });
  const crudo = await request.text().catch(() => "");
  if (crudo.length > MAX_BYTES) return NextResponse.json({ error: "grande" }, { status: 413 });
  let b: { estado?: unknown; evento?: unknown; creditos?: unknown; franco?: unknown; depto?: unknown; pantalla?: unknown; mapa?: unknown };
  try { b = JSON.parse(crudo || "{}"); } catch { return NextResponse.json({ error: "json" }, { status: 400 }); }
  const ev = eventoValido(b.evento);
  if (!ev) return NextResponse.json({ error: "evento" }, { status: 400 });
  if (ev.tipo === "dice") ev.texto = sinDatos(ev.texto);
  const estado = estadoValido(b.estado, !!user);
  const sesion = sesionAsesoria(user?.id ?? null, huella.dispositivo);
  if (!pasaEventos(sesion ?? huella.ip)) return NextResponse.json({ error: "tope" }, { status: 429 });

  const admin = createServiceClient();
  const t0 = Date.now();

  // F · FRANCO RECUERDA ENTRE VISITAS (08-dic-2026): la conversación guardada de quien pregunta (con cuenta, la suya; si no, la del
  // dispositivo), leída al empezar. Cada respuesta se guarda en segundo plano (`listo`), con todo pasado por sinDatos
  // (memoria/recuerdo.ts › filasDelTurno). En un depto, si volvió después de 6 horas, el recuerdo de ese depto llega a la bienvenida.
  const quien: Quien = { userId: user?.id ?? null, disp: huella.dispositivo };
  // FRANCO TE LLEVA Y TE TRAE (08-dic-2026): cada lugar tiene su conversación —el mapa la suya, cada depto la suya—. El turno se guarda en
  // la del lugar: un depto abierto y verificado (abajo), o el mapa. (Tanda 0 del recorrido: ya no hay modo de elegir en el mapa, así que
  // el mapa siempre guarda en la suya.)
  const convs = new Map<string, Promise<ConversacionGuardada | null>>();
  const convDe = (l: Lugar) => { const k = l.origen === "mapa" ? "mapa" : `${l.tipo}:${l.id}`; let x = convs.get(k); if (!x) { x = leerConversacion(admin, quien, l); convs.set(k, x); } return x; };
  let lugar: Lugar = MAPA;
  void convDe(MAPA);
  const esPruebaP: Promise<boolean> = user ? Promise.resolve(supabase.rpc("es_test_account")).then((x) => x.data === true, () => false) : Promise.resolve(false);
  let costoTurno = 0, conModelo = false;
  const anotar = (f: Parameters<typeof anotarPregunta>[1]) => { costoTurno += Number(f.costo_usd ?? 0) || 0; if (f.paso === "conversar") conModelo = true; return anotarPregunta(admin, f); };
  let deptoTurno: { clave: string; claveEstado: string; nombre: string; veredicto: string | null } | null = null;
  const listo = (body: RespuestaConversar) => {
    waitUntil((async () => {
      const conv = await convDe(lugar);
      const salida = { mensajes: body.mensajes, opciones: body.opciones, sugerencias: body.sugerencias ?? [], campo: body.campo, enlaces: body.enlaces ?? [], enDepto: deptoTurno?.claveEstado ?? null, nada: body.nada };
      const recuerdo = recuerdoTras(conv?.recuerdo ?? { v: 1 }, { estado: body.estado, ev, mensajes: body.mensajes, depto: deptoTurno, tema: deptoTurno && ev.tipo === "dice" ? temaDepto(ev.texto) : null });
      await guardarTurno(admin, { conv, quien, sesion, lugar, esPrueba: await esPruebaP,
        datos: { ev, opcionesAntes: estado.opciones ?? [], estado: body.estado, salida, recuerdo, modelo: conModelo, costoUSD: costoTurno, ms: Date.now() - t0 } });
    })());
    return NextResponse.json(body);
  };

  // FRANCO DENTRO DEL DEPTO (parte 1, 06-dic-2026): la barra del informe o de Mis deptos manda SOLO el id del depto. datosDelDepto verifica
  // que el depto es de la persona; si no, solo su tarjeta. Las respuestas, por código. PARTE 2 (simular): la frase escrita que pide
  // simular (o que las reglas no reconocen) pasa por el lector de simulación con su ficha cerrada, detrás del tope de costo; el motor y la
  // plantilla hacen el resto. PARTE 3: lo que no responden el código ni el motor pasa a LA DUDA, con el mismo modelo y el mismo tope por
  // dispositivo del mapa; al modelo le llega UN depto, el abierto (sellado por datosDelDepto), más el perfil; para un juicio entre dos,
  // los dos abiertos y nada más. Otro depto se resuelve entre sus abiertos y los que vio en la conversación, nunca en el universo.
  if (b.depto !== undefined) {
    const ref = refDeptoValida(b.depto);
    if (!ref) return NextResponse.json({ error: "depto" }, { status: 400 });
    let base;
    try {
      base = await ctxConversacion(admin);
    } catch (e) {
      captureApiError(e, { ruta: "POST /api/asesoria/conversar", operacion: "contexto-depto", userId: null });
      return NextResponse.json({ error: "no-disponible" }, { status: 503 });
    }
    let depto;
    let motor: MotorSim | null = null;
    // Lo guardado en el perfil (para «¿Me alcanza?» y los rangos de la simulación): solo de quien pregunta.
    const perfilFila = user ? admin.from("inv_perfiles").select("*").eq("user_id", user.id).maybeSingle().then((r) => (r.data as Record<string, unknown> | null) ?? null, () => null) : Promise.resolve(null);
    // El lector de simulación: frase escrita (no un toque, ni el campo guiado, ni una sugerencia) que pide simular o que las reglas no leen.
    const escritaDepto = !!process.env.ANTHROPIC_API_KEY && vaAlLectorSim(ev);
    const pasaLectorSim = escritaDepto ? topeCosto(admin, sesion).catch(() => false) : Promise.resolve(false);
    try {
      depto = await datosDelDepto(admin, user ? { id: user.id, email: user.email ?? null } : null, ref, { universo: base.universo, ufValue: base.uf, alMotor: (m) => { motor = m; } });
    } catch (e) {
      captureApiError(e, { ruta: "POST /api/asesoria/conversar", operacion: "datos-depto", userId: user?.id ?? null });
      return NextResponse.json({ error: "no-disponible" }, { status: 503 });
    }
    if (!depto) {
      const vacia = { partes: ev.tipo === "dice" ? [{ p: "depto" as const, d: { texto: SIN_DEPTO } }] : [], opciones: [], acciones: [], campo: null, nada: ev.tipo !== "dice", modelo: false, clasificacion: null, sugerencias: [] };
      return listo({ ...armarRespuesta({ estado, decision: vacia, duda: () => "", puntoMuertoS: base.puntoMuertoS }), enlaces: [] } satisfies RespuestaConversar);
    }
    const motorSim = motor as MotorSim | null;
    let lecturaSim: LecturaSim | null = null;
    if (escritaDepto && ev.tipo === "dice" && depto.tipo === "abierto" && motorSim && (await pasaLectorSim)) {
      lecturaSim = await leerSimulacion({ cliente: new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }), texto: ev.texto, input: motorSim.input });
    }
    const fila = await perfilFila;
    // OTRO DEPTO (parte 3): a cuál se refiere, entre sus deptos con informe, abierto con la misma verificación de dueño. Tanda 0 del
    // recorrido (09-dic-2026): un depto sin informe no se compara en el informe; sin otro informe, los tres parecidos de la lámina 15b.
    // PARTE 4 (07-dic-2026): un botón de «¿Con cuál?» lleva al depto que la conversación guardó para él (A1); «los dos», «entre estos» o
    // «cuál» tras una comparación, al par que acaba de comparar (A2). Lo demás, entre sus abiertos y los que vio, con botones.
    let otro: CtxDepto["otro"] = null;
    let otroAbierto: DeptoVerificado | null = null;
    const quien = user ? { id: user.id, email: user.email ?? null } : null;
    const abrirOtro = async (ref: RefDepto) => {
      const o = await datosDelDepto(admin, quien, ref, { universo: base.universo, ufValue: base.uf });
      otro = o && o.tipo === "abierto" ? { tipo: "uno", depto: o } : { tipo: "ninguno" };
      if (o && o.tipo === "abierto" && esVerificado(o)) otroAbierto = o;
    };
    const refDeClave = (k: string): RefDepto | null => { const m = /^(analisis|aviso):([0-9a-f-]{36})$/i.exec(k); return m ? refDeptoValida({ [m[1].toLowerCase()]: m[2] }) : null; };
    const cmpPrev = estado.deptoCmp?.clave === depto.clave ? estado.deptoCmp : null;
    const parPrev = estado.deptoPar?.clave === depto.clave ? estado.deptoPar : null;
    if (depto.tipo === "abierto") {
      try {
        const boton = ev.tipo === "toca" ? /^dep_cmp_(\d)$/.exec(ev.id) : null;
        const refBoton = boton && cmpPrev ? refDeClave(cmpPrev.otros[Number(boton[1])] ?? "") : null;
        const refPar = ev.tipo === "dice" && parPrev && refiereAlPar(ev.texto) ? refDeClave(parPrev.otro) : null;
        const opcionDe = (c: CandidatoOtro) => ({ clave: "analisis" in c.ref ? `analisis:${c.ref.analisis}` : `aviso:${c.ref.aviso}`, texto: etiquetaOtro(c) });
        if (refBoton) await abrirOtro(refBoton);
        else if (refPar) await abrirOtro(refPar);
        else if (ev.tipo === "dice" && (nombraOtro(ev.texto) || temaDepto(ev.texto) === "comparar" || (!!cmpPrev?.pideOtro && temaDepto(ev.texto) == null))) {
          const cands = await candidatosOtro(admin, user?.id ?? null, estado, base.universo);
          const el = elegirOtro(ev.texto, { avisoId: depto.avisoId, clave: depto.clave }, cands, { botones: !!cmpPrev, pideOtro: !!cmpPrev?.pideOtro });
          if (el.tipo === "uno") await abrirOtro(el.c.ref);
          else if (el.tipo === "botones") otro = { tipo: "botones", texto: el.texto, otro: el.otro, opciones: el.cs.map(opcionDe) };
          else {
            // LÁMINA 15b (tanda 0): tres parecidos del mapa, de su zona, de su tamaño y bajo su tope, con lo que rinde cada uno.
            const yaAbiertos = new Set(cands.filter((c) => c.abierto && c.avisoId).map((c) => c.avisoId!));
            const pin = (id: string) => base.universo.find((c) => c.id === id);
            const metroDe = (id: string) => { const p = pin(id); return p && Number.isFinite(p.lat) && Number.isFinite(p.lng) ? metroCercano(p.lat, p.lng)?.nombre ?? null : null; };
            // Los que ya mostró en este depto no se repiten: «otros parecidos» trae los siguientes; sin más, lo dice (sin botón al mapa).
            const vistos = estado.parecidosVistos?.clave === depto.clave ? estado.parecidosVistos.ids.map((k) => k.replace(/^aviso:/i, "")) : [];
            const excluir = new Set([...(pideParecidos(ev.texto) ? [] : Array.from(yaAbiertos)), ...vistos]);
            const rindeDe = (p: { arriendo?: number | null; precioUF: number }) => (p.arriendo != null ? capRatePct(p.arriendo, p.precioUF, base.uf) : null);
            const par = depto.tipo === "abierto" ? parecidosDelMapa({ avisoId: depto.avisoId, comuna: depto.comuna ?? null, dormitorios: depto.dormitorios ?? null, m2: depto.m2 ?? null }, base.universo, { topeUF: estado.tope?.uf ?? null, excluir, metroDe, rindeDe }) : [];
            const creditos = par.length && user ? await getAvailableCredits(user.id, admin).catch(() => null) : null;
            otro = par.length ? { tipo: "parecidos", tarjetas: par.filter((c): c is CandidatoOtro & { avisoId: string } => !!c.avisoId).map(tarjetaParecido), nota: notaVer({ cuenta: !!user, creditos }) } : { tipo: "ninguno" };
          }
        }
      } catch (e) {
        captureApiError(e, { ruta: "POST /api/asesoria/conversar", operacion: "otro-depto", userId: user?.id ?? null });
      }
    }
    const huellaAntesDepto = huellaPerfil(perfilDeConversacion(estado));
    if (depto.tipo === "abierto") lugar = lugarDeClave(claveSaludo(depto)) ?? MAPA;
    if (depto.tipo === "abierto") deptoTurno = { clave: claveSaludo(depto), claveEstado: depto.clave, nombre: (depto.comuna?.trim() || depto.lugar).slice(0, 60), veredicto: depto.veredicto ?? null };
    // F: volvió otro día (más de 6 horas desde el último turno): lo que el código recordó de ESTE depto.
    const conv = ev.tipo === "en_depto" && depto.tipo === "abierto" ? await convDe(lugar) : null;
    const retomar = conv && depto.tipo === "abierto" && debeRetomar(conv.actualizadaAt) ? conv.recuerdo.deptos?.[claveSaludo(depto)] ?? null : null;
    const r = decidirEnDepto(estado, ev, { depto, motor: motorSim, perfilGuardado: perfilTopeDeFila(fila), mercado: { tasaPct: base.tasaPct, uf: base.uf }, pedidos: lecturaSim?.pedidos ?? null, otro, retomar });
    // G2 (parte 4): el depto donde quedó la conversación, para «¿Seguimos con el de …?» al volver al mapa (una vez).
    if (depto.tipo === "abierto") r.estado.vueltaDepto = vueltaDe(depto, r.estado, estado.vueltaDepto ?? null);
    // CON SESIÓN: lo que dio en el depto («¿Me alcanza?» o «Sí, cámbialo» tras simular el pie o el plazo) va al perfil con las reglas de
    // siempre. Lo simulado que no se guardó no toca el perfil (no está en `perfil`: vive en `simDepto`).
    if (user) {
      const p = perfilDeConversacion(r.estado);
      if (p && huellaPerfil(p) !== huellaAntesDepto) waitUntil(guardarPerfilConversacion(admin, user.id, p, { esPrueba: acceso.prueba }).catch((e) => captureApiError(e, { ruta: "POST /api/asesoria/conversar", operacion: "perfil-depto", userId: user.id })));
    }
    if (lecturaSim) await anotar({ sesion_hash: sesion, ip_hash: huella.ip, paso: "lector", fila: `sim:${lecturaSim.motivo}`, sin_respuesta: false, pregunta: null, costo_usd: Math.round(lecturaSim.costoUSD * 1e5) / 1e5, ms: lecturaSim.ms, es_prueba: true });
    const conTexto = (texto: string): RespuestaConversar => ({ ...armarRespuesta({ estado: r.estado, decision: { ...r.decision, partes: [{ p: "depto", d: { texto } }] }, duda: () => "", puntoMuertoS: base.puntoMuertoS }), enlaces: r.enlaces });
    // LA DUDA DEL DEPTO (parte 3): el modelo, detrás del mismo tope por dispositivo y del tope de costo del mapa.
    if (r.duda && depto.tipo === "abierto") {
      if (!process.env.ANTHROPIC_API_KEY || !esVerificado(depto)) return listo(conTexto(sinRespuestaDuda(depto, r.estado)));
      let pasaDuda = false;
      try { pasaDuda = (await topePreguntas(admin, { sesion, ip: huella.ip })) && (await topeCosto(admin, sesion)); }
      catch (e) { captureApiError(e, { ruta: "POST /api/asesoria/conversar", operacion: "tope-depto", userId: null }); }
      if (!pasaDuda) return listo(conTexto(DUDA_DEPTO_TOPE));
      const perfil = { ...(perfilTopeDeFila(fila) ?? {}), ...Object.fromEntries(Object.entries(perfilTope(r.estado)).filter(([, v]) => v !== undefined)) } as { rentaCLP?: number; pieUF?: number; edad?: number };
      let sensibilidad = null;
      try { sensibilidad = motorSim ? sensibilidadDe(motorSim) : null; } catch { sensibilidad = null; }
      const variable = variableDudaDepto({ depto, otro: r.duda.conOtro ? otroAbierto : null, sensibilidad, pregunta: r.duda.pregunta, antes: francoDe(b.franco),
        perfil: { rentaCLP: perfil.rentaCLP ?? null, pieUF: perfil.pieUF ?? null, edad: perfil.edad ?? null, topeUF: r.estado.tope?.uf ?? null } });
      const corteD = new AbortController();
      const relojD = setTimeout(() => corteD.abort(), LIMITE_DUDA_MS);
      // C7 (parte 4): «la decisión es tuya» solo si la persona le pidió decidir por ella, y una vez en la conversación.
      const decidirOk = pideDecidir(r.duda.pregunta) && !r.estado.decisionDicha;
      try {
        const res = await contestarDuda({ cliente: new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }), md: CRITERIO_MD, pregunta: r.duda.pregunta, signal: corteD.signal,
          plazoMs: LIMITE_DUDA_MS - (Date.now() - t0) - 300, variable, reglas: REGLAS_DUDA_DEPTO, controles: controlesDudaDepto(variable, { decidir: decidirOk }), sinRespuesta: sinRespuestaDuda(depto, r.estado) });
        if (res.respuesta && DECISION_TUYA.test(res.respuesta)) r.estado.decisionDicha = true;
        await anotar({ sesion_hash: sesion, ip_hash: huella.ip, paso: "conversar", fila: `depto:${res.clave}`, sin_respuesta: res.sinRespuesta, pregunta: res.sinRespuesta ? r.duda.pregunta : null, costo_usd: Math.round(res.costoUSD * 1e5) / 1e5, ms: Date.now() - t0, es_prueba: true });
        return listo(conTexto(res.respuesta || sinRespuestaDuda(depto, r.estado)));
      } catch (e) {
        if (!corteD.signal.aborted) captureApiError(e, { ruta: "POST /api/asesoria/conversar", operacion: "duda-depto", userId: null });
        await anotar({ sesion_hash: sesion, ip_hash: huella.ip, paso: "conversar", fila: corteD.signal.aborted ? "depto:tiempo" : "depto:error", sin_respuesta: false, pregunta: null, ms: Date.now() - t0, es_prueba: true });
        return listo(conTexto(DUDA_DEPTO_ERROR));
      } finally {
        clearTimeout(relojD);
      }
    }
    return listo({ ...armarRespuesta({ estado: r.estado, decision: r.decision, duda: () => "", puntoMuertoS: base.puntoMuertoS }), enlaces: r.enlaces } satisfies RespuestaConversar);
  }

  let ctx: Ctx;
  // Una sugerencia tocada (o escrita tal cual) tiene su guion en el código: no pasa por el lector, que la leía distinto (06-dic-2026:
  // «¿Cuánto rinden aquí?» tras «Solo quiero mirar» volvía «Dale, mira tranquilo.»).
  const escrita = ev.tipo === "dice" && !ev.guiado && !esSugerencia(ev.texto) && !!process.env.ANTHROPIC_API_KEY;
  const pasaLector = escrita ? topeCosto(admin, sesion).catch(() => false) : Promise.resolve(false);
  // LA REGLA DE COMPRAR (tanda 4): si vale para esta persona (interruptor.ts), sus 3 salen del universo de la regla y Franco habla con su
  // vocabulario. Dentro del depto todavía no (lugar 5, tanda 7): esa rama, arriba, sigue con el contexto de hoy.
  const reglaPersona = await reglaEncendida(admin, user?.id ?? null).catch(() => false);
  try {
    ctx = await ctxConversacion(admin, reglaPersona);
  } catch (e) {
    captureApiError(e, { ruta: "POST /api/asesoria/conversar", operacion: "contexto", userId: null });
    return NextResponse.json({ error: "no-disponible" }, { status: 503 });
  }

  // LA TASA DEL MAPA (tanda 9 de la regla de Comprar, 16-dic-2026, decisión 1 de Fabrizio): con una tasa elegida en Filtros, sus 3 y las
  // tablas de Franco dicen lo que pones al mes calculado con ella al plazo de la persona, la misma cifra que la tarjeta (tasa-servidor.ts).
  // La manda la pantalla con cada evento (`mapa.tasa`); no se guarda en la cuenta. Sin tasa, el contexto es byte a byte el de hoy.
  const tasaMapa = tasaElegidaDe((b.mapa as { tasa?: unknown } | null | undefined)?.tasa);
  const plazoDe = (e: EstadoConversacion): PlazoMascara => e.tope?.plazo ?? 30;
  let plazoTasa = plazoDe(estado);
  const conTasa = (c: Ctx, plazo: PlazoMascara): Promise<Ctx> => ctxConTasa(c, tasaMapa, async (x) =>
    ({ ...x, universo: universoConFlujos(x.universo, plazo, await flujosDelUniverso(admin, reglaPersona, x.universo.map((y) => y.id), { pie: PIE_PLAZO_PERFIL, plazo, tasa: tasaMapa! })) }));
  try {
    ctx = await conTasa(ctx, plazoTasa);
  } catch (e) {
    // Sin turno del sitio o con la base lenta: 503, y la pantalla reintenta (reintentaConversar). Nunca la cifra de la noche con otra tasa.
    if (!esRecalculoEnEspera(e)) captureApiError(e, { ruta: "POST /api/asesoria/conversar", operacion: "tasa", userId: user?.id ?? null });
    return NextResponse.json({ error: "no-disponible" }, { status: 503 });
  }
  /** decidir con la tasa del mapa: si el turno cambió el plazo (contestó la pregunta del plazo), se calcula ese y se decide de nuevo. */
  const decidirConTasa = async (e: EstadoConversacion, evento: Evento, c: Ctx) => {
    const r = decidir(e, evento, c);
    if (tasaMapa == null || plazoDe(r.estado) === plazoTasa) return r;
    plazoTasa = plazoDe(r.estado);
    ctx = await conTasa(ctx, plazoTasa);
    return decidir(e, evento, { ...c, universo: ctx.universo });
  };

  // Los análisis que le quedan (los manda la pantalla, que ya los muestra): solo para decirlo en «Toca Ver este depto» (punto 7).
  ctx = { ...ctx, creditos: creditosDe(b.creditos) };
  // E (el recorrido de la página, tercera prueba, 09-dic-2026): con cuenta, la conversación del mapa lee una vez el perfil guardado
  // (inv_perfiles) y completa lo que no sabe, para no volver a preguntar la primera inversión ni los ingresos. Va antes de la huella del
  // perfil: lo que ya estaba guardado no se vuelve a guardar.
  if (user && !estado.perfilLeido) {
    const fila = await admin.from("inv_perfiles").select("*").eq("user_id", user.id).maybeSingle().then((r) => (r.data as Record<string, unknown> | null) ?? null, () => null);
    sembrarDesdeFila(estado, fila);
  }
  // A, B y C (tercera prueba): comparar en la conversación, TODO por código y antes del lector (no gasta modelo). La pantalla manda solo
  // los ids de la comparación abierta y sus condiciones; las cifras las lee el servidor (comparar-mapa-servidor.ts).
  const pantalla = pantallaCmpValida(b.pantalla);
  // Cuarta prueba, punto 2: mientras lo último del hilo es la comparación o una respuesta sobre ella, el reloj quieto no trae el guion.
  const quietoCmp = quietoTrasComparar(ev, estado, ctx.puntoMuertoS);
  if (quietoCmp) return listo(quietoCmp);
  // EL IDENTIFICADOR (F-48213, 11-dic-2026): una frase con un código se resuelve por código, antes de comparar y del lector («¿y el
  // F-48213?», «compara el F-48213 con el F-51907»). Si la lectura falla, sigue el camino de siempre.
  const pedidos = ev.tipo === "dice" && !ev.guiado ? codigosEnTexto(ev.texto) : [];
  if (pedidos.length) {
    try {
      // Lo que Franco anuncia, la pantalla lo puede hacer (revisión del paso 3): antes de «Te los comparo.» o «Te lo muestro en el mapa.»,
      // si el servidor puede traer el pin de cada uno; y con la comparación abierta, «suma el F-…» la agranda.
      const resueltos = await resolverCodigos(admin, pedidos);
      const vivos = resueltos.flatMap((r) => (r.tipo === "existe" ? [r.avisoId] : []));
      const cargables = vivos.length ? await avisosCargables(admin, vivos) : new Set<string>();
      const rc = respuestaCodigo(ev, estado, resueltos, { puntoMuertoS: ctx.puntoMuertoS, abiertos: pantalla?.ids ?? null, cargable: (id) => cargables.has(id) });
      if (rc) return listo(rc);
    } catch (e) { captureApiError(e, { ruta: "POST /api/asesoria/conversar", operacion: "codigo", userId: user?.id ?? null }); }
  }
  // Los códigos de sus 3, para nombrarlos con el suyo («el 1, el de La Moneda (F-48213)»). Sin ellos, como siempre.
  if (estado.mirando.tres.length) ctx = { ...ctx, codigos: await codigosDeAvisos(admin, estado.mirando.tres).catch(() => ({})) };
  // Sus 3 con su precio: «el de UF 1.589» habla de uno de ellos si no está en la comparación (agregado a la cuarta prueba, punto 8).
  const aLaVista = estado.mirando.tres.map((id) => ctx.universo.find((c) => c.id === id)).filter((c): c is NonNullable<typeof c> => !!c).map((c) => ({ id: c.id, precioUF: c.precioUF }));
  // LA REGLA DE COMPRAR EN LA COMPARACIÓN (tanda 4): solo en renta larga y solo si vale para esta persona (interruptor.ts); apagada, las
  // preguntas, las cifras y los textos son los de hoy. Con la tabla pedida, las ganancias se calculan en vivo (activo/vivo-servidor.ts).
  const reglaCmp = !(pantalla?.str ?? false) && reglaPersona;
  const planC = planComparar(ev, estado, pantalla?.ids ?? null, aLaVista, reglaCmp);
  if (planC) {
    let cols: DeptoCmpMapa[] | null = null, plazo = pantalla?.plazo ?? PLAZO_POR_DEFECTO, pie = pantalla?.pie ?? 20;
    if (planC.tipo !== "pedir") {
      const p = pantalla ?? { ids: planC.ids, pie: 20, plazo: PLAZO_POR_DEFECTO, negociar: 10, str: false, tasa: null };
      try { const r = await columnasDelServidor(admin, p, { uf: ctx.uf, userId: user?.id ?? null, regla: reglaCmp, ganancias: reglaCmp && planC.tipo === "pregunta" && planC.q === "ganancias" }); if (r) { cols = r.cols; plazo = r.plazo; pie = r.pie; } }
      catch (e) { captureApiError(e, { ruta: "POST /api/asesoria/conversar", operacion: "comparar", userId: user?.id ?? null }); }
    }
    return listo(respuestaComparar(planC, estado, cols, { str: pantalla?.str ?? false, pie, plazo, puntoMuertoS: ctx.puntoMuertoS }));
  }
  // EL LECTOR: la ficha de la frase escrita, para que el código decida con ella. Sin ficha (falla, plazo, tope), leen las reglas.
  let lectura: Lectura | null = null;
  if (escrita && ev.tipo === "dice" && (await pasaLector)) {
    lectura = await leerFrase({ cliente: new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }), texto: ev.texto, e: estado, ctx, ultimoFranco: francoDe(b.franco) });
    if (lectura.ficha) ctx = { ...ctx, ficha: lectura.ficha };
  }
  const costoLector = lectura ? Math.round(lectura.costoUSD * 1e5) / 1e5 : 0;
  // CON SESIÓN (06-dic-2026): lo que la persona le dice a Franco actualiza su perfil (inv_perfiles), con las mismas reglas del alta y
  // solo cuando dio o corrigió un dato (la confirmación de un monto que pisaría otro ya pasó por `decidir`). En segundo plano: la hoja
  // de la firma manda además lo que sabe la conversación, por si este guardado no alcanzó.
  const huellaAntes = huellaPerfil(perfilDeConversacion(estado));
  const guardarPerfil = (despues: EstadoConversacion) => {
    if (!user) return;
    const p = perfilDeConversacion(despues);
    if (!p || huellaPerfil(p) === huellaAntes) return;
    waitUntil(guardarPerfilConversacion(admin, user.id, p, { esPrueba: acceso.prueba }).catch((e) => captureApiError(e, { ruta: "POST /api/asesoria/conversar", operacion: "perfil", userId: user.id })));
  };
  let r: ReturnType<typeof decidir>;
  try { r = await decidirConTasa(estado, ev, ctx); } catch (e) {
    if (!esRecalculoEnEspera(e)) captureApiError(e, { ruta: "POST /api/asesoria/conversar", operacion: "tasa", userId: user?.id ?? null });
    return NextResponse.json({ error: "no-disponible" }, { status: 503 });
  }
  guardarPerfil(r.estado);
  if (!r.decision.modelo) {
    if (lectura) await anotar({ sesion_hash: sesion, ip_hash: huella.ip, paso: "lector", fila: lectura.motivo, sin_respuesta: false, pregunta: null, costo_usd: costoLector, ms: lectura.ms, es_prueba: true });
    return listo(armarRespuesta({ estado: r.estado, decision: r.decision, duda: () => "", puntoMuertoS: ctx.puntoMuertoS }) satisfies RespuestaConversar);
  }
  if (lectura) await anotar({ sesion_hash: sesion, ip_hash: huella.ip, paso: "lector", fila: lectura.motivo, sin_respuesta: false, pregunta: null, costo_usd: costoLector, ms: lectura.ms, es_prueba: true });
  const ctxSinFicha = { ...ctx, ficha: null };

  // LA DUDA: el único lugar donde entra el modelo.
  const parteDuda = r.decision.partes.find((x): x is Extract<typeof x, { p: "duda" }> => x.p === "duda")!;
  let pasa = false;
  try {
    pasa = (await topePreguntas(admin, { sesion, ip: huella.ip })) && (await topeCosto(admin, sesion));
  } catch (e) {
    captureApiError(e, { ruta: "POST /api/asesoria/conversar", operacion: "tope", userId: null });
  }
  if (!pasa) return listo(armarRespuesta({ estado: r.estado, decision: r.decision, duda: () => DUDA_TOPE, puntoMuertoS: ctx.puntoMuertoS }));

  // LA COMPARACIÓN PARA LA DUDA (decisión 4 de Fabrizio, 09-dic-2026): con la comparación abierta, sus cifras van al modelo.
  let comparacion: string | null = null;
  if (pantalla) {
    try { const rc = await columnasDelServidor(admin, pantalla, { uf: ctx.uf, userId: user?.id ?? null, regla: reglaCmp }); if (rc?.cols.length) comparacion = lineasComparacion(rc.cols, { str: pantalla.str, pie: rc.pie, plazo: rc.plazo }); }
    catch (e) { captureApiError(e, { ruta: "POST /api/asesoria/conversar", operacion: "comparar-duda", userId: user?.id ?? null }); }
  }
  const corte = new AbortController();
  const reloj = setTimeout(() => corte.abort(), LIMITE_DUDA_MS);
  try {
    const res = await contestarDuda({
      cliente: new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }), md: CRITERIO_MD, pregunta: parteDuda.pregunta, signal: corte.signal,
      plazoMs: LIMITE_DUDA_MS - (Date.now() - t0) - 300,
      variable: variableDuda({ e: r.estado, despues: despuesDeLaDuda(r.decision.partes, r.estado.turno), pregunta: parteDuda.pregunta, precios: lineaPreciosVigentes(), uf: ctx.uf, tasaPct: ctx.tasaPct, rinde: rindeComunas(ctx.universo, ctx.uf), antes: francoDe(b.franco), escrito: ev.tipo === "dice" ? ev.texto : undefined, comparacion }),
    });
    await anotar({ sesion_hash: sesion, ip_hash: huella.ip, paso: "conversar", fila: res.clave, sin_respuesta: res.sinRespuesta, pregunta: res.sinRespuesta ? parteDuda.pregunta : null, costo_usd: Math.round(res.costoUSD * 1e5) / 1e5, ms: Date.now() - t0, es_prueba: true });
    // EL DATO QUE EL CÓDIGO NO LEYÓ: el código vuelve a decidir con él, escrito como lo lee el clasificador. El modelo no elige el paso.
    const frase = fraseDeEntendido(res.entendido, perfilSabido(estado));
    if (frase) {
      const r2 = await decidirConTasa(estado, { tipo: "dice", texto: frase }, { ...ctxSinFicha, universo: ctx.universo, trasDuda: true });
      guardarPerfil(r2.estado);
      const resp = armarRespuesta({ estado: r2.estado, decision: r2.decision, duda: () => "", puntoMuertoS: ctx.puntoMuertoS });
      if (res.respuesta) resp.mensajes = mensajesDe([{ p: "duda", pregunta: parteDuda.pregunta, sobre: null }, ...r2.decision.partes.filter((x) => x.p !== "duda")], r2.estado.turno, () => res.respuesta);
      return listo(resp);
    }
    // «DEJÉ TU PREGUNTA ANOTADA» SALE SOLA (agregado a la cuarta prueba, punto 10): sin lo demás que traía el turno (otra pregunta, el
    // respaldo, la pregunta del guion) ni sus botones. La pregunta pendiente del guion sigue en el estado y vuelve cuando la persona responda.
    if (res.sinRespuesta || !res.respuesta) return listo(soloSinRespuesta(r.estado, r.decision, parteDuda, ctx.puntoMuertoS));
    return listo(armarRespuesta({ estado: r.estado, decision: r.decision, duda: () => res.respuesta, puntoMuertoS: ctx.puntoMuertoS }));
  } catch (e) {
    if (!corte.signal.aborted) captureApiError(e, { ruta: "POST /api/asesoria/conversar", operacion: "duda", userId: null });
    await anotar({ sesion_hash: sesion, ip_hash: huella.ip, paso: "conversar", fila: corte.signal.aborted ? "tiempo" : "error", sin_respuesta: false, pregunta: null, ms: Date.now() - t0, es_prueba: true });
    return listo(armarRespuesta({ estado: r.estado, decision: r.decision, duda: () => DUDA_ERROR, puntoMuertoS: ctx.puntoMuertoS }));
  } finally {
    clearTimeout(reloj);
  }
}
