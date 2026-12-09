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
import { decidir } from "@/lib/franco-conversa/base/decidir";
import { armarRespuesta, creditosDe, despuesDeLaDuda, estadoValido, eventoValido, mensajesDe, type RespuestaConversar } from "@/lib/franco-conversa/base/conversar";
import { ctxConversacion } from "@/lib/franco-conversa/conversar-servidor";
import { DUDA_ERROR, DUDA_SIN_RESPUESTA, DUDA_TOPE, fraseDeEntendido, LIMITE_DUDA_MS, perfilSabido, variableDuda } from "@/lib/franco-conversa/base/prompt-duda";
import { contestarDuda } from "@/lib/franco-conversa/turno-duda";
import { leerFrase, type Lectura } from "@/lib/franco-conversa/lector";
import { esSugerencia } from "@/lib/franco-conversa/base/sugerencias";
import { waitUntil } from "@vercel/functions";
import { huellaPerfil, perfilDeConversacion } from "@/lib/franco-conversa/base/perfil-guardado";
import { guardarPerfilConversacion } from "@/lib/franco-conversa/perfil-servidor";
import type { EstadoConversacion } from "@/lib/franco-conversa/base/estado";
import { refDeptoValida, type RefDepto } from "@/lib/franco-conversa/depto/depto-abierto";
import { pinFueraDelUniverso, datosDelDepto } from "@/lib/franco-conversa/depto/datos-servidor";
import { claveSaludo, conBotonDelMapa, decidirEnDepto, SIN_DEPTO, sinRespuestaDuda, temaDepto, vaAlLectorSim, vueltaDe, type CtxDepto } from "@/lib/franco-conversa/depto/responder";
import type { MotorSim } from "@/lib/franco-conversa/depto/simular";
import { leerSimulacion, type LecturaSim } from "@/lib/franco-conversa/depto/lector-sim";
import { perfilTopeDeFila } from "@/lib/franco-conversa/base/perfil-guardado";
import { perfilTope } from "@/lib/franco-conversa/base/decidir";
import { getAvailableCredits } from "@/lib/credits-grant";
import { accesoInvierteV2 } from "@/lib/invierte-v2/acceso-servidor";
import { urlContacto } from "@/lib/invierte-v2/destino";
import { notaVer } from "@/lib/franco-conversa/base/puertas";
import type { TarjetaPublica } from "@/lib/franco-conversa/depto/depto-abierto";
import { avisoDeTarjeta, CMP_COPY, elegirOtro, etiquetaOtro, nombraOtro, parecidosDelMapa, pideParecidos, refiereAlPar, tarjetaCarrusel, type CandidatoOtro } from "@/lib/franco-conversa/depto/comparar";
import { candidatosOtro } from "@/lib/franco-conversa/depto/otro-servidor";
import { metroCercano } from "@/lib/explorar/lugar";
import { capRatePct } from "@/lib/explorar/explorar";
import { leerConversacion, guardarTurno, lugarDeClave, MAPA, type ConversacionGuardada, type Lugar, type Quien } from "@/lib/franco-conversa/memoria/memoria-servidor";
import { debeRetomar, recuerdoTras } from "@/lib/franco-conversa/memoria/recuerdo";
import { esVerificado, type DeptoVerificado } from "@/lib/franco-conversa/depto/verificado";
import { controlesDudaDepto, DECISION_TUYA, DUDA_DEPTO_ERROR, DUDA_DEPTO_TOPE, pideDecidir, REGLAS_DUDA_DEPTO, sensibilidadDe, variableDudaDepto } from "@/lib/franco-conversa/depto/prompt-duda-depto";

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
  let b: { estado?: unknown; evento?: unknown; creditos?: unknown; franco?: unknown; depto?: unknown; comparar?: unknown; conv?: unknown };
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
  // la del lugar: un depto abierto y verificado (abajo), o el mapa; y, en el mapa, la del depto que mandó a elegir otro (`conv`, la clave
  // del depto), solo si esa conversación ya es de quien pregunta: la clave elige entre las suyas, nunca abre la de otro.
  const convs = new Map<string, Promise<ConversacionGuardada | null>>();
  const convDe = (l: Lugar) => { const k = l.origen === "mapa" ? "mapa" : `${l.tipo}:${l.id}`; let x = convs.get(k); if (!x) { x = leerConversacion(admin, quien, l); convs.set(k, x); } return x; };
  let lugar: Lugar = MAPA;
  const lugarElegir = b.depto === undefined && typeof b.conv === "string" ? lugarDeClave(b.conv) : null;
  void convDe(lugarElegir ?? MAPA);
  if (lugarElegir && (await convDe(lugarElegir))) lugar = lugarElegir;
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
    // LAS DOS PUERTAS DE UN DEPTO SIN ABRIR (lámina 13e, 08-dic-2026): «Ver ese depto» con lo que cuesta abrirlo (lo que le queda) e
    // «Invertir con Franco» si lo puede firmar: con acceso al flujo nuevo, un depto del mapa (el universo son usados que convienen) y que
    // no esté ya en sus deptos. Sin eso, solo «Ver ese depto».
    const puertasDe = async (t: TarjetaPublica): Promise<TarjetaPublica> => {
      const aviso = avisoDeTarjeta(t);
      if (!aviso) return t;
      const enMapa = base.universo.some((c) => c.id === aviso);
      const [creditos, conAcceso, yaEn] = await Promise.all([
        user ? getAvailableCredits(user.id, admin).catch(() => null) : Promise.resolve(null),
        user && enMapa ? accesoInvierteV2({ id: user.id, email: user.email ?? null }).catch(() => false) : Promise.resolve(false),
        user ? Promise.resolve(admin.from("inv_deptos").select("aviso_id").eq("user_id", user.id).eq("aviso_id", aviso).eq("estado", "elegido").limit(1)).then((x) => (x.data ?? []).length > 0, () => false) : Promise.resolve(false),
      ]);
      // Lo que muestra su tarjeta del mapa (punto 2 de la pasada de Claude): el universo son los Comprar a 30 años, con su arriendo y su
      // flujo a 30 (el plazo del mapa). Con cuenta, las cifras; sin cuenta, solo el veredicto. Nunca más que la tarjeta.
      const pinT = base.universo.find((c) => c.id === aviso) ?? null;
      // Fuera de los Comprar (un Ajustar o un No conviene elegido en el mapa): lo de su tarjeta, de la evaluación de la noche.
      const fuera = pinT ? null : await pinFueraDelUniverso(admin, aviso).catch(() => null);
      const punto = pinT ?? fuera;
      const metro = punto && Number.isFinite(punto.lat) && Number.isFinite(punto.lng) ? metroCercano(punto.lat as number, punto.lng as number)?.nombre ?? null : null;
      const tarjeta = pinT ? { veredicto: "COMPRAR", ...(user ? { arriendo: pinT.arriendo, rindePct: capRatePct(pinT.arriendo, pinT.precioUF, base.uf), queda: pinT.flujo[30] } : {}) }
        : fuera ? { comuna: t.comuna ?? fuera.comuna, dormitorios: t.dormitorios ?? fuera.dormitorios, m2: t.m2 ?? fuera.m2, precioUF: t.precioUF ?? fuera.precioUF, ...(fuera.veredicto ? { veredicto: fuera.veredicto } : {}),
          ...(user ? { arriendo: fuera.arriendo, rindePct: capRatePct(fuera.arriendo, fuera.precioUF, base.uf), queda: fuera.flujo30 } : {}) }
        : {};
      return { ...t, ...tarjeta, cuenta: !!user, metro, notaVer: notaVer({ cuenta: !!user, creditos }), invertir: conAcceso && enMapa && !yaEn ? urlContacto(aviso, "explorar") : null };
    };
    if (depto.tipo === "publica") depto = await puertasDe(depto);
    const motorSim = motor as MotorSim | null;
    let lecturaSim: LecturaSim | null = null;
    if (escritaDepto && ev.tipo === "dice" && depto.tipo === "abierto" && motorSim && (await pasaLectorSim)) {
      lecturaSim = await leerSimulacion({ cliente: new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }), texto: ev.texto, input: motorSim.input });
    }
    const fila = await perfilFila;
    // OTRO DEPTO (parte 3): a cuál se refiere y, si es suyo, abierto con la misma verificación de dueño; si no, solo su tarjeta.
    // PARTE 4 (07-dic-2026): un botón de «¿Con cuál?» lleva al depto que la conversación guardó para él (A1); «los dos», «entre estos» o
    // «cuál» tras una comparación, al par que acaba de comparar (A2). Lo demás, entre sus abiertos y los que vio, con botones.
    let otro: CtxDepto["otro"] = null;
    let otroAbierto: DeptoVerificado | null = null;
    const quien = user ? { id: user.id, email: user.email ?? null } : null;
    const abrirOtro = async (ref: RefDepto) => {
      const o = await datosDelDepto(admin, quien, ref, { universo: base.universo, ufValue: base.uf });
      otro = o ? { tipo: "uno", depto: o.tipo === "publica" ? await puertasDe(o) : o } : { tipo: "ninguno" };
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
        // E: de vuelta del mapa con uno elegido («Comparar con el de …» en su tarjeta): ese, abierto si es suyo o su tarjeta si no.
        const refMapa = ev.tipo === "dice" && typeof b.comparar === "string" && /^[0-9a-f-]{36}$/i.test(b.comparar) ? refDeptoValida({ aviso: b.comparar }) : null;
        const opcionDe = (c: CandidatoOtro) => ({ clave: "analisis" in c.ref ? `analisis:${c.ref.analisis}` : `aviso:${c.ref.aviso}`, texto: etiquetaOtro(c), tarjeta: tarjetaCarrusel(c) });
        if (refMapa) await abrirOtro(refMapa);
        else if (refBoton) await abrirOtro(refBoton);
        else if (refPar) await abrirOtro(refPar);
        else if (ev.tipo === "dice" && (nombraOtro(ev.texto) || temaDepto(ev.texto) === "comparar" || (!!cmpPrev?.pideOtro && temaDepto(ev.texto) == null))) {
          const cands = await candidatosOtro(admin, user?.id ?? null, estado, base.universo);
          const el = elegirOtro(ev.texto, { avisoId: depto.avisoId, clave: depto.clave }, cands, { botones: !!cmpPrev, pideOtro: !!cmpPrev?.pideOtro });
          if (el.tipo === "uno") await abrirOtro(el.c.ref);
          else if (el.tipo === "botones") otro = { tipo: "botones", texto: el.texto, otro: el.otro, opciones: el.cs.map(opcionDe) };
          else {
            // E (archivo › «Pide comparar y no tiene otro abierto»): tres parecidos del mapa, de su zona, de su tamaño y bajo su tope.
            const yaAbiertos = new Set(cands.filter((c) => c.abierto && c.avisoId).map((c) => c.avisoId!));
            const pin = (id: string) => base.universo.find((c) => c.id === id);
            const metroDe = (id: string) => { const p = pin(id); return p && Number.isFinite(p.lat) && Number.isFinite(p.lng) ? metroCercano(p.lat, p.lng)?.nombre ?? null : null; };
            // Los que ya mostró en este depto no se repiten (punto 1, 09-dic-2026): «otros parecidos» trae los siguientes; sin más, el mapa.
            const vistos = estado.parecidosVistos?.clave === depto.clave ? estado.parecidosVistos.ids.map((k) => k.replace(/^aviso:/i, "")) : [];
            const excluir = new Set([...(pideParecidos(ev.texto) ? [] : Array.from(yaAbiertos)), ...vistos]);
            const par = depto.tipo === "abierto" ? parecidosDelMapa({ avisoId: depto.avisoId, comuna: depto.comuna ?? null, dormitorios: depto.dormitorios ?? null, m2: depto.m2 ?? null }, base.universo, { topeUF: estado.tope?.uf ?? null, excluir, metroDe }) : [];
            otro = par.length ? { tipo: "botones", texto: CMP_COPY.parecidos, otro: false, opciones: par.map(opcionDe) } : { tipo: "ninguno" };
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
        // Si nombra el mapa, va su botón; nunca «no tengo deptos a la vista» (punto 1, 09-dic-2026).
        const cb = conBotonDelMapa(res.respuesta || sinRespuestaDuda(depto, r.estado), depto, r.enlaces);
        r.enlaces = cb.enlaces;
        return listo(conTexto(cb.texto));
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

  let ctx;
  // Una sugerencia tocada (o escrita tal cual) tiene su guion en el código: no pasa por el lector, que la leía distinto (06-dic-2026:
  // «¿Cuánto rinden aquí?» tras «Solo quiero mirar» volvía «Dale, mira tranquilo.»).
  const escrita = ev.tipo === "dice" && !ev.guiado && !esSugerencia(ev.texto) && !!process.env.ANTHROPIC_API_KEY;
  const pasaLector = escrita ? topeCosto(admin, sesion).catch(() => false) : Promise.resolve(false);
  try {
    ctx = await ctxConversacion(admin);
  } catch (e) {
    captureApiError(e, { ruta: "POST /api/asesoria/conversar", operacion: "contexto", userId: null });
    return NextResponse.json({ error: "no-disponible" }, { status: 503 });
  }

  // Los análisis que le quedan (los manda la pantalla, que ya los muestra): solo para decirlo en «Toca Ver este depto» (punto 7).
  ctx = { ...ctx, creditos: creditosDe(b.creditos) };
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
  const r = decidir(estado, ev, ctx);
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

  const corte = new AbortController();
  const reloj = setTimeout(() => corte.abort(), LIMITE_DUDA_MS);
  try {
    const res = await contestarDuda({
      cliente: new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }), md: CRITERIO_MD, pregunta: parteDuda.pregunta, signal: corte.signal,
      plazoMs: LIMITE_DUDA_MS - (Date.now() - t0) - 300,
      variable: variableDuda({ e: r.estado, despues: despuesDeLaDuda(r.decision.partes, r.estado.turno), pregunta: parteDuda.pregunta, precios: lineaPreciosVigentes(), uf: ctx.uf, antes: francoDe(b.franco), escrito: ev.tipo === "dice" ? ev.texto : undefined }),
    });
    await anotar({ sesion_hash: sesion, ip_hash: huella.ip, paso: "conversar", fila: res.clave, sin_respuesta: res.sinRespuesta, pregunta: res.sinRespuesta ? parteDuda.pregunta : null, costo_usd: Math.round(res.costoUSD * 1e5) / 1e5, ms: Date.now() - t0, es_prueba: true });
    // EL DATO QUE EL CÓDIGO NO LEYÓ: el código vuelve a decidir con él, escrito como lo lee el clasificador. El modelo no elige el paso.
    const frase = fraseDeEntendido(res.entendido, perfilSabido(estado));
    if (frase) {
      const r2 = decidir(estado, { tipo: "dice", texto: frase }, { ...ctxSinFicha, trasDuda: true });
      guardarPerfil(r2.estado);
      const resp = armarRespuesta({ estado: r2.estado, decision: r2.decision, duda: () => "", puntoMuertoS: ctx.puntoMuertoS });
      if (res.respuesta) resp.mensajes = mensajesDe([{ p: "duda", pregunta: parteDuda.pregunta, sobre: null }, ...r2.decision.partes.filter((x) => x.p !== "duda")], r2.estado.turno, () => res.respuesta);
      return listo(resp);
    }
    return listo(armarRespuesta({ estado: r.estado, decision: r.decision, duda: () => res.respuesta || DUDA_SIN_RESPUESTA, puntoMuertoS: ctx.puntoMuertoS, contacto: res.sinRespuesta }));
  } catch (e) {
    if (!corte.signal.aborted) captureApiError(e, { ruta: "POST /api/asesoria/conversar", operacion: "duda", userId: null });
    await anotar({ sesion_hash: sesion, ip_hash: huella.ip, paso: "conversar", fila: corte.signal.aborted ? "tiempo" : "error", sin_respuesta: false, pregunta: null, ms: Date.now() - t0, es_prueba: true });
    return listo(armarRespuesta({ estado: r.estado, decision: r.decision, duda: () => DUDA_ERROR, puntoMuertoS: ctx.puntoMuertoS }));
  } finally {
    clearTimeout(reloj);
  }
}
