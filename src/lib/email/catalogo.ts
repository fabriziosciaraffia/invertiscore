// ─────────────────────────────────────────────────────────────────────────────
// El catálogo de TODOS los correos de Franco (29-sep-2026), con datos de muestra: lo leen la página
// de previews (/dev/correos), el tier CORREOS y el script de envío real a la casilla de prueba, así
// los tres miran la misma lista. Un correo nuevo entra acá o el tier falla.
// `pendiente`: todavía no pasó a la plantilla clara porque espera una decisión de Fabrizio.
// ─────────────────────────────────────────────────────────────────────────────
import type { TipoCorreo } from "@/lib/medicion-correo";
import { correoAlertaCron, correoResumenCrons, correoAlertaPago, correoAlertaPagoFallido, correoBienvenida, correoBoleta, correoCheckoutAbandonado, correoEliminacionInterna, correoEliminacionUsuario, correoInformeListo, correoAvisoPedido, correoPagoConfirmado, correoPagoFallido, correoPlanAumento, correoPremioReferido, correoTarjetaRegistrada, correoInscripcionInvierte, correoAnuncioInvierte, correoCopiaOrden, correoCambiosInvierte, correoPreaprobacionInvierte, correoOfertaInvierte, type Correo } from "./correos";
import { PLANTILLAS_SUPABASE } from "./supabase-plantillas";
import { correoRecordatorioPack } from "@/lib/lo-que-sigue/recordatorio";
import { correoSemanal, correoSemanalVacio, type DatosCorreoSemanal } from "./correo-semanal";
import { correoInmediato, correoPreguntaYa } from "./correo-inmediato";
import { PLAZO_POR_DEFECTO } from "@/lib/deptos/estandar";
import { enlacePuertaCorreo, lineaConvienen, type CorreoConPuerta, type PuertaExplorarCorreo } from "@/lib/explorar/puerta-correos";
import { consultaExplorar } from "@/lib/explorar/puerta-correos-filtros";

export interface EntradaCatalogo {
  id: string;
  /** El tag `tipo` con que sale por Resend; «supabase» si lo manda Supabase Auth. */
  tipo: TipoCorreo | "supabase";
  nombre: string;
  cuando: string;
  /** El correo con datos de muestra, o null si todavía espera una decisión. */
  render: (() => Correo) | null;
  pendiente?: string;
}

const SITIO = "https://refranco.ai";
const ID_MUESTRA = "91736841-0dfe-45d5-ad10-6c710be7fb8f";
/** Invita a alguien, en el pie del semanal (16-oct-2026, la puerta C). */
const INVITAR_MUESTRA = { url: `${SITIO}/i/K7M2QX`, texto: "refranco.ai/i/K7M2QX" };
// El correo semanal con datos de muestra: cuatro deptos, sin saldo (el botón compra el suelto).
const SEMANAL_MUESTRA = (variante: DatosCorreoSemanal["variante"], o: { saldo: number | null; conRegalo: boolean }): DatosCorreoSemanal => ({
  variante,
  nombre: "Camila",
  busca: "2 dormitorios, Ñuñoa y Macul, hasta UF 4.500",
  piePct: 20,
  plazoAnios: 30,
  deptos: [
    { comuna: "Ñuñoa", tipologia: "2D2B", m2: 58, precioUF: 4290, veredicto: "COMPRAR", score: 82, flujo: 64000, url: `${SITIO}/semanal` },
    { comuna: "Ñuñoa", tipologia: "2D1B", m2: 52, precioUF: 3980, veredicto: "COMPRAR", score: 79, flujo: 21000, url: `${SITIO}/semanal` },
    { comuna: "Macul", tipologia: "2D2B", m2: 55, precioUF: 3650, veredicto: "COMPRAR", score: 77, flujo: -18000, url: `${SITIO}/semanal` },
    { comuna: "Macul", tipologia: "2D1B", m2: 50, precioUF: 3420, veredicto: "COMPRAR", score: 76, flujo: 9000, url: `${SITIO}/semanal` },
  ],
  saldo: o.saldo,
  conRegalo: o.conRegalo,
  urlBoton: `${SITIO}/semanal`,
  urlTres: `${SITIO}/checkout?product=tres_analisis&origen=semanal`,
  urlBaja: `${SITIO}/semanal/baja`,
  explorar: PUERTA_MUESTRA(4, "semanal"),
});
const EN_SIETE_DIAS = () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
/** La puerta a Explorar (02-nov-2026, explorar/puerta-correos.ts) con datos de muestra: el número de la noche es de muestra
 *  (en el envío sale del número guardado de la noche, convienen-guardado.ts); el enlace, con los filtros del perfil de muestra o, en el vacío, a la vista global. */
const CONVIENEN_MUESTRA = 6695;
const PERFIL_MUESTRA = { comunas: ["Ñuñoa", "Macul"], dormitorios: [2], precioMinUf: null, precioMaxUf: 4500, piePct: 20, plazoAnios: 30 };
const PUERTA_MUESTRA = (n: number, de: CorreoConPuerta, global = false, conAjustar = false): PuertaExplorarCorreo => ({
  linea: lineaConvienen(n, CONVIENEN_MUESTRA, conAjustar)!,
  url: enlacePuertaCorreo(`${SITIO}/api/semanal/clic?t=muestra`, global ? "" : consultaExplorar(PERFIL_MUESTRA), de),
});

export const CATALOGO_CORREOS: EntradaCatalogo[] = [
  { id: "bienvenida", tipo: "bienvenida", nombre: "Bienvenida", cuando: "Primer análisis con sesión o primera visita al dashboard (una vez por persona)", render: () => correoBienvenida({ nombre: "Fabrizio Sciaraffia", sitio: SITIO }) },
  { id: "informe_listo", tipo: "informe_listo", nombre: "Tu análisis está listo", cuando: "Al crear un informe LTR con sesión", render: () => correoInformeListo({ nombre: "Fabrizio", titulo: "Depto 2D1B San Miguel", score: 79, veredicto: "COMPRAR", analysisId: ID_MUESTRA, sitio: SITIO }) },
  { id: "pago_confirmado", tipo: "pago_confirmado", nombre: "Pago confirmado", cuando: "Flow confirma un pago, o el primer cobro de una suscripción (05-nov-2026: ya no en el alta)", render: () => correoPagoConfirmado({ nombre: "Fabrizio", producto: "3 análisis", desbloquea: "tienes 3 análisis disponibles, sin caducidad, para usar cuando quieras.", incluye: ["El veredicto con su explicación", "Cuánto renta y cuánto pones cada mes", "Tu resultado a 10 años, en pesos de hoy"], monto: 14990, fecha: "29 de septiembre de 2026", boton: { texto: "Analizar un depto", url: `${SITIO}/analisis/nuevo-v4` } }) },
  { id: "boleta", tipo: "boleta", nombre: "Boleta electrónica", cuando: "Se emite la boleta en OpenFactura (single y pack)", render: () => correoBoleta({ para: "persona@correo.cl", folio: 22, monto: 9990, fechaEmision: "2026-09-29", autoservicioUrl: `${SITIO}/boleta-demo`, concepto: { label: "Análisis en San Miguel", frase: "tu análisis en San Miguel" }, sitio: SITIO }) },
  { id: "pago_fallido", tipo: "pago_fallido", nombre: "Cobro de suscripción rechazado", cuando: "Flow rechaza o anula el cobro de una suscripción", render: () => correoPagoFallido({ nombre: "Fabrizio Sciaraffia", graciaHasta: EN_SIETE_DIAS(), sitio: SITIO }) },
  { id: "pago_fallido_primero", tipo: "pago_fallido", nombre: "Primer cobro de suscripción rechazado", cuando: "Flow rechaza el PRIMER cobro de una suscripción: el plan no se activó (05-nov-2026)", render: () => correoPagoFallido({ nombre: "Fabrizio Sciaraffia", graciaHasta: EN_SIETE_DIAS(), primerCobro: true, sitio: SITIO }) },
  { id: "tarjeta_registrada", tipo: "tarjeta_registrada", nombre: "Tarjeta registrada", cuando: "Se registra la tarjeta y se abre la suscripción, antes del primer cobro (05-nov-2026)", render: () => correoTarjetaRegistrada({ nombre: "Fabrizio", plan: "Plan Franco", sitio: SITIO }) },
  { id: "checkout_abandonado", tipo: "checkout_abandonado", nombre: "Carrito abandonado", cuando: "Cron diario: un pago single o de plan quedó pendiente (el pack no)", render: () => correoCheckoutAbandonado({ nombre: "Fabrizio", producto: "Franco — 1 análisis", tipo: "single", sitio: SITIO }) },
  { id: "recordatorio_pack", tipo: "recordatorio_pack", nombre: "Recordatorio del pack", cuando: "Cron diario: pack pagado hace 3 días o más, sin usar", render: () => correoRecordatorioPack(SITIO, ID_MUESTRA) },
  { id: "eliminacion_usuario", tipo: "eliminacion_usuario", nombre: "Eliminación de cuenta (a la persona)", cuando: "La persona pide eliminar su cuenta", render: () => correoEliminacionUsuario({ nombre: "Fabrizio" }) },
  { id: "eliminacion_interna", tipo: "eliminacion_interna", nombre: "Eliminación de cuenta (aviso interno)", cuando: "Misma solicitud, a hola@", render: () => correoEliminacionInterna({ email: "persona@correo.cl", userId: "00000000-0000-0000-0000-000000000000", solicitadaEl: "29 de septiembre de 2026", analisis: 4, creditos: 2, motivo: "Ya compré" }) },
  { id: "alerta_pago", tipo: "alerta_pago", nombre: "Nuevo pago (aviso interno)", cuando: "Flow confirma un pago, a hola@", render: () => correoAlertaPago({ producto: "3 análisis", monto: 14990, email: "persona@correo.cl", fecha: "29 de septiembre de 2026, 14:05", orden: "FR-PK-0001", analysisId: ID_MUESTRA, sitio: SITIO }) },
  { id: "alerta_cron", tipo: "alerta_cron", nombre: "Cron con problemas (aviso interno)", cuando: "Solo cuando hace falta una persona (15-oct-2026): una acción (token vencido, variable que falta) en el acto y una vez; dos corridas seguidas fallidas, dos saltadas o un día sin una buena en un cron de una corrida al día; sin escribir su dato. A hola@, una vez por episodio", render: () => correoAlertaCron({ cron: "meta-ads", problema: "Meta rechazó el token de Meta Ads (code 190): hay que regenerar META_ADS_TOKEN.", detalle: [] }) },
  { id: "resumen_crons", tipo: "alerta_cron", nombre: "Crons sin resolver al cierre (resumen interno)", cuando: "Los crons de varias corridas al día: a lo más uno por día, en la primera vigilancia del día siguiente, con lo que quedó sin resolver al cierre. A hola@", render: () => correoResumenCrons({ fecha: "2026-10-14", items: [{ cron: "scrape-unidades-nuevas", texto: "2 corridas seguidas fallaron. La última: falla total: 26 de 26 proyectos con http 403." }] }) },
  { id: "alerta_pago_fallido", tipo: "alerta_pago_fallido", nombre: "Pago fallido (aviso interno)", cuando: "Flow rechaza o anula un pago, a hola@", render: () => correoAlertaPagoFallido({ estado: "Rechazado", producto: "1 análisis", monto: 9990, email: "persona@correo.cl", fecha: "29 de septiembre de 2026, 14:05", orden: "FR-SG-0002" }) },
  { id: "semanal_banda", tipo: "semanal", nombre: "Correo semanal · variante banda", cuando: "Los lunes, a quien tiene cuenta, con 3 a 5 deptos publicados que resultan con su perfil (sin saldo: compra el suelto)", render: () => correoSemanal({ ...SEMANAL_MUESTRA("banda", { saldo: 0, conRegalo: false }), invitar: INVITAR_MUESTRA }) },
  { id: "semanal_tarjetas", tipo: "semanal", nombre: "Correo semanal · variante tarjetas", cuando: "Los lunes, la otra mitad: sin banda, el titular en serif (con el regalo del día 14)", render: () => correoSemanal({ ...SEMANAL_MUESTRA("tarjetas", { saldo: 1, conRegalo: true }), regaloVence: "2026-12-01T15:00:00Z", invitar: INVITAR_MUESTRA }) },
  // Lo ya visto no ocupa lugar (19-oct-2026): cuando no alcanzan cinco nuevos, lo ya mandado o analizado completa al final, marcado.
  { id: "semanal_vistos", tipo: "semanal", nombre: "Correo semanal · con deptos ya vistos al final", cuando: "Cuando no alcanzan cinco nuevos: lo que ya se le mandó en las últimas 4 semanas o ya analizó completa al final, marcado", render: () => {
    const m = SEMANAL_MUESTRA("tarjetas", { saldo: 1, conRegalo: false });
    return correoSemanal({ ...m, invitar: INVITAR_MUESTRA, explorar: PUERTA_MUESTRA(5, "semanal"), deptos: [
      ...m.deptos.slice(0, 3),
      { ...m.deptos[3], visto: "mandado" },
      { comuna: "Ñuñoa", tipologia: "2D2B", m2: 61, precioUF: 4450, veredicto: "COMPRAR", score: 75, flujo: 5000, url: `${SITIO}/semanal`, visto: "analizado" },
    ] });
  } },
  // LA REGLA NUEVA EN EL SEMANAL (tanda 6, 15-dic-2026): cómo se verá cuando la regla se encienda para todos. Hoy no sale a nadie (con el
  // interruptor en «prueba» los correos salen como siempre); la muestra es para revisarlo en /dev/correos, sin enviar nada.
  { id: "semanal_regla", tipo: "semanal", nombre: "Correo semanal · con la regla nueva (muestra, no se envía)", cuando: "Todavía nunca: solo cuando la regla de Comprar se encienda para todos. Cada depto con su nivel, sin puntaje: «Pones al mes» sin rojo y redondeado a miles, y en un Ajustar, «Conviene desde UF X» en ciruela", render: () => {
    const m = SEMANAL_MUESTRA("tarjetas", { saldo: 1, conRegalo: false });
    const [a, b, c, d] = m.deptos;
    return correoSemanal({ ...m, invitar: INVITAR_MUESTRA, explorar: PUERTA_MUESTRA(2, "semanal", false, true), deptos: [
      { ...a, score: 82, regla: "activo", nivel: "Comprar", rebajaPct: null },
      { ...c, score: 77, regla: "activo", nivel: "Comprar", rebajaPct: null },
      { ...b, veredicto: "AJUSTA SUPUESTOS", score: 71, flujo: -132400, regla: "activo", nivel: "Ajustar", rebajaPct: 8.2 },
      { ...d, veredicto: "AJUSTA SUPUESTOS", score: 68, flujo: -98700, regla: "activo", nivel: "Ajustar", rebajaPct: 13.9 },
    ] });
  } },
  { id: "inmediato_regla", tipo: "aviso_inmediato", nombre: "Aviso inmediato · con la regla nueva (muestra, no se envía)", cuando: "Todavía nunca: solo cuando la regla de Comprar se encienda para todos. Con un Comprar y un Ajustar: «Aparecieron 1 que te conviene y 1 para negociar»", render: () => {
    const [a, b] = SEMANAL_MUESTRA("tarjetas", { saldo: 1, conRegalo: false }).deptos;
    return correoInmediato({ nombre: "Camila", busca: "2 dormitorios, Ñuñoa, hasta UF 4.500", piePct: 20, plazoAnios: 30, saldo: 1, urlBoton: `${SITIO}/semanal`, urlComprar: `${SITIO}/checkout?product=single&origen=inmediato`, urlBaja: `${SITIO}/semanal/baja?tipo=inmediato`, deptos: [
      { ...a, score: 82, regla: "activo", nivel: "Comprar", rebajaPct: null },
      { ...b, veredicto: "AJUSTA SUPUESTOS", score: 71, flujo: -132400, regla: "activo", nivel: "Ajustar", rebajaPct: 8.2 },
    ] });
  } },
  { id: "semanal_vacio", tipo: "semanal", nombre: "Correo semanal · sin deptos esta semana", cuando: "Los lunes, a quien no le quedó ningún depto confirmado (13-oct-2026): el correo corto con el enlace a su perfil (el primero se presenta)", render: () => correoSemanalVacio({ nombre: "Camila", presentacion: true, urlPerfil: `${SITIO}/dashboard#perfil`, urlBaja: `${SITIO}/semanal/baja`, invitar: INVITAR_MUESTRA, explorar: PUERTA_MUESTRA(0, "semanal_vacio", true),
    // Las salidas del 27-oct-2026 (casa/sin-oferta.ts), de mayor a menor, cada una con su ajuste en un toque.
    salidas: { linea: "Hasta UF 3.000, 810 sí. Con pie 30 %, 7. En Providencia, 4.", botones: [
      { boton: "Buscar hasta UF 3.000", url: `${SITIO}/api/semanal/clic?t=muestra&ir=ajustar&que=rango:hasta-3000` },
      { boton: "Buscar con pie 30 %", url: `${SITIO}/api/semanal/clic?t=muestra&ir=ajustar&que=pie30` },
      { boton: "Sumar Providencia a mi búsqueda", url: `${SITIO}/api/semanal/clic?t=muestra&ir=ajustar&que=comuna:Providencia` },
    ] } }) },
  // El correo del día (16-oct-2026, la puerta B): a la cuenta nueva de /deptos, dentro de la hora; es el semanal de esa semana.
  { id: "del_dia", tipo: "semanal", nombre: "Correo del día · los primeros deptos", cuando: "Dentro de la hora del registro por /deptos, a toda cuenta nueva: sus primeros deptos con la ficha chequeada, la hora en que Franco los vio publicados y el regalo (es el semanal de esa semana)", render: () => correoSemanal({ ...SEMANAL_MUESTRA("tarjetas", { saldo: 1, conRegalo: false }), plazoAnios: PLAZO_POR_DEFECTO, presentacion: true, delDia: { publicadosAl: "hoy a las 14:32" }, regaloAltaVence: "2026-11-15T15:00:00Z", explorar: PUERTA_MUESTRA(4, "del_dia") }) },
  { id: "del_dia_vacio", tipo: "semanal", nombre: "Correo del día · sin deptos todavía", cuando: "Dentro de la hora del registro por /deptos, cuando ningún depto publicado convenía: «Hoy no encontré uno que convenga», con lo que de verdad llega (los lunes, o cada día con «Quiero comprar ya») y el regalo", render: () => correoSemanalVacio({ nombre: "Camila", presentacion: true, urlPerfil: `${SITIO}/dashboard#perfil`, urlBaja: `${SITIO}/semanal/baja`, delDia: true, regaloAltaVence: "2026-11-15T15:00:00Z", explorar: PUERTA_MUESTRA(0, "del_dia_vacio", true) }) },
  { id: "aviso_inmediato", tipo: "aviso_inmediato", nombre: "Aviso inmediato", cuando: "El día que aparece un aviso nuevo que da Comprar con el perfil de quien dijo «Quiero comprar ya» y sigue publicado (uno por día; sin saldo: compra el suelto)", render: () => correoInmediato({ nombre: "Camila", busca: "2 dormitorios, Ñuñoa, hasta UF 4.500", piePct: 20, plazoAnios: 30, deptos: [SEMANAL_MUESTRA("tarjetas", { saldo: 0, conRegalo: false }).deptos[0]], saldo: 0, urlBoton: `${SITIO}/semanal`, urlComprar: `${SITIO}/checkout?product=single&origen=inmediato`, urlBaja: `${SITIO}/semanal/baja?tipo=inmediato`, explorar: PUERTA_MUESTRA(1, "inmediato") }) },
  { id: "pregunta_horizonte", tipo: "pregunta_horizonte", nombre: "¿Cuándo piensas comprar? (a los 60 días del «Quiero comprar ya»)", cuando: "A los 60 días de responder «Quiero comprar ya» sin comprar; sin respuesta, quedan solo el semanal", render: () => correoPreguntaYa({ nombre: "Camila", urlRespuesta: (h) => `${SITIO}/api/inmediato/horizonte?t=muestra&h=${h}` }) },
  { id: "premio_referido", tipo: "premio_referido", nombre: "Tu invitado hizo su primer análisis: tienes uno más", cuando: "A quien invitó, cuando su invitado (cuenta nueva, otro dispositivo) hace su primer análisis: un análisis más vigente 60 días, hasta cinco por persona", render: () => correoPremioReferido({ nombre: "Camila", vence: "2026-12-15T15:00:00Z", pagados: 2, codigo: "K7M2QX" }) },
  { id: "plan_aumento", tipo: "plan_aumento", nombre: "Tu plan ahora trae 20 análisis al mes", cuando: "Una vez, a quien tenía el plan de 10: en el cobro de su renovación que le entrega el primer lote de 20, al mismo precio", render: () => correoPlanAumento({ nombre: "Camila", precio: "$39.990" }) },
  { id: "aviso_pedido", tipo: "aviso_pedido", nombre: "Quiero verlo: el aviso", cuando: "Alguien toca «Quiero verlo» en un informe que salió de la guía de búsqueda y el aviso sigue publicado", render: () => correoAvisoPedido({ nombre: "Camila Rojas", comuna: "Ñuñoa", url: "https://ejemplo.cl/aviso", veredicto: "COMPRAR", flujo: 12000 }) },
  { id: "invierte_inscripcion", tipo: "invierte_inscripcion", nombre: "Invierte con Franco: la inscripción (a hola@)", cuando: "Cada vez que alguien se inscribe (o actualiza su inscripción) en «Invierte con Franco» desde Explorar, la selección o la portada del informe; las de «este mes» con el asunto marcado", render: () => correoInscripcionInvierte({ asunto: "[ESTE MES] Invierte con Franco: Ñuñoa · 2D2B · 58 m² · Usado · UF 3.250", persona: "Camila (camila@ejemplo.cl)", correo: "camila@ejemplo.cl", whatsapp: "+56972345678", linea: "Ñuñoa · 2D2B · 58 m² · Usado", precioUF: 3250, veredicto: "COMPRAR", score: 78, urgencia: "Este mes", pie: "Sí", pieUF: 650, origen: "Explorar", campana: "visita: facebook · paid · invierte — puerta E (explorar:landing)", avisoId: "9bfe6906-0000-4000-8000-000000000000", analysisId: null, repetida: false }) },
  { id: "invierte_anuncio", tipo: "invierte_anuncio", nombre: "Invierte con Franco: el anuncio a la base", cuando: "Una vez, a las cuentas activas que no se dieron de baja (scripts/invierte-anuncio.ts, solo con --enviar y el OK de Fabrizio)", render: () => correoAnuncioInvierte({ nombre: "Camila", urlSeleccion: `${SITIO}/dashboard?utm_source=franco&utm_medium=email&utm_campaign=invierte_pronto#seleccion`, urlBaja: `${SITIO}/semanal/baja` }) },
  { id: "invierte_orden_copia", tipo: "invierte_orden_copia", nombre: "Invierte con Franco: la copia de la orden firmada", cuando: "Al firmar la orden de visita en el flujo nuevo, siempre, a quien firma, con el PDF adjunto (mientras el modo es «lista», solo a las cuentas de la lista)", render: () => correoCopiaOrden({ nombre: "Camila", depto: "Ñuñoa · 2D2B · 58 m²", fecha: "17-11-2026" }) },
  { id: "invierte_cambio", tipo: "invierte_cambio", nombre: "Invierte con Franco: cambió un depto que elegiste", cuando: "Cada mañana, a quien tiene deptos elegidos con un cambio relevante de la publicación (precio desde 2 %, dejó de estar o volvió, cambio de veredicto o de lo que deja al mes por ese cambio); uno por persona al día. Mientras el modo es «lista», solo a las cuentas de la lista", render: () => correoCambiosInvierte({ nombre: "María", deptos: [{ avisoId: "x", comuna: "Ñuñoa", descripcion: "2D2B · 58 m²", cambios: [{ tipo: "precio_baja", antes: { precioUF: 3000, alcanza: true }, despues: { precioUF: 2850, alcanza: true }, fecha: "2026-11-20" }, { tipo: "al_mes", antes: { flujoCLP: 20000 }, despues: { flujoCLP: 52000 }, fecha: "2026-11-20" }] }] }) },
  { id: "invierte_preaprobacion_aprobada", tipo: "invierte_preaprobacion", nombre: "Invierte con Franco: la preaprobación aprobada", cuando: "Cuando una persona de Franco aprueba la preaprobación desde el admin; uno por documento. Mientras el modo es «lista», solo a las cuentas de la lista", render: () => correoPreaprobacionInvierte({ nombre: "Camila", tipo: "aprobada", banco: "Estado", montoUF: 2600, vigenteHasta: "2027-02-15" }) },
  { id: "invierte_preaprobacion_corregir", tipo: "invierte_preaprobacion", nombre: "Invierte con Franco: la preaprobación por corregir", cuando: "Cuando una persona de Franco pide subir de nuevo la preaprobación desde el admin, con el motivo; uno por documento. Mientras el modo es «lista», solo a las cuentas de la lista", render: () => correoPreaprobacionInvierte({ nombre: "Camila", tipo: "por_corregir", motivo: "Venció el 3 de noviembre. Pídele a tu banco una vigente." }) },
  { id: "invierte_oferta_presentada", tipo: "invierte_oferta", nombre: "Invierte con Franco: la oferta presentada", cuando: "Cuando una persona de Franco marca en el admin que presentó la oferta a quien vende; uno por oferta. Mientras el modo es «lista», solo a las cuentas de la lista", render: () => correoOfertaInvierte({ nombre: "Camila", evento: "presentada", avisoId: "muestra", depto: "Av. Grecia 1250 · Ñuñoa", montoUF: 2936, otroUF: null, vence: "Vence el sábado 28" }) },
  { id: "invierte_oferta_contraoferta", tipo: "invierte_oferta", nombre: "Invierte con Franco: la contraoferta", cuando: "Cuando una persona de Franco registra en el admin la contraoferta de quien vende; uno por oferta. Mientras el modo es «lista», solo a las cuentas de la lista", render: () => correoOfertaInvierte({ nombre: "Camila", evento: "contraoferta", avisoId: "muestra", depto: "Av. Grecia 1250 · Ñuñoa", montoUF: 2936, otroUF: 3010, vence: "Vence el jueves 26" }) },
  { id: "invierte_oferta_aceptada", tipo: "invierte_oferta", nombre: "Invierte con Franco: la oferta aceptada", cuando: "Cuando una persona de Franco registra que quien vende aceptó la oferta (sujeta a visita); uno por oferta. Mientras el modo es «lista», solo a las cuentas de la lista", render: () => correoOfertaInvierte({ nombre: "Camila", evento: "aceptada", avisoId: "muestra", depto: "Av. Grecia 1250 · Ñuñoa", montoUF: 2936, otroUF: null, vence: null }) },
  { id: "invierte_oferta_rechazada", tipo: "invierte_oferta", nombre: "Invierte con Franco: la oferta no aceptada", cuando: "Cuando una persona de Franco registra que quien vende no aceptó la oferta ni hizo contraoferta; uno por oferta. Mientras el modo es «lista», solo a las cuentas de la lista", render: () => correoOfertaInvierte({ nombre: "Camila", evento: "rechazada", avisoId: "muestra", depto: "Av. Grecia 1250 · Ñuñoa", montoUF: 2936, otroUF: null, vence: null }) },
  { id: "invierte_oferta_tardia_aceptada", tipo: "invierte_oferta", nombre: "Invierte con Franco: aceptaron fuera de plazo", cuando: "Cuando quien vende acepta después del vencimiento y una persona de Franco lo carga; la oferta no obliga; uno por oferta. Mientras el modo es «lista», solo a las cuentas de la lista", render: () => correoOfertaInvierte({ nombre: "Camila", evento: "tardia_aceptada", avisoId: "muestra", depto: "Av. Grecia 1250 · Ñuñoa", montoUF: 2936, otroUF: null, vence: null }) },
  { id: "invierte_oferta_tardia_contraoferta", tipo: "invierte_oferta", nombre: "Invierte con Franco: contraoferta fuera de plazo", cuando: "Cuando quien vende contraoferta después del vencimiento y una persona de Franco la carga; uno por oferta. Mientras el modo es «lista», solo a las cuentas de la lista", render: () => correoOfertaInvierte({ nombre: "Camila", evento: "tardia_contraoferta", avisoId: "muestra", depto: "Av. Grecia 1250 · Ñuñoa", montoUF: 2936, otroUF: 3010, vence: "Vence el jueves 26" }) },
  { id: "invierte_oferta_vencida", tipo: "invierte_oferta", nombre: "Invierte con Franco: la oferta vencida", cuando: "La noche en que una oferta presentada pasa su plazo sin respuesta; uno por oferta. Mientras el modo es «lista», solo a las cuentas de la lista", render: () => correoOfertaInvierte({ nombre: "Camila", evento: "vencida", avisoId: "muestra", depto: "Av. Grecia 1250 · Ñuñoa", montoUF: 2936, otroUF: null, vence: null }) },
  { id: "invierte_oferta_contra_vencida", tipo: "invierte_oferta", nombre: "Invierte con Franco: la contraoferta vencida", cuando: "La noche en que una contraoferta pasa su plazo sin que la persona responda; uno por oferta. Mientras el modo es «lista», solo a las cuentas de la lista", render: () => correoOfertaInvierte({ nombre: "Camila", evento: "contra_vencida", avisoId: "muestra", depto: "Av. Grecia 1250 · Ñuñoa", montoUF: 2936, otroUF: 3010, vence: null }) },
  { id: "invierte_oferta_precio_bajo", tipo: "invierte_oferta", nombre: "Invierte con Franco: bajó el precio bajo la oferta", cuando: "Cuando el precio publicado de un depto baja de la oferta viva de la persona; uno por oferta. Mientras el modo es «lista», solo a las cuentas de la lista", render: () => correoOfertaInvierte({ nombre: "Camila", evento: "precio_bajo", avisoId: "muestra", depto: "Av. Grecia 1250 · Ñuñoa", montoUF: 2936, otroUF: 2880, vence: null }) },
  ...PLANTILLAS_SUPABASE.map((p) => ({
    id: p.archivo.replace(/\.html$/, ""),
    tipo: "supabase" as const,
    nombre: `Supabase · ${p.donde}`,
    cuando: "Lo manda Supabase Auth con esta plantilla pegada en el panel",
    render: () => ({ subject: p.asunto.replace("{{ .Token }}", "482913"), html: p.html().replace(/\{\{ \.Token \}\}/g, "482913").replace(/\{\{ \.ConfirmationURL \}\}/g, `${SITIO}/auth/callback`).replace(/\{\{ \.Email \}\}/g, "antes@correo.cl").replace(/\{\{ \.NewEmail \}\}/g, "nuevo@correo.cl") }),
  })),
];
