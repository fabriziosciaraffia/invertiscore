import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { captureApiError } from "@/lib/observabilidad";
import { huellaDeRequest } from "@/lib/regalo-alta-servidor";
import { accesoAsesoriaDe } from "@/lib/asesoria/acceso-servidor";
import { sesionAsesoria } from "@/lib/asesoria/servidor";
import { CRITERIO_MD } from "@/lib/franco-conversa/criterio-md";
import { hechasValidas, historialValido, LIMITE_MS, MAX_LARGO_PREGUNTA, partesSistema, sinDatos, textoPaso } from "@/lib/franco-conversa/prompt";
import { ejecutarTurno } from "@/lib/franco-conversa/turno";
import { datosParaFranco } from "@/lib/franco-conversa/datos-servidor";
import { anotarPregunta, topeCosto, topePreguntas } from "@/lib/franco-conversa/topes-servidor";
import { validarComando, type FiltroZona, type PropuestaHilo } from "@/lib/franco-conversa/operador";

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/asesoria/preguntar (Franco conversa, entrega 2, 01-dic-2026). «Pregúntale a Franco» en la asesoría: SOLO para los
// dispositivos habilitados (modo lista: `acceso.prueba`); para los demás, 404. Con tope por dispositivo y por IP. La pregunta pasa por
// sinDatos (correos, RUT y teléfonos fuera) y al modelo no viaja nada de la cuenta: solo los números que contestó en el chat y las cifras del
// motor. Responde en líneas JSON: {t:"delta", texto} mientras llega, {t:"fin", visible, pregunta, reemplazada, contacto} al final, o {t:"error"}.
// La pantalla manda el hilo del paso (a lo más 4 turnos, sin datos) y las preguntas de vuelta ya hechas, para no repetirlas (01-dic-2026).
// `contacto`: Franco no tuvo respuesta firme o la pregunta es del proceso en pausa; la pantalla muestra el botón para escribir al equipo.
// A los 8 segundos se corta: la pantalla dice que no pudo y el recorrido sigue.
// ─────────────────────────────────────────────────────────────────────────────
export const maxDuration = 30;

export async function POST(request: Request) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const huella = huellaDeRequest(request);
  const acceso = await accesoAsesoriaDe({ dispositivoHash: huella.dispositivo, userId: user?.id ?? null });
  if (!acceso.habilitada || !acceso.prueba) return NextResponse.json({ error: "no-existe" }, { status: 404 });
  const b = (await request.json().catch(() => ({}))) as { pregunta?: unknown; paso?: unknown; numeros?: unknown; aporte?: unknown; aporteLibre?: unknown; comunas?: unknown; hechas?: unknown; historial?: unknown; experiencia?: unknown; objetivo?: unknown; tarjeta?: unknown; respondidas?: unknown; vista?: unknown; propuestas?: unknown; tresVistos?: unknown };
  const pregunta = sinDatos(String(b.pregunta ?? "").slice(0, MAX_LARGO_PREGUNTA));
  if (pregunta.length < 2) return NextResponse.json({ error: "pregunta" }, { status: 400 });
  const paso = typeof b.paso === "string" ? b.paso.slice(0, 20) : "asesoria";
  const admin = createServiceClient();
  const sesion = sesionAsesoria(user?.id ?? null, huella.dispositivo);
  try {
    if (!(await topePreguntas(admin, { sesion, ip: huella.ip }))) return NextResponse.json({ error: "tope" }, { status: 429 });
    // Franco operador (etapa 1): US$ 0,50 por dispositivo al día, sumando lo que costó cada turno.
    if (!(await topeCosto(admin, sesion))) return NextResponse.json({ error: "tope" }, { status: 429 });
  } catch (e) {
    captureApiError(e, { ruta: "POST /api/asesoria/preguntar", operacion: "tope", userId: null });
    return NextResponse.json({ error: "interno" }, { status: 500 });
  }

  const enc = new TextEncoder();
  const t0 = Date.now();
  const cuerpo = new ReadableStream<Uint8Array>({
    async start(ctrl) {
      const enviar = (x: unknown) => ctrl.enqueue(enc.encode(`${JSON.stringify(x)}\n`));
      const corte = new AbortController();
      const reloj = setTimeout(() => corte.abort(), LIMITE_MS);
      try {
        const datos = await datosParaFranco({ numeros: b.numeros, aporte: b.aporte, aporteLibre: b.aporteLibre, comunas: b.comunas, experiencia: b.experiencia, objetivo: b.objetivo, pregunta, tarjeta: b.tarjeta, userId: user?.id ?? null });
        const partes = partesSistema({ md: CRITERIO_MD, herramientas: datos.herramientas, perfil: datos.perfil, paso: textoPaso(paso), historial: historialValido(b.historial) });
        let ultimo = "";
        const respondidas = respondidasValidas(b.respondidas);
        const ctx = {
          ...datos.operador,
          faltan: FALTAN.filter(([k]) => !respondidas.includes(k)).map(([, t]) => t),
          vista: vistaValida(b.vista), propuestas: propuestasValidas(b.propuestas), guionCompleto: paso === "cierre", respondidas,
          tresVistos: b.tresVistos === true, sinCuenta: !user,
        };
        const r = await ejecutarTurno({
          herramientas: { ctx, alBuscando: () => enviar({ t: "buscando" }) },
          cliente: new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }), md: CRITERIO_MD, partes, pregunta, perfil: datos.perfilDatos, yaHechas: hechasValidas(b.hechas), yaDicho: historialValido(b.historial).map((t) => t.a), dichoPorLaPersona: historialValido(b.historial).map((t) => t.q), paso, signal: corte.signal, plazoMs: LIMITE_MS - (Date.now() - t0) - 300,
          alDelta: (t) => { if (t && t !== ultimo) { ultimo = t; enviar({ t: "delta", texto: t }); } },
        });
        enviar({ t: "fin", visible: r.visible, pregunta: r.pregunta, reemplazada: r.reemplazada, contacto: r.contacto, opciones: r.opciones, comandos: r.comandos.filter(validarComando), afinar: r.afinar.filter((o) => validarComando(o.comando)), comparacion: r.comparacion, opcionesComparacion: r.opcionesComparacion.filter((o) => validarComando(o.comando)).map((o) => ({ ...o, afinar: (o.afinar ?? []).filter((x) => validarComando(x.comando)) })), propuesta: r.propuesta });
        const sinRespuesta = r.sinRespuesta;
        await anotarPregunta(admin, { sesion_hash: sesion, ip_hash: huella.ip, paso, fila: r.clave, sin_respuesta: sinRespuesta, pregunta: sinRespuesta ? pregunta : null, costo_usd: Math.round(r.costoUSD * 1e5) / 1e5, ms: Date.now() - t0, es_prueba: true });
      } catch (e) {
        enviar({ t: "error", motivo: corte.signal.aborted ? "tiempo" : "fallo" });
        if (!corte.signal.aborted) captureApiError(e, { ruta: "POST /api/asesoria/preguntar", operacion: "turno", userId: null });
        await anotarPregunta(admin, { sesion_hash: sesion, ip_hash: huella.ip, paso, fila: corte.signal.aborted ? "tiempo" : "error", sin_respuesta: false, pregunta: null, ms: Date.now() - t0, es_prueba: true });
      } finally {
        clearTimeout(reloj);
        ctrl.close();
      }
    },
  });
  return new Response(cuerpo, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}

/** Las preguntas del guion que dicen el tope, y cómo se nombran cuando faltan. */
const FALTAN: readonly (readonly [string, string])[] = [["renta", "su renta"], ["edad", "su edad"], ["pie", "su pie"], ["deudas", "sus deudas"]];
function respondidasValidas(x: unknown): string[] {
  return Array.isArray(x) ? x.filter((k): k is string => typeof k === "string" && /^[a-zA-Z0-9]{1,20}$/.test(k)).slice(0, 20) : [];
}
/** Lo que muestra la vista de Franco: solo el NOMBRE del lugar (se vuelve a buscar en el servidor) y el filtro. */
function vistaValida(x: unknown): { lugar: string | null; filtro: FiltroZona } | null {
  const v = x as { lugar?: unknown; filtro?: unknown } | null;
  if (!v || typeof v !== "object") return null;
  const f = (v.filtro ?? {}) as { dormitorios?: unknown; solos?: unknown; maxUF?: unknown };
  const filtro: FiltroZona = {};
  if (Array.isArray(f.dormitorios)) filtro.dormitorios = f.dormitorios.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6).slice(0, 7);
  if (f.solos === true) filtro.solos = true;
  if (typeof f.maxUF === "number" && Number.isFinite(f.maxUF) && f.maxUF > 0) filtro.maxUF = f.maxUF;
  return { lugar: typeof v.lugar === "string" ? v.lugar.slice(0, 60) : null, filtro };
}
function propuestasValidas(x: unknown): PropuestaHilo[] {
  if (!Array.isArray(x)) return [];
  return x.filter((p): p is PropuestaHilo => !!p && typeof (p as PropuestaHilo).pedido === "string" && typeof (p as PropuestaHilo).alternativa === "string")
    .slice(-6).map((p) => ({ pedido: p.pedido.slice(0, 60), alternativa: p.alternativa.slice(0, 60) }));
}
