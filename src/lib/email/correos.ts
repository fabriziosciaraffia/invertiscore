// ─────────────────────────────────────────────────────────────────────────────
// Los correos de Franco, como funciones puras (29-sep-2026): cada una devuelve { subject, html } en
// la plantilla clara. `email.ts` solo los manda (con sus tags para el webhook de Resend); la página
// de previews (/dev/correos) y el tier CORREOS los renderizan sin red. Todo lo que viene de la
// persona (nombre, correo, motivo) pasa por escaparHtml.
// Copy en tuteo, voz de Franco. Revisado y aprobado por Fabrizio el 01-oct-2026 (con cambios en el
// carrito abandonado, la bienvenida, el pago del pack y la boleta).
// ─────────────────────────────────────────────────────────────────────────────
import { escaparHtml, LEGAL, plantillaClara, TINTA } from "./plantilla-clara";
import { etiquetaVeredicto } from "@/lib/veredicto-etiqueta";
import { BIENVENIDA } from "@/app/dashboard/bienvenida-copy";
import { COMO_ENTRAR, textoVence } from "@/lib/guia/semanal";
import { REGALO_COPY } from "@/lib/regalo-alta";
import { REFERIDO_COPY, TOPE_PREMIOS_REFERIDO, enlaceInvitacion, textoEnlaceInvitacion } from "@/lib/referido";
import { AUMENTO_COPY } from "@/lib/planes";
import { URL_INVIERTE } from "@/lib/invierte-v2/destino";
import { BOTON_CAMBIOS, asuntoCambios, parrafoDepto, type DeptoConCambios } from "@/lib/invierte-v2/cambios";
import { CORREO_PREAPROB, URL_PREAPROBACION } from "@/lib/invierte-v2/preaprobacion";
import { CORREO_OFERTA, urlCorreoOferta, type EventoOferta } from "@/lib/invierte-v2/b4-correo";

/** La tríada que el dashboard dibuja después de «te dice si conviene:»; en el correo, en palabras. */
const TRIADA = "Comprar, Ajustar o Buscar otro";

export interface Correo {
  subject: string;
  html: string;
}

const SITIO = "https://refranco.ai";

export function saludoDe(nombre: string | null | undefined): string {
  const primero = (nombre ?? "").trim().split(/\s+/)[0] ?? "";
  return primero ? `Hola ${escaparHtml(primero)},` : "Hola,";
}

const enlace = (url: string, texto: string) => `<a href="${url}" style="color: ${TINTA}; text-decoration: underline;">${texto}</a>`;

export const clp = (n: number) => `$${Math.round(n).toLocaleString("es-CL")}`;

const fechaLarga = (d: Date | string) =>
  new Date(d).toLocaleDateString("es-CL", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Santiago" });

// ── Cobro de suscripción rechazado ───────────────────────────────────────────
// mismo contenido; «no pudimos procesar el cobro» → «no pudimos cobrar»; el aviso de
// la gracia va en la nota de tinta (antes, caja con filete rojo); el botón sin flecha.
// 05-nov-2026 (auditoría de promesas parte 2): el botón ya no lleva a /pricing —de ahí salía una SEGUNDA suscripción con la
// primera viva— sino a cambiar la tarjeta (/cuenta/tarjeta), que cierra la anterior en Flow antes de abrir la nueva. Y si
// lo que rechazó fue el PRIMER cobro, no dice «tu suscripción» como si ya se hubiera pagado: dice que el plan no se activó.
export function correoPagoFallido(p: { nombre: string | null; graciaHasta: Date | string; primerCobro?: boolean; sitio?: string }): Correo {
  const sitio = p.sitio ?? SITIO;
  const boton = { texto: "Cambiar la tarjeta", url: `${sitio}/cuenta/tarjeta` };
  if (p.primerCobro) {
    return {
      subject: "El primer cobro de tu plan no pasó",
      html: plantillaClara({
        titulo: "El primer cobro de tu plan no pasó",
        preencabezado: "Tu plan no se activó. Puedes cambiar la tarjeta.",
        titular: "El primer cobro no pasó",
        parrafos: [`${saludoDe(p.nombre)} Flow intentó hacer el primer cobro del plan y tu tarjeta lo rechazó: tu plan no se activó. Suele ser algo simple: una tarjeta vencida, sin cupo o un rechazo del banco.`],
        nota: `Cambia la tarjeta antes del <b>${fechaLarga(p.graciaHasta)}</b> y el plan se activa con el cobro.`,
        boton,
        despues: ["Si no haces nada, el plan se cancela ese día y no se te cobra nada."],
      }),
    };
  }
  return {
    subject: "Tu pago no se procesó — tienes unos días para actualizarlo",
    html: plantillaClara({
      titulo: "Tu pago no se procesó",
      preencabezado: `Mantienes tu acceso hasta el ${fechaLarga(p.graciaHasta)}.`,
      titular: "Tu pago no se procesó",
      parrafos: [`${saludoDe(p.nombre)} no pudimos cobrar tu suscripción. Suele ser algo simple: una tarjeta vencida, sin cupo o un rechazo del banco.`],
      nota: `Mantienes tu acceso hasta el <b>${fechaLarga(p.graciaHasta)}</b>. Cambia la tarjeta antes de esa fecha para no perderlo.`,
      boton,
      despues: ["Si no haces nada, el plan se cancela ese día y conservas los créditos que te queden."],
    }),
  };
}

// ── Tarjeta registrada (el alta de la suscripción) ──────────────────────────
// 05-nov-2026 (auditoría de promesas parte 2, decisión de Fabrizio): registrar la tarjeta no es pagar. Antes el alta mandaba
// «Pago confirmado» horas antes de que Flow cobrara (≈5 h en el caso real), y si la tarjeta rechazaba el primer cobro, el
// «confirmado» ya estaba dicho. «Pago confirmado» y los análisis del mes salen con el primer cobro (process-charge.ts).
export function correoTarjetaRegistrada(p: { nombre: string | null; plan: string; sitio?: string }): Correo {
  const sitio = p.sitio ?? SITIO;
  return {
    subject: `Tarjeta registrada — ${p.plan}`,
    html: plantillaClara({
      titulo: "Tarjeta registrada",
      preencabezado: "Tu plan se activa con el primer cobro, en las próximas horas.",
      titular: "Tarjeta registrada",
      parrafos: [
        `${saludoDe(p.nombre)} tu tarjeta quedó registrada para el <b>${escaparHtml(p.plan)}</b>. Tu plan se activa con el primer cobro, en las próximas horas.`,
        "Cuando Flow haga el cobro te llega «Pago confirmado» con tus créditos del mes. Si la tarjeta lo rechaza, te lo decimos por correo.",
      ],
      boton: { texto: "Ver mi cuenta", url: `${sitio}/cuenta` },
      legal: `Pagos procesados de forma segura por Flow.cl.<br>${LEGAL}`,
    }),
  };
}

// ── Carrito abandonado (single o plan; el pack no: vence y no vuelve) ────────
// mismo copy; el botón sin flecha.
// LA COMPRA A MEDIAS (05-nov-2026, compra.ts › rutaRetomarCompra): el botón lleva a esa compra, no a /pricing.
export function correoCheckoutAbandonado(p: { nombre: string | null; producto: string; tipo: "single" | "plan"; sitio?: string; retomar?: string }): Correo {
  const sitio = p.sitio ?? SITIO;
  const producto = `<b>${escaparHtml(p.producto)}</b>`;
  const intro =
    p.tipo === "plan"
      ? `${saludoDe(p.nombre)} empezaste a suscribirte a ${producto} y no alcanzaste a terminar el pago. Sin apuro: tu plan sigue ahí cuando quieras retomarlo.`
      : `${saludoDe(p.nombre)} empezaste a comprar ${producto} y no alcanzaste a terminar el pago. Sin apuro: tu compra sigue ahí cuando quieras retomarla.`;
  return {
    subject: "¿Quedó algo pendiente?",
    html: plantillaClara({
      titulo: "¿Quedó algo pendiente?",
      preencabezado: "Tu compra quedó a medio camino. Sin apuro: sigue ahí cuando quieras.",
      titular: "¿Quedó algo pendiente?",
      parrafos: [intro, "Si tuviste algún problema con el pago o quieres preguntarnos algo antes de decidir, responde este correo. Franco es directo: no hay letra chica."],
      boton: { texto: "Retomar mi compra", url: `${sitio}${p.retomar ?? "/pricing"}` },
    }),
  };
}

// ── Eliminación de cuenta, a la persona ──────────────────────────────────────
// el titular deja de ser el saludo («Hola X,») y pasa a «Recibimos tu solicitud»; el
// saludo abre el primer párrafo. Los dos rótulos en mono («QUÉ PASA AHORA», «¿FUE UN ERROR?») se
// vuelven frases en negrita. Sin botón: no hay una acción principal.
// 05-nov-2026 (auditoría de promesas parte 2): al pedirlo se detienen los correos y se cancela el plan en Flow, aunque el
// borrado sea manual; el correo lo dice. Si Flow no confirmó la cancelación (planCancelado: false), no lo afirma.
export function correoEliminacionUsuario(p: { nombre: string | null; planCancelado?: boolean }): Correo {
  return {
    subject: "Recibimos tu solicitud de eliminación de cuenta",
    html: plantillaClara({
      titulo: "Recibimos tu solicitud de eliminación de cuenta",
      preencabezado: "Qué va a pasar con tu cuenta y tus datos.",
      titular: "Recibimos tu solicitud",
      parrafos: [
        `${saludoDe(p.nombre)} recibimos tu solicitud para eliminar tu cuenta de Franco. Queremos que sepas exactamente qué va a pasar.`,
        p.planCancelado === false
          ? "<b>Desde ya.</b> Dejamos de mandarte correos. Tu plan todavía no quedó cancelado en Flow; lo cancelamos a mano."
          : "<b>Desde ya.</b> Dejamos de mandarte correos, y si tenías un plan, quedó cancelado en Flow: no se te cobra nada más.",
        "<b>Qué pasa ahora.</b> Vamos a eliminar de forma permanente tu cuenta y todos tus datos asociados: tus deptos, tu saldo disponible y tu información de perfil. Te confirmamos a este mismo correo cuando el proceso esté completo.",
        `<b>¿Fue un error?</b> Si no hiciste esta solicitud o cambiaste de opinión, escríbenos a ${enlace("mailto:hola@refranco.ai", "hola@refranco.ai")} lo antes posible. Una vez eliminada, la información no se puede recuperar.`,
      ],
      legal: "Este es un correo sobre la seguridad de tu cuenta en Franco.",
    }),
  };
}

// ── Eliminación de cuenta, aviso interno a hola@ ─────────────────────────────
// el titular pierde el rojo; los ids y montos pierden el mono.
export function correoEliminacionInterna(p: { email: string; userId: string; solicitadaEl: string; analisis: number; creditos: number; motivo?: string; flow?: string; correos?: string }): Correo {
  return {
    subject: "Solicitud de eliminación de cuenta",
    html: plantillaClara({
      titulo: "Solicitud de eliminación de cuenta",
      preencabezado: `${p.email} pidió eliminar su cuenta.`,
      titular: "Solicitud de eliminación de cuenta",
      parrafos: ["Un usuario pidió eliminar su cuenta. Procesa la baja y la eliminación de sus datos."],
      detalle: {
        titulo: "Datos del usuario",
        filas: [
          { etiqueta: "Correo", valor: escaparHtml(p.email) },
          { etiqueta: "User ID", valor: escaparHtml(p.userId) },
          { etiqueta: "Fecha de la solicitud", valor: escaparHtml(p.solicitadaEl) },
          { etiqueta: "Motivo", valor: p.motivo && p.motivo.trim() ? escaparHtml(p.motivo.trim()) : "No especificado" },
          { etiqueta: "Análisis creados", valor: String(p.analisis) },
          { etiqueta: "Créditos restantes", valor: String(p.creditos) },
          // 05-nov-2026: lo que ya pasó al pedirlo (la baja de la cuenta sigue siendo manual).
          { etiqueta: "Suscripción en Flow", valor: escaparHtml(p.flow ?? "—") },
          { etiqueta: "Correos", valor: escaparHtml(p.correos ?? "—") },
        ],
      },
      legal: "Correo interno de Franco. Procesar la baja y la eliminación de datos según la política de retención.",
    }),
  };
}

// ── Avisos internos de pago (a hola@) ────────────────────────────────────────
// antes salían directo con `new Resend` (sin tags ni evento) y en oscuro; ahora pasan por
// enviarCorreo. El estado del pago fallido pierde el rojo; los montos y la orden, el mono.
export function correoAlertaPago(p: { producto: string; monto: number; email: string; fecha: string; orden: string; analysisId?: string | null; sitio?: string }): Correo {
  const sitio = p.sitio ?? SITIO;
  const filas = [
    { etiqueta: "Producto", valor: escaparHtml(p.producto) },
    { etiqueta: "Monto", valor: clp(p.monto) },
    { etiqueta: "Correo", valor: escaparHtml(p.email) },
    { etiqueta: "Fecha", valor: escaparHtml(p.fecha) },
    { etiqueta: "Orden", valor: escaparHtml(p.orden) },
  ];
  if (p.analysisId) filas.push({ etiqueta: "Análisis", valor: enlace(`${sitio}/analisis/${encodeURIComponent(p.analysisId)}`, "Ver") });
  return {
    subject: `💰 Nuevo pago: ${p.producto} — ${clp(p.monto)}`,
    html: plantillaClara({
      titulo: "Nuevo pago confirmado",
      preencabezado: `${p.producto} · ${clp(p.monto)}`,
      titular: "Nuevo pago confirmado",
      parrafos: [],
      detalle: { filas },
      legal: "Aviso interno de Franco.",
    }),
  };
}

export function correoAlertaPagoFallido(p: { estado: "Rechazado" | "Anulado"; producto: string; monto: number; email: string; fecha: string; orden: string }): Correo {
  return {
    subject: `⚠️ Pago fallido: ${p.producto} — ${clp(p.monto)}`,
    html: plantillaClara({
      titulo: "Pago fallido",
      preencabezado: `${p.estado} · ${p.producto} · ${clp(p.monto)}`,
      titular: "Pago fallido",
      parrafos: [],
      detalle: {
        filas: [
          { etiqueta: "Estado", valor: p.estado },
          { etiqueta: "Producto", valor: escaparHtml(p.producto) },
          { etiqueta: "Monto", valor: clp(p.monto) },
          { etiqueta: "Correo", valor: escaparHtml(p.email) },
          { etiqueta: "Fecha", valor: escaparHtml(p.fecha) },
          { etiqueta: "Orden", valor: escaparHtml(p.orden) },
        ],
      },
      legal: "Aviso interno de Franco.",
    }),
  };
}

/**
 * Alerta interna de un cron (29-sep-2026): a hola@ cuando una corrida falla en todo o en parte, o
 * cuando la vigilancia ve que un cron dejó de correr o de escribir lo que escribía.
 */
export function correoAlertaCron(p: { cron: string; problema: string; detalle: string[]; resuelto?: boolean }): Correo {
  // El correo de una falla que se resolvió (14-dic-2026, alertas-lectura.ts): un solo correo, con su asunto propio.
  if (p.resuelto) {
    return {
      subject: `Resuelto: ${p.cron}`,
      html: plantillaClara({
        titulo: "Resuelto",
        preencabezado: `${p.cron} · ${p.problema}`,
        titular: `Se resolvió lo avisado de ${escaparHtml(p.cron)}`,
        parrafos: [],
        detalle: { filas: [{ etiqueta: "Cron", valor: escaparHtml(p.cron) }, { etiqueta: "Qué pasó", valor: escaparHtml(p.problema) }] },
        legal: "Aviso interno de Franco.",
      }),
    };
  }
  const filas = [
    { etiqueta: "Cron", valor: escaparHtml(p.cron) },
    { etiqueta: "Qué pasó", valor: escaparHtml(p.problema) },
    ...p.detalle.map((d, i) => ({ etiqueta: i === 0 ? "Detalle" : "", valor: escaparHtml(d) })),
  ];
  return {
    subject: `🚨 Cron con problemas: ${p.cron}`,
    html: plantillaClara({
      titulo: "Cron con problemas",
      preencabezado: `${p.cron} · ${p.problema}`,
      titular: `El cron ${escaparHtml(p.cron)} necesita revisión`,
      parrafos: [],
      detalle: { filas },
      legal: "Aviso interno de Franco.",
    }),
  };
}

/** El resumen del día de los crons de varias corridas (15-oct-2026, cron-alertas.ts › regla 4): lo que quedó sin
 *  resolver al cierre, un correo por día, en la primera vigilancia del día siguiente. */
export function correoResumenCrons(p: { fecha: string; items: Array<{ cron: string; texto: string }> }): Correo {
  return {
    subject: `🚨 Crons sin resolver al cierre del ${p.fecha}`,
    html: plantillaClara({
      titulo: "Crons sin resolver",
      preencabezado: `${p.items.length} sin resolver al cierre del ${p.fecha}`,
      titular: "Lo que quedó sin resolver al cierre del día",
      parrafos: [],
      detalle: { filas: p.items.map((i) => ({ etiqueta: escaparHtml(i.cron), valor: escaparHtml(i.texto) })) },
      legal: "Aviso interno de Franco.",
    }),
  };
}

// ── «Quiero verlo» · el aviso a la persona (01-oct-2026) ──────────────────────
// Copy fijado por Fabrizio. Sale al tocar «Quiero verlo», después de chequear que el aviso siga
// publicado (src/lib/guia/quiero-verlo.ts). Sin titular: el saludo abre. Sin ofrecer ayuda con la
// visita ni con la negociación.
/** El asunto del correo del aviso; también lo dice la pantalla cuando se vuelve a tocar «Quiero verlo» (19-oct-2026). */
export function asuntoAvisoPedido(comuna: string): string {
  return `El depto de ${comuna} que viste`;
}

export function correoAvisoPedido(p: { nombre: string | null; comuna: string; url: string; veredicto: string | null; flujo: number | null }): Correo {
  const asunto = asuntoAvisoPedido(p.comuna);
  const primero = (p.nombre ?? "").trim().split(/\s+/)[0] ?? "";
  const saludo = primero ? `Hola, ${escaparHtml(primero)}:` : "Hola:";
  const v = p.veredicto ? etiquetaVeredicto(p.veredicto, "frase") : null;
  const flujo = p.flujo != null ? `${p.flujo < 0 ? "−" : "+"}${clp(Math.abs(p.flujo))} al mes` : null;
  const analisis = v ? `Franco lo analizó con tu pie y tu plazo: ${[v, flujo].filter(Boolean).join(", ")}.` : null;
  return {
    subject: asunto,
    html: plantillaClara({
      titulo: asunto,
      preencabezado: "Acá está el aviso del depto que pediste.",
      parrafos: [saludo, "Acá está el aviso del depto que pediste."],
      boton: { texto: "Ver el aviso", url: escaparHtml(p.url) },
      despues: [
        ...(analisis ? [analisis] : []),
        "Antes de visitarlo, confirma con quien lo publica que sigue disponible y que el precio es el publicado.",
        "Franco",
      ],
    }),
  };
}

// ── Bienvenida ───────────────────────────────────────────────────────────────
// «Ya estás en Franco» (01-oct-2026): el cuerpo son los dos bloques del dashboard vacío (los mismos
// textos, de bienvenida-copy.ts), sin «Cómo funciona». Sin «tu primer análisis es gratis»: este
// correo sale cuando la persona crea su primer análisis con sesión, y ese análisis ya usó el crédito.
// EL REGALO (16-oct-2026, regalo-alta.ts): si la cuenta nació con su análisis de regalo, el correo lo dice con su fecha.
// ── Tu invitado hizo su primer análisis (16-oct-2026, la puerta C; el disparador desde el 05-nov-2026) ──────────────────────────────
// A quien invitó, cuando su invitado hace su primer análisis: el análisis más, cuándo vence, cuántos lleva de cinco y, si le
// quedan, su enlace para invitar a otro.
export function correoPremioReferido(p: { nombre: string | null; vence: string; pagados: number; codigo: string | null; sitio?: string }): Correo {
  const sitio = p.sitio ?? SITIO;
  const quedan = p.pagados < TOPE_PREMIOS_REFERIDO && p.codigo;
  return {
    subject: REFERIDO_COPY.correoAsunto,
    html: plantillaClara({
      titulo: REFERIDO_COPY.correoAsunto,
      preencabezado: REFERIDO_COPY.correoTexto,
      titular: REFERIDO_COPY.correoTitular,
      parrafos: [
        `${saludoDe(p.nombre)} ${escaparHtml(REFERIDO_COPY.correoCuerpo)} <b>${escaparHtml(textoVence(p.vence))}</b>`,
        escaparHtml(REFERIDO_COPY.correoQuedan(p.pagados)),
      ],
      boton: { texto: REFERIDO_COPY.correoBoton, url: `${sitio}/analisis/nuevo-v4` },
      despues: quedan ? [`${escaparHtml(REFERIDO_COPY.invitaTexto)} ${enlace(enlaceInvitacion(sitio, p.codigo!), textoEnlaceInvitacion(p.codigo!))}`] : [],
    }),
  };
}

// ── Tu plan ahora trae 20 (19-oct-2026, decisión de Fabrizio; lib/planes.ts) ──────────────────────────────────────────
// A quien tenía el plan de 10, en el cobro de su renovación que le entrega el primer lote de 20: el aumento, al mismo
// precio, sin que tenga que hacer nada. Sale una vez (process-charge › correspondeAvisoAumento).
export function correoPlanAumento(p: { nombre: string | null; precio: string; sitio?: string }): Correo {
  const sitio = p.sitio ?? SITIO;
  return {
    subject: AUMENTO_COPY.asunto,
    html: plantillaClara({
      titulo: AUMENTO_COPY.asunto,
      preencabezado: AUMENTO_COPY.cuerpo(p.precio),
      titular: AUMENTO_COPY.titular,
      parrafos: [
        `${saludoDe(p.nombre)} ${escaparHtml(AUMENTO_COPY.cuerpo(p.precio))}`,
        escaparHtml(AUMENTO_COPY.acumulan),
      ],
      boton: { texto: AUMENTO_COPY.boton, url: `${sitio}/analisis/nuevo-v4` },
    }),
  };
}

/** `comparables` (05-nov-2026): la cifra en vivo (comparables-vivos.ts); sin ella, el respaldo de stats.ts. */
export function correoBienvenida(p: { nombre: string | null; sitio?: string; regaloVence?: string | null; comparables?: string }): Correo {
  const sitio = p.sitio ?? SITIO;
  const [analiza, oportunidades] = BIENVENIDA.hace;
  return {
    subject: "Ya estás en Franco",
    html: plantillaClara({
      titulo: "Ya estás en Franco",
      preencabezado: BIENVENIDA.titular,
      titular: "Ya estás en Franco",
      parrafos: [
        `<b>${escaparHtml(analiza.titulo)}</b> ${escaparHtml(analiza.texto(p.comparables))} ${TRIADA}.`,
        `<b>${escaparHtml(oportunidades.titulo)}</b> ${escaparHtml(oportunidades.texto())}`,
        ...(p.regaloVence ? [`<b>${escaparHtml(REGALO_COPY.cargado)}</b> ${escaparHtml(textoVence(p.regaloVence))}`] : []),
        // Cómo se vuelve a entrar (13-oct-2026): la cuenta no tiene contraseña.
        escaparHtml(COMO_ENTRAR),
      ],
      boton: { texto: "Analizar un depto", url: `${sitio}/analisis/nuevo-v4` },
    }),
  };
}

// ── Tu análisis está listo ───────────────────────────────────────────────────
// sin la imagen /api/og/veredicto (oscura, del informe viejo, imprimía el resumen del
// motor «Es una buena oportunidad de inversión»): el veredicto y el score van en texto, que se lee
// con las imágenes bloqueadas. Sin «escenarios de salida» ni el rótulo en mono.
export function correoInformeListo(p: {
  nombre: string | null;
  titulo: string;
  score: number;
  veredicto: string;
  analysisId: string;
  ambas?: { ltrId: string; strId: string };
  sitio?: string;
}): Correo {
  const sitio = p.sitio ?? SITIO;
  const primero = (p.nombre ?? "").trim().split(/\s+/)[0] ?? "";
  if (p.ambas) {
    return {
      subject: "Tu comparativa está lista",
      html: plantillaClara({
        titulo: "Tu comparativa está lista",
        preencabezado: "Renta larga o renta corta: Franco ya tiene una posición.",
        titular: primero ? `${escaparHtml(primero)}, tu comparativa está lista` : "Tu comparativa está lista",
        parrafos: ["Franco corrió los dos escenarios sobre tu propiedad, arriendo tradicional y renta corta, y tiene una posición sobre cuál conviene."],
        boton: { texto: "Ver mi comparativa", url: `${sitio}/analisis/comparativa?ltr=${encodeURIComponent(p.ambas.ltrId)}&str=${encodeURIComponent(p.ambas.strId)}` },
      }),
    };
  }
  return {
    subject: `Tu análisis está listo — ${p.titulo}`,
    html: plantillaClara({
      titulo: "Tu análisis está listo",
      preencabezado: `${etiquetaVeredicto(p.veredicto, "frase", p.veredicto)} · Franco Score ${p.score}`,
      titular: primero ? `${escaparHtml(primero)}, tu análisis está listo` : "Tu análisis está listo",
      parrafos: ["Franco cruzó tu depto con datos reales de mercado. Este es el veredicto; el informe completo te espera en tu cuenta."],
      detalle: {
        filas: [
          { etiqueta: "Depto", valor: escaparHtml(p.titulo) },
          { etiqueta: "Veredicto", valor: etiquetaVeredicto(p.veredicto, "frase", p.veredicto) },
          { etiqueta: "Franco Score", valor: String(Math.round(p.score)) },
        ],
      },
      boton: { texto: "Ver mi análisis", url: `${sitio}/analisis/${encodeURIComponent(p.analysisId)}` },
    }),
  };
}

// ── Pago confirmado ──────────────────────────────────────────────────────────
// el pack decía «1 análisis» (caía en la compra única): ahora dice la capacidad del
// producto (3). «Qué incluye» ya no promete «escenarios de salida (venta y refinanciamiento)»:
// dice lo que trae el informe de hoy. El detalle sin mono; el botón sin flecha.
export function correoPagoConfirmado(p: {
  nombre: string | null;
  producto: string;
  desbloquea: string;
  incluye: string[];
  monto: number;
  fecha: string;
  boton: { texto: string; url: string };
  despues?: string[];
}): Correo {
  return {
    subject: `Pago confirmado — ${p.producto}`,
    html: plantillaClara({
      titulo: "Pago confirmado",
      preencabezado: `${p.producto} · ${clp(p.monto)}`,
      titular: "Pago confirmado",
      parrafos: [`${saludoDe(p.nombre)} ${p.desbloquea}`, `<b>Qué incluye.</b> ${p.incluye.map(escaparHtml).join(". ")}.`],
      detalle: {
        filas: [
          { etiqueta: "Producto", valor: escaparHtml(p.producto) },
          { etiqueta: "Monto", valor: clp(p.monto) },
          { etiqueta: "Fecha", valor: escaparHtml(p.fecha) },
        ],
      },
      boton: p.boton,
      ...(p.despues ? { despues: p.despues.map(escaparHtml) } : {}),
      legal: `Pago procesado de forma segura por Flow.cl. Este es un comprobante de tu compra.<br>${LEGAL}`,
    }),
  };
}

// ── Boleta electrónica ───────────────────────────────────────────────────────
// un solo botón («Ver boleta»): la regla nueva es un botón por correo. Antes eran dos
// botones rojos iguales (excepción aprobada para replicar OpenFactura) que llevaban a la MISMA URL;
// la factura queda como frase con su enlace, a esa misma página.
export function correoBoleta(p: { para: string; folio: number | string; monto: number; fechaEmision: string; autoservicioUrl: string; concepto?: { label: string; frase: string }; producto?: string; sitio?: string }): Correo {
  const url = p.autoservicioUrl || (p.sitio ?? SITIO);
  const [y, m, d] = p.fechaEmision.split("-").map(Number);
  const fecha = !Number.isNaN(y) ? new Date(y, (m ?? 1) - 1, d ?? 1).toLocaleDateString("es-CL", { day: "numeric", month: "long", year: "numeric" }) : p.fechaEmision;
  return {
    subject: `Tu boleta electrónica N° ${p.folio} — refranco.ai`,
    html: plantillaClara({
      titulo: "Tu boleta electrónica",
      preencabezado: `Boleta N° ${p.folio} por ${clp(p.monto)}, en PDF y XML.`,
      titular: "Tu boleta electrónica",
      parrafos: [`Acá está tu boleta por ${escaparHtml(p.producto || p.concepto?.label || "tu compra en Franco")}. La tienes adjunta en PDF y XML, y también puedes verla en línea.`],
      detalle: {
        filas: [
          { etiqueta: "Documento", valor: `Boleta electrónica N° ${escaparHtml(String(p.folio))}` },
          { etiqueta: "Concepto", valor: escaparHtml(p.concepto?.label || "Crédito") },
          { etiqueta: "Emitida", valor: escaparHtml(fecha) },
          { etiqueta: "Para", valor: escaparHtml(p.para) },
          { etiqueta: "Total", valor: clp(p.monto) },
        ],
      },
      boton: { texto: "Ver boleta", url },
      despues: [`¿Necesitas factura? ${enlace(url, "Ingresa tus datos de facturación")} y la generas en línea; eso deja sin efecto esta boleta.`],
      legal: `Documento tributario electrónico emitido ante el SII. Adjuntamos el PDF y el XML de tu boleta.<br>${LEGAL}`,
    }),
  };
}

// ── Supabase Auth: restablecer contraseña y cambio de correo ─────────────────
// Se generan a docs/emails/ con scripts/emails/generar-supabase-codigo.ts y se pegan en el panel de
// Supabase. Llevan los marcadores de Supabase tal cual.
// copy nuevo (hoy esas plantillas no se ven en el repo).
export function correoRestablecerSupabase(): string {
  return plantillaClara({
    titulo: "Restablece tu contraseña de Franco",
    preencabezado: "El enlace para elegir una contraseña nueva. Vale una hora.",
    titular: "Restablece tu contraseña",
    parrafos: ["Pediste cambiar la contraseña de tu cuenta en Franco. El enlace vale una hora."],
    boton: { texto: "Elegir una contraseña nueva", url: "{{ .ConfirmationURL }}" },
    despues: ["Si no lo pediste, no hagas nada: tu contraseña sigue igual."],
    legal: "Este es un correo sobre la seguridad de tu cuenta en Franco.",
  });
}

export function correoCambioCorreoSupabase(): string {
  return plantillaClara({
    titulo: "Confirma tu correo nuevo en Franco",
    preencabezado: "Confirma el cambio de correo de tu cuenta en Franco.",
    titular: "Confirma tu correo nuevo",
    parrafos: ["Pediste cambiar el correo de tu cuenta en Franco de {{ .Email }} a {{ .NewEmail }}. Confírmalo con el botón."],
    boton: { texto: "Confirmar el cambio", url: "{{ .ConfirmationURL }}" },
    despues: [`Si no lo pediste, no hagas nada y escríbenos a ${enlace("mailto:hola@refranco.ai", "hola@refranco.ai")}.`],
    legal: "Este es un correo sobre la seguridad de tu cuenta en Franco.",
  });
}

// ── Invierte con Franco: la inscripción, a hola@ (11-nov-2026, goal «Pronto: Invierte con Franco») ───────────────────────
// Cada inscripción llega al buzón de Franco con el depto, las respuestas y cómo contactar a la persona. Las de «este mes» con el
// asunto marcado (invierte.ts › asuntoInscripcion). Interno: sale aunque la persona se haya dado de baja.
export function correoInscripcionInvierte(p: {
  asunto: string;
  persona: string;
  correo: string | null;
  whatsapp: string;
  linea: string | null;
  precioUF: number | null;
  veredicto: string | null;
  score: number | null;
  urgencia: string;
  pie: string;
  pieUF: number | null;
  origen: string;
  campana: string;
  avisoId: string;
  analysisId: string | null;
  repetida: boolean;
  sitio?: string;
}): Correo {
  const sitio = p.sitio ?? SITIO;
  const v = p.veredicto ? `${etiquetaVeredicto(p.veredicto, "frase")}${p.score != null ? ` · ${p.score}` : ""}` : "—";
  const wa = p.whatsapp.replace(/^\+/, "");
  return {
    subject: p.asunto,
    html: plantillaClara({
      titulo: p.asunto,
      preencabezado: `${p.persona} quiere invertir con Franco.`,
      titular: p.repetida ? "Inscripción actualizada" : "Nueva inscripción",
      parrafos: [`${escaparHtml(p.persona)} se inscribió en Invierte con Franco${p.repetida ? " (ya estaba inscrito en este depto; estas son sus respuestas nuevas)" : ""}.`],
      detalle: {
        filas: [
          { etiqueta: "Depto", valor: escaparHtml([p.linea, p.precioUF != null ? `UF ${Math.round(p.precioUF).toLocaleString("es-CL")}` : null].filter(Boolean).join(" · ") || p.avisoId) },
          { etiqueta: "Veredicto", valor: escaparHtml(v) },
          { etiqueta: "¿Cuándo compra?", valor: escaparHtml(p.urgencia) },
          { etiqueta: `¿Tiene el pie${p.pieUF != null ? ` de UF ${p.pieUF.toLocaleString("es-CL")}` : ""}?`, valor: escaparHtml(p.pie) },
          { etiqueta: "WhatsApp", valor: enlace(`https://wa.me/${escaparHtml(wa)}`, escaparHtml(p.whatsapp)) },
          { etiqueta: "Correo", valor: p.correo ? enlace(`mailto:${escaparHtml(p.correo)}`, escaparHtml(p.correo)) : "—" },
          { etiqueta: "Desde", valor: escaparHtml(p.origen) },
          { etiqueta: "Campaña", valor: escaparHtml(p.campana) },
          { etiqueta: "Aviso", valor: escaparHtml(p.avisoId) },
        ],
      },
      boton: { texto: "Ver la lista en el panel", url: `${sitio}/admin/invierte` },
      despues: p.analysisId ? [`Su informe: ${enlace(`${sitio}/analisis/${escaparHtml(p.analysisId)}`, `${sitio}/analisis/${escaparHtml(p.analysisId)}`)}`] : [],
    }),
  };
}

// ── Invierte con Franco: el anuncio a la base (11-nov-2026, goal «Pronto: Invierte con Franco») ──────────────────────────
// A las cuentas activas que no se dieron de baja (scripts/invierte-anuncio.ts, que NO envía sin `--enviar`). Lleva a su
// selección, donde los usados que convienen traen el botón. Sin comisión, sin lista de servicios y sin plazo prometido.
export const ASUNTO_ANUNCIO_INVIERTE = "Pronto: invierte con Franco";
export function correoAnuncioInvierte(p: { nombre: string | null; urlSeleccion: string; urlBaja: string }): Correo {
  return {
    subject: ASUNTO_ANUNCIO_INVIERTE,
    html: plantillaClara({
      titulo: ASUNTO_ANUNCIO_INVIERTE,
      preencabezado: "Inscríbete en el depto que te interese y sé de los primeros.",
      titular: "Pronto: Invierte con Franco",
      parrafos: [
        `${saludoDe(p.nombre)} estamos preparando una forma nueva de invertir: todo lo que Franco sabe de un depto, puesto a trabajar en tu inversión, hasta el final.`,
        "En tu selección, los deptos usados que convienen traen ahora el botón «Invierte con Franco». Inscríbete en el que te interese y te avisamos apenas puedas invertir en él.",
      ],
      boton: { texto: "Ver mi selección", url: escaparHtml(p.urlSeleccion) },
      despues: [
        "Vas a ser de los primeros en saberlo.",
        `Si prefieres no recibir más correos de Franco, ${enlace(escaparHtml(p.urlBaja), "deja de recibirlos acá")}.`,
      ],
    }),
  };
}

// ── Invierte con Franco, comprador: la copia de la orden firmada (etapa 1, 18-nov-2026) ─────────────────────────────────
// Sale siempre al firmar, a quien firma, con el PDF adjunto. Es respaldo, no recordatorio. Transaccional: no la frenan la baja
// ni la eliminación pedida. Mientras el modo es «lista», solo la reciben las cuentas de la lista (correo-destino.ts).
export const ASUNTO_COPIA_ORDEN = "Tu orden de visita firmada";
/** El botón de la copia (18-nov-2026): la orden ya va adjunta, así que no dice «Ver mi orden»; sigue el recorrido. */
export const BOTON_COPIA_ORDEN = "Seguir con mi inversión";
export function correoCopiaOrden(p: { nombre: string | null; depto: string; fecha: string; sitio?: string }): Correo {
  const sitio = p.sitio ?? SITIO;
  return {
    subject: ASUNTO_COPIA_ORDEN,
    html: plantillaClara({
      titulo: ASUNTO_COPIA_ORDEN,
      preencabezado: "La copia de tu orden de visita y acompañamiento, en PDF.",
      titular: "Tu orden quedó firmada",
      parrafos: [
        `${saludoDe(p.nombre)} te dejamos adjunta la copia de tu orden de visita y acompañamiento, firmada el ${escaparHtml(p.fecha)}.`,
        `Partimos por el depto de ${escaparHtml(p.depto)}. La orden también queda guardada en tu cuenta.`,
      ],
      // La orden ya va adjunta: el botón no la repite, sigue el recorrido. Va a /invierte, la dirección única del flujo, que
      // decide según el estado de la persona (destino.ts › destinoInvierte; decisión de Fabrizio, 18-nov-2026).
      boton: { texto: BOTON_COPIA_ORDEN, url: `${sitio}${URL_INVIERTE}` },
      despues: ["Firmar no te obliga a comprar ni tiene costo. Solo pagas si compras un depto que te presentó Franco."],
    }),
  };
}

// ── Invierte con Franco: los cambios de la publicación en los deptos elegidos (entrega 2, 18-nov-2026) ───────────────────
// Uno por persona al día como mucho, con todos sus cambios relevantes (umbrales en cambios.ts). Textos aprobados por Fabrizio. El
// botón va a /invierte, la dirección única del flujo. Lo frena la eliminación pedida (correo-baja.ts).
export function correoCambiosInvierte(p: { nombre: string | null; deptos: DeptoConCambios[]; sitio?: string }): Correo {
  const sitio = p.sitio ?? SITIO;
  const asunto = asuntoCambios(p.deptos);
  const primero = (p.nombre ?? "").trim().split(/\s+/)[0] ?? "";
  const parrafos = p.deptos.map((d) => escaparHtml(parrafoDepto(d)));
  parrafos[0] = `${primero ? `Hola, ${escaparHtml(primero)}.` : "Hola."} ${parrafos[0] ?? ""}`;
  return {
    subject: asunto,
    html: plantillaClara({
      titulo: asunto,
      preencabezado: p.deptos.length === 1 ? "Cambió la publicación de un depto que elegiste." : "Cambió la publicación de deptos que elegiste.",
      titular: p.deptos.length === 1 ? "Cambió un depto que elegiste" : `Cambiaron ${p.deptos.length} deptos que elegiste`,
      parrafos,
      boton: { texto: BOTON_CAMBIOS, url: `${sitio}${URL_INVIERTE}` },
    }),
  };
}

/**
 * Invierte con Franco, la preaprobación revisada (entrega 3, 19-nov-2026): aprobada (botón a /invierte, la dirección única del
 * flujo) o por corregir (pide una acción puntual: botón a la pantalla de subir otra). Textos en invierte-v2/preaprobacion.ts.
 */
export function correoPreaprobacionInvierte(p: { nombre: string | null; sitio?: string } & ({ tipo: "aprobada"; banco: string; montoUF: number; vigenteHasta: string } | { tipo: "por_corregir"; motivo: string })): Correo {
  const sitio = p.sitio ?? SITIO;
  const primero = (p.nombre ?? "").trim().split(/\s+/)[0] ?? "";
  const hola = primero ? `Hola, ${escaparHtml(primero)}.` : "Hola.";
  const C = p.tipo === "aprobada" ? CORREO_PREAPROB.aprobada : CORREO_PREAPROB.por_corregir;
  const parrafo = p.tipo === "aprobada"
    ? CORREO_PREAPROB.aprobada.parrafo({ banco: p.banco, montoUF: p.montoUF, vigenteHasta: p.vigenteHasta })
    : CORREO_PREAPROB.por_corregir.parrafo(p.motivo);
  return {
    subject: C.asunto,
    html: plantillaClara({
      titulo: C.asunto,
      preencabezado: C.asunto,
      titular: C.asunto,
      parrafos: [`${hola} ${escaparHtml(parrafo)}`],
      boton: { texto: C.boton, url: `${sitio}${p.tipo === "aprobada" ? URL_INVIERTE : URL_PREAPROBACION}` },
    }),
  };
}

/** Invierte con Franco, B4 (23-nov-2026): los avisos de la oferta a la persona (cuando se presenta, cuando responden y cuando vence; y si
 *  el precio publicado baja de su oferta). El botón: a /invierte si no le toca hacer nada; al depto o a responder si le toca. */
export function correoOfertaInvierte(p: { nombre: string | null; evento: EventoOferta; avisoId: string; depto: string; montoUF: number; otroUF?: number | null; vence?: string | null; sitio?: string }) {
  const sitio = p.sitio ?? SITIO;
  const primero = (p.nombre ?? "").trim().split(/\s+/)[0] ?? "";
  const hola = primero ? `Hola, ${escaparHtml(primero)}.` : "Hola.";
  const C = CORREO_OFERTA[p.evento];
  return {
    subject: C.asunto,
    html: plantillaClara({
      titulo: C.asunto, preencabezado: C.asunto, titular: C.asunto,
      parrafos: [`${hola} ${escaparHtml(C.parrafo({ depto: p.depto, montoUF: p.montoUF, otroUF: p.otroUF ?? null, vence: p.vence ?? null }))}`],
      boton: { texto: C.boton, url: `${sitio}${urlCorreoOferta(p.evento, p.avisoId)}` },
    }),
  };
}
