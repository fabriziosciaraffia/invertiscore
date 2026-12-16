// ─────────────────────────────────────────────────────────────────────────────
// TIER INVIERTE-V2-E2 · Invierte con Franco, comprador · etapa 2, entrega 1 (18-nov-2026; §11 a §14, láminas del 19-nov-2026 y la prueba del 20-nov): el perfil, hasta cuánto puede comprar,
// el resultado (los tres casos y el porqué), las etiquetas y la lectura por reglas, la elección, /invierte, y los detalles sin
// gastar créditos (charge_mode 'invierte') con su categoría propia en los paneles. 0 tokens.
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { porQueTopeAdmin as porQueTopeAdmin19, hastaCuanto, creditoPorRenta, validarPerfil, comunasPrecargadas, ayudaPie, lineaTope, sinCortar, REGLA_TOPE, PERFIL_COPY, DONDES } from "../../../src/lib/invierte-v2/perfil";
import { ALTERNATIVAS_COPY as A12, MAX_RECOMENDADOS, cuantasPedir, cupoUsado, indicadorAlternativa, lineaPrecioDistancia, nivelDelBloque, nivelDelTitulo, subtituloAlternativas } from "../../../src/lib/invierte-v2/alternativas";
import { INTENTOS_LECTURA, LECTURAS_EN_PARALELO as LECTURAS_EN_PARALELO18, esperaReintento as esperaReintento18 } from "../../../src/components/invierte-v2/LoQueVeFranco";
import { MAX_FOTOS, parsearDetalleFicha } from "../../../src/lib/guia/detalle-ficha";
import { leerFicha } from "../../../src/lib/guia/publicacion";
import { MAX_FOTOS_VISTA, pedidoFoto, respuestaFotoValida } from "../../../src/lib/invierte-v2/fotos";
import { ESQUEMA_LECTURA_FRANCO, INSTRUCCION_LECTURA_FRANCO, INSTRUCCION_LECTURA_FRANCO as I15, LECTURA_COPY, MAX_FOTOS_LECTURA as MAX_FOTOS_LECTURA15, VERSION_LECTURA as VERSION_LECTURA15, afirmaFaltanFotos as afirmaFaltanFotos15, reglaDescarte as reglaDescarte17, sanearConRegistro as sanearConRegistro17, MIN_ARRIENDOS_COMPARABLES as MIN_ARRIENDOS19, problemaCorta as problemaCorta18, TOPE_INTENTOS_LECTURA as TOPE_INTENTOS18, conAlertaSinFotos as conAlertaSinFotos18, MOTIVO_SIN_FOTOS as MOTIVO_SIN_FOTOS18, cortaSinRepetirAlerta, lineaAlternativa, lineasElegido, lineaPermitida, recomendable, sanearLectura } from "../../../src/lib/invierte-v2/lectura-franco";
import { fotosCompletas as fotosCompletas15, bajarFotos as bajarFotos18, clasificarError as clasificarError18, INTENTOS_LLAMADA as INTENTOS_LLAMADA18, ESPERAS_MS as ESPERAS_MS18 } from "../../../src/lib/invierte-v2/lectura-franco-ia";
import { textoError as textoError18, intentosDe as intentosDe18, reintentable as reintentable18 } from "../../../src/lib/invierte-v2/lectura-franco-servidor";
import { CLAUDE_MODEL_LECTURA } from "../../../src/lib/ai-config";
import {
  elegirOpciones, etiquetar, casoDe, porQueNoAlcanza, vsParecidos, textoMetro, textoAlMes, textoEtiqueta, estaCerca, UMBRAL_CERCA_PCT, lecturaDeFranco, MAX_ACTIVOS, MAX_OPCIONES, MIN_PARECIDOS,
  RESULTADO_COPY, fmtUF, type OpcionDepto,
} from "../../../src/lib/invierte-v2/opciones";
import { destinoInvierte, URL_BASE, URL_OPCIONES, URL_PARTIMOS } from "../../../src/lib/invierte-v2/destino";
import { reiniciarPrueba } from "../../../src/lib/invierte-v2/servidor";
import { falso, USER } from "./invierte-v2-catch-test";
import { chequearPorCarril, leidaFresca, RELECTURA_MS, TOPE_CARRIL_POR_HORA, type DepsCarril } from "../../../src/lib/invierte-v2/carril";
import { detectarCambios, filaCambio, lineaCambio, textoVeredicto, asuntoCambios, parrafoDepto, UMBRAL_CORREO_PCT, UMBRAL_LINEA_PCT, type Vigente } from "../../../src/lib/invierte-v2/cambios";
import { abrirDetalles, cuerpoDetalles, urlDetallesInvierte } from "../../../src/lib/invierte-v2/detalles-cliente";
import { DETALLES_COPY, abiertoDesdeInvierte, distanciaDelTuyo, indicadorContraElegido, lineaRecomendado, metrosEntre, UMBRAL_MES_CLP, UMBRAL_PRECIO_PCT } from "../../../src/lib/invierte-v2/detalles-modo";
import { CLAVE_MENU_INVIERTE, consultarMenu, entradaMenu, guardarMenu, leerMenuGuardado, olvidarMenu } from "../../../src/lib/invierte-v2/menu-cliente";
import { FLUJO_COPY, primerNombre } from "../../../src/lib/invierte-v2/flujo";
import { etiquetaVeredicto } from "../../../src/lib/veredicto-etiqueta";
import { ACTUALIZADO_COPY, BASE_COPY, DOCUMENTOS_COPY, MENU_COPY, SUMAR_COPY, TOLERANCIA_SOBRE_TOPE as TOLERANCIA_SOBRE_TOPE19, rangoSumar as rangoSumar19, fraseCambioPerfil, lineaDepto, numeroWhatsapp, urlWhatsapp, type PerfilComparable } from "../../../src/lib/invierte-v2/base";
import { sumarDepto, vigenteSobre } from "../../../src/lib/invierte-v2/base-servidor";
import { lineaCapacidad, CORREO_PREAPROB, ESTADOS_COPY, MAX_BYTES_PREAPROBACION, PREAPROB_COPY, TE_TOCA_ROTULO, estadoVisible, lineaAprobada, nombreCoincide, puedeOfertar, teTocaHoy, validarAprobacion, validarArchivo, validarMotivo, vigente, hoyChile } from "../../../src/lib/invierte-v2/preaprobacion";
import { MOTIVO_REEMPLAZADA, aprobar, borrarArchivosPreaprobacion, confirmarSubida, leerPreaprobacion, pedirCorregir, pedirSubida } from "../../../src/lib/invierte-v2/preaprobacion-servidor";
import { ESQUEMA_LECTURA, INSTRUCCION_LECTURA, leerPreaprobacionIA } from "../../../src/lib/invierte-v2/preaprobacion-ia";
import { CLAUDE_MODEL_DOCUMENTOS } from "../../../src/lib/ai-config";
import { TARIFAS } from "../../../src/lib/costo-ia";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ResponderContraoferta } from "../../../src/components/invierte-v2/ResponderContraoferta";
import { VERSION_EVALUACION as VERSION_EVALUACION22 } from "../../../src/lib/avisos/evaluar-aviso";
import { DIST_METRO_TITULO, limpiarCalle, limpiarNumero, tituloDepto, direccionDepto } from "../../../src/lib/invierte-v2/titulo-depto";
import { CaminoChico, TarjetaBase, TarjetaOtra, TituloCalle } from "../../../src/components/invierte-v2/TarjetaDepto";
import { etapaDe, etapaSiguiente, etapaConPreaprobacion, loQueSigue, estadoEnBase, ubicacionConviene, urlDepto, ordenBase, diaVigencia } from "../../../src/lib/invierte-v2/depto-flujo";
import { numerosDe, validarUbicacion, reanalisisVencido, cambioDeUbicacionRelevante, CONFIRMAR_DIAS_TAREA } from "../../../src/lib/invierte-v2/depto-servidor";
import { lineaPregunta, preguntasVisibles, conDocumentos, caminoDepto, cuadrasMetro } from "../../../src/lib/invierte-v2/depto-flujo";
import { urlMapaDepto, MAPA_DEPTO } from "../../../src/lib/invierte-v2/mapa-depto";
import { CRITERIO_GEMELO, ultimaBajadaCadena, publicadoDesde } from "../../../src/lib/invierte-v2/gemelos";
import { LoQueVeFrancoDepto } from "../../../src/components/invierte-v2/LoQueVeFrancoDepto";
import { LupaFotos, siguienteSana, cuentaSana } from "../../../src/components/invierte-v2/VisorFotos";
import { limpiarPreguntas, MAX_PREGUNTAS, limpiarArreglos } from "../../../src/lib/invierte-v2/lectura-franco";
import { calcularRango, avisoOferta, postura as posturaDe, CONFIG_RANGO_V1, REGLA_VERSION, OFERTA_COPY, FIRMA_COPY, topeOferta, acotarOferta, escalaBarra, fuerteDesde, pctBajoPublicado, rangoPctPublicado, FRANJA_MIN_PCT } from "../../../src/lib/invierte-v2/rango";
import { textoOferta, VERSION_TEXTO_OFERTA, MARCA_BORRADOR } from "../../../src/lib/invierte-v2/oferta-documento";
import { OfertaForm, llevarAvisoALaVista } from "../../../src/components/invierte-v2/OfertaForm";
import { FirmaOfertaForm } from "../../../src/components/invierte-v2/FirmaOfertaForm";
import { VistaDepto } from "../../../src/components/invierte-v2/VistaDepto";
import { CuatroCifras } from "../../../src/components/invierte-v2/CuatroCifras";
import { CIFRAS_COPY, listaCifras, pocosComparables, pctCifra, clpCifra, type CifrasDepto } from "../../../src/lib/invierte-v2/cifras";
import { bloqueOfertaCifras, cifrasAPrecio, cifrasDeDepto } from "../../../src/lib/invierte-v2/cifras-motor";
import { MOTOR_MUESTRA } from "../../../src/lib/invierte-v2/muestra-motor";
import { sondaConPatch } from "../../../src/lib/analysis";
import { numerosDe as numerosLectura } from "../../../src/lib/invierte-v2/lectura-franco";
import { B4_COPY, OFERTAS_VIVAS, RETIRABLES, cierreDe, esRetirable, sePuedeRetirar, textoOtraFirme, ETAPAS_CON_ACUERDO, TEXTO_ESTADO_OFERTA, TEXTO_ETAPA, avisosEnPausa, tareaEnPausa, insistirDesde, lineaVence, sugerenciaFranco, sugerenciaValida, venceAlTerminar as venceAlTerminar28 } from "../../../src/lib/invierte-v2/b4";
import { ACCIONES_OFERTA_ADMIN, accionOfertaAdmin, avisarPersona, pasadaDeUnaOferta, pasadaManualPermitida, rondaDesde, registrarRespuesta } from "../../../src/lib/invierte-v2/b4-servidor";
import { MOTIVOS_ADMIN_OFERTA, motivoAdminOferta, venceAlTerminarTexto } from "../../../src/lib/invierte-v2/b4";
import { cuandoNoHayAcuerdo } from "../../../src/lib/invierte-v2/depto-flujo";
import { CORREO_OFERTA, EVENTOS_CON_ACCION, WHATSAPP_OFERTA, urlCorreoOferta } from "../../../src/lib/invierte-v2/b4-correo";
import { BarraRango } from "../../../src/components/invierte-v2/BarraRango";
import { VISITA_COPY, ajusteSugerido, conArreglo, naceEnFirme, puntosVisita, rangoTrasVisita } from "../../../src/lib/invierte-v2/visita";
import { VERSION_TEXTO_OFERTA_EN_FIRME, textoOferta as textoOferta34 } from "../../../src/lib/invierte-v2/oferta-documento";
import { marcarComunicada, promoverCola } from "../../../src/lib/invierte-v2/b4-servidor";
import { visitaMuestra } from "../../../src/lib/invierte-v2/muestra-visita";
import { confirmarEnFirme, lineaPorDefecto, limpiarFotos, limpiarPuntos, ACCIONES_VISITA_ADMIN } from "../../../src/lib/invierte-v2/visita-servidor";
import { MAX_FOTOS_VISITA, carpetaFotosVisita, rutaFotoVisita, validarFotoVisita } from "../../../src/lib/invierte-v2/visita";
import { puedeRecibirCopia } from "../../../src/lib/invierte-v2/copias-servidor";
import type { SupabaseClient } from "@supabase/supabase-js";

/** B4 (§28): un Supabase de mentira que anota lo que se escribe; las lecturas de inv_ofertas devuelven `fila`, el resto vacío. */
function stubB4(fila: Record<string, unknown> | null, email: string) {
  const escrito: { t: string; op: "update" | "insert"; v: Record<string, unknown> }[] = [];
  const cadena = (t: string, op: "select" | "escribe"): unknown => {
    const c: unknown = new Proxy({}, { get(_o, k) {
      if (k === "then") return (ok: (x: unknown) => void) => ok({ data: op === "select" ? [] : null, error: null });
      if (k === "maybeSingle" || k === "single") return async () => ({ data: op === "select" && t === "inv_ofertas" ? fila : op === "select" && t === "inv_deptos" && fila ? { user_id: fila.user_id, aviso_id: fila.aviso_id, etapa: "listo", es_prueba: fila.es_prueba } : null, error: null });
      return () => c;
    } });
    return c;
  };
  const sb = {
    auth: { admin: { getUserById: async () => ({ data: { user: { email } } }) } },
    from: (t: string) => ({
      select: () => cadena(t, "select"),
      update: (v: Record<string, unknown>) => { escrito.push({ t, op: "update", v }); return cadena(t, "escribe"); },
      insert: (v: Record<string, unknown>) => { escrito.push({ t, op: "insert", v }); return cadena(t, "escribe"); },
      delete: () => cadena(t, "escribe"),
    }),
    rpc: async () => ({ data: null, error: null }),
  };
  return { sb: sb as unknown as SupabaseClient, escrito };
}

const RAIZ = join(__dirname, "..", "..", "..");
const leer = (p: string) => readFileSync(join(RAIZ, p), "utf8").replace(/\r\n/g, "\n");
const codigo = (p: string) => leer(p).replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1").replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
const cerca = (a: number, b: number, tol = 0.6) => Math.abs(a - b) <= tol;

const op = (id: string, o: Partial<OpcionDepto>): OpcionDepto => ({
  avisoId: id, comuna: "Ñuñoa", dormitorios: 2, banos: 2, m2: 58, precioUF: 3000, veredicto: "COMPRAR", score: 78, flujoCLP: -50000,
  arriendoCLP: 500000, vsParecidosPct: null, metro: null, esEntrada: false, alcanza: true, ...o,
});

export async function runInvierteV2E2(): Promise<{ hard: number }> {
  console.log("\n─── TIER INVIERTE-V2-E2 (Invierte con Franco, comprador · etapa 2 — el perfil, hasta cuánto, el resultado y los detalles sin créditos · 0 tokens) ───");
  const fallas: string[] = [];
  const F = (m: string) => fallas.push(m);
  try {
    // ── 1 · HASTA CUÁNTO (la regla de Fabrizio) ──
    {
      const m = { tasaPct: 4.1, uf: 39000 };
      // Sin preaprobación: el menor entre pie/20 % y pie + el crédito que cabe en el 25 % / 40 % de la renta, a 30 años.
      const credito = creditoPorRenta(2500000, 100000, 4.1, 39000);
      const cuota = Math.min(2500000 * 0.25, 2500000 * 0.4 - 100000);
      const i = 0.041 / 12;
      const esperado = (cuota * (1 - Math.pow(1 + i, -360)) / i) / 39000;
      if (!cerca(credito, esperado, 0.01)) F(`1 · el crédito por renta no es el del 25 % / 40 % a 30 años (${credito} vs ${esperado})`);
      const conCarga = creditoPorRenta(2500000, 600000, 4.1, 39000);
      if (!(conCarga < credito) || !cerca(conCarga, ((2500000 * 0.4 - 600000) * (1 - Math.pow(1 + i, -360)) / i) / 39000, 0.01)) F("1 · las otras cuotas no bajan el crédito por la carga del 40 %");
      // ⚠ ACTA (27-nov-2026, decisión de Fabrizio: UNA SOLA REGLA DEL TOPE con la asesoría, src/lib/tope/regla.ts): los gastos de la
      // compra (4,4 % en un usado) entran en los dos topes —por pie, pie ÷ 24,4 %; por renta, (pie + crédito) ÷ 1,044—. Las cifras de
      // abajo se reescribieron con esa regla; la forma de cada chequeo (el menor de los dos, menos preciso sin renta, el pie que cuenta)
      // no cambió.
      // ⚠ ACTA (30-nov-2026, decisión de Fabrizio): trámites de un usado de 2 % a 1,5 % → gastos 3,88 %: pie ÷ 23,88 % y (pie + crédito) ÷ 1,0388.
      const r = hastaCuanto({ preaprobado: "no", pieUF: 700, rentaCLP: 2500000, otrasCuotasCLP: 100000, ...m });
      if (r.fuente !== "renta" || !cerca(r.topeUF, Math.min(700 / 0.2388, (700 + credito) / 1.0388)) || r.menosPreciso) F("1 · el tope con renta no es el menor entre pie ÷ 23,88 % y (pie + crédito) ÷ 1,0388");
      const bajo = hastaCuanto({ preaprobado: "no", pieUF: 700, rentaCLP: 900000, otrasCuotasCLP: 0, ...m });
      if (bajo.limita !== "credito") F("1 · con poca renta no dice que limita el crédito");
      const sinRenta = hastaCuanto({ preaprobado: "tramite", pieUF: 500, noDiceRenta: true, rentaCLP: 3000000, ...m });
      if (sinRenta.fuente !== "solo_pie" || !cerca(sinRenta.topeUF, 500 / 0.2388) || !sinRenta.menosPreciso) F("1 · sin renta no es pie ÷ 23,88 % marcado menos preciso");
      // Con preaprobación: el banco financia el 80 %.
      const si = hastaCuanto({ preaprobado: "tengo", montoPreaprobadoUF: 2400, pieTiene: "si", ...m });
      if (si.fuente !== "preaprobacion" || !cerca(si.topeUF, 3000)) F("1 · con preaprobación y el pie completo no es monto / 0,8");
      const parte = hastaCuanto({ preaprobado: "tengo", montoPreaprobadoUF: 2400, pieTiene: "parte", pieUF: 300, ...m });
      if (!cerca(parte.topeUF, Math.min((2400 + 300) / 1.0388, 300 / 0.2388)) || parte.limita !== "pie") F("1 · con una parte del pie no es el menor entre (monto + pie) ÷ 1,0388 y pie ÷ 23,88 %");
      const todavia = hastaCuanto({ preaprobado: "tengo", montoPreaprobadoUF: 2400, pieTiene: "no", pieUF: 300, ...m });
      if (todavia.topeUF !== 0) F("1 · con preaprobación y sin pie el tope no es 0");
      const aprobada = hastaCuanto({ preaprobado: "no", pieUF: 700, rentaCLP: 900000, aprobadaUF: 2000, pieTiene: "si", ...m });
      // ⚠ ACTA (07-dic-2026, parte 4b de Franco en el depto): con un pie escrito, «Sí» ya no es monto ÷ 0,8: manda lo que permiten a la vez
      // el monto y ese pie (la asesoría guarda «si» apenas el pie es mayor que 0). Sin pie escrito sigue siendo monto ÷ 0,8 (arriba, `si`).
      if (aprobada.fuente !== "aprobada" || !cerca(aprobada.topeUF, Math.min(700 / 0.2388, (700 + 2000) / 1.0388))) F("1 · la preaprobación aprobada no reemplaza la estimación (o no mira el pie escrito)");
      if (REGLA_TOPE.piePct !== 20 || REGLA_TOPE.gastosPct !== 3.88 || REGLA_TOPE.dividendoMaxPct !== 25 || REGLA_TOPE.cargaMaxPct !== 40 || REGLA_TOPE.plazoAnios !== 30) F("1 · la regla no es 20 % + 3,88 % de gastos / 25 % / 40 % / 30 años");
      if (!r.supuestos || r.supuestos.tasaPct !== 4.1 || r.supuestos.uf !== 39000 || r.supuestos.version !== REGLA_TOPE.version) F("1 · los supuestos no van con el resultado");
      // En pantalla: segunda línea, «Sujeto a evaluación del banco»; con preaprobación, «según tu preaprobación».
      if (!/^Con tu pie y tu renta, estimamos que puedes comprar hasta UF 3\.500\. Sujeto a evaluación del banco\.$/.test(lineaTope({ topeUF: 3500, fuente: "renta" }, fmtUF))) F("1 · la línea del tope no es la de la lámina");
      if (!/^Según tu preaprobación/.test(lineaTope({ topeUF: 3000, fuente: "preaprobacion" }, fmtUF))) F("1 · con preaprobación la línea no dice «según tu preaprobación»");
      if (!/menos preciso/.test(lineaTope({ topeUF: 2500, fuente: "solo_pie" }, fmtUF))) F("1 · sin renta la línea no dice que es menos preciso");
    }

    // ── 2 · EL PERFIL: valida, precarga y es UN solo perfil ──
    {
      if (validarPerfil({ comunas: [], objetivo: "arriendo", preaprobado: "no", pieUF: 500, rentaCLP: 2000000 }).ok) F("2 · se acepta un perfil sin comunas");
      if (validarPerfil({ comunas: ["Ñuñoa"], objetivo: "arriendo", preaprobado: "no", pieUF: 500 }).ok) F("2 · se acepta sin renta sin marcar «Prefiero no decir mi renta»");
      if (!validarPerfil({ comunas: ["Ñuñoa"], objetivo: "arriendo", preaprobado: "no", pieUF: 500, noDiceRenta: true }).ok) F("2 · «Prefiero no decir mi renta» no deja seguir");
      if (validarPerfil({ comunas: ["Ñuñoa"], objetivo: "arriendo", preaprobado: "tengo", montoPreaprobadoUF: 2400 }).ok) F("2 · con preaprobación no pide si tiene el pie");
      const pre = validarPerfil({ comunas: ["Ñuñoa"], objetivo: "plusvalia", preaprobado: "tengo", montoPreaprobadoUF: "2.400", pieTiene: "si", rentaCLP: 9999999 });
      if (!pre.ok || pre.pedido.rentaCLP !== null || pre.pedido.montoPreaprobadoUF !== 2400) F("2 · con preaprobación se guarda la renta o no se lee el monto con puntos");
      const sinLaPregunta = JSON.stringify(PERFIL_COPY).toLowerCase();
      if (/tipo de renta|primera inversi/.test(sinLaPregunta)) F("2 · el perfil todavía pregunta el tipo de renta o si es su primera inversión");
      const c = comunasPrecargadas("Ñuñoa", ["Macul", "ñuñoa", "San Miguel"]);
      if (c.comunas.join("|") !== "Ñuñoa|Macul|San Miguel" || c.deEntrada !== "Ñuñoa" || c.dePerfil.join("|") !== "Macul|San Miguel") F("2 · las comunas no vienen primero la de entrada y después las del perfil, sin repetir");
      // ⚠ ACTA (20-nov-2026, decisión de Fabrizio): el «Sí» del contacto ya no llena el pie: solo muestra la ayuda «Para el depto que elegiste
      // necesitas UF X (20 %)». El campo va vacío y lo escribe la persona (§14b fija que el tope no salga del precio del depto).
      // ⚠ ACTA (27-nov-2026, regla única): la ayuda cuenta los gastos: 24,4 % del depto (793 de 3.250), no 20 % (650).
      // ⚠ ACTA (30-nov-2026): con gastos de 3,88 %, 23,88 % del depto: 776 de 3.250.
      if (ayudaPie("si", 3250) !== 776 || ayudaPie("parte", 3250) !== null || ayudaPie(null, 3250) !== null) F("2 · la ayuda del pie no es el 23,88 % del depto (pie y gastos) solo cuando dijo que tiene el pie");
      const srv = codigo("src/lib/invierte-v2/perfil-servidor.ts");
      if (!/const reemplaza = tope\.fuente !== "solo_pie";/.test(srv) || !/if \(reemplaza && tope\.topeUF > 0\) pbFila\.precio_max_uf = /.test(srv)) F("2 · el tope reemplaza el precio máximo también sin renta (o nunca)");
      if (!/precioMaxAnterior: anterior/.test(srv) || !/previo\?\.topeSupuestos\?\.precioMaxAnterior/.test(srv)) F("2 · el precio máximo anterior no se guarda (o se pisa en cada cambio)");
      if (!/const comunasAnterior = previo\s*\? \(\(previo\.topeSupuestos\?\.comunasAnterior[^;]*: \{ valor: \(pb\?\.comunas/.test(srv) || !/\.\.\.\(comunasAnterior \? \{ comunasAnterior \} : \{\}\)/.test(srv)) F("2 · las comunas de antes no se guardan la primera vez (o se pisan en cada cambio)");
      if (!/admin\.from\("perfil_busqueda"\)\.upsert\(pbFila, \{ onConflict: "user_id" \}\)/.test(srv) || !/comunas: pedido\.comunas, actualizado_at/.test(srv)) F("2 · las comunas no van al perfil de la selección semanal (no es un solo perfil)");
      // Nada se escribe antes de confirmar: el formulario solo llama a la ruta en «Ver mis opciones».
      const form = codigo("src/components/invierte-v2/PerfilForm.tsx");
      if ((form.match(/fetch\(/g) ?? []).length !== 1 || !/async function verOpciones[\s\S]{0,900}fetch\("\/api\/invierte-v2\/perfil"/.test(form)) F("2 · el perfil escribe algo antes de «Ver mis opciones»");
      if (!/<IndicadorPasosPerfil paso=\{1\} \/>/.test(form) || !/<IndicadorPasosPerfil paso=\{2\} \/>/.test(form)) F("2 · el perfil no lleva el indicador de pasos");
      if (PERFIL_COPY.paso1 !== "Paso 1 de 2 · Qué buscas" || PERFIL_COPY.paso2 !== "Paso 2 de 2 · Tu financiamiento") F("2 · el indicador no dice los pasos de la lámina");
    }

    // ── 3 · LAS OPCIONES, LAS ETIQUETAS Y EL CASO ──
    {
      const entrada = op("E", { esEntrada: true, precioUF: 3250, score: 78 });
      const a = op("A", { precioUF: 2980, flujoCLP: -21000, score: 77, metro: { estacion: "Ñuñoa", metros: 430 } });
      const b = op("B", { precioUF: 3090, flujoCLP: -38000, score: 81, vsParecidosPct: -7 });
      const c = op("C", { precioUF: 2640, flujoCLP: -44000, score: 76, comuna: "San Miguel" });
      const lejos = op("X", { precioUF: 5000, alcanza: false });
      const ops = elegirOpciones(entrada, [a, b, c, lejos], "arriendo", ["poner_plata"]);
      if (ops[0]?.avisoId !== "E" || ops.some((o) => o.avisoId === "X") || ops.length > MAX_OPCIONES) F("3 · las opciones no parten por la de entrada o traen una que no alcanza");
      if (ops[1]?.avisoId !== "A") F("3 · con «poner plata» la primera sumada no es la que menos pide al mes");
      const et = etiquetar(ops);
      if (et.get("E") !== "el_que_elegiste" || et.get("A") !== "menos_al_mes" || et.get("B") !== "mejor_precio" || et.get("C") !== "pie_mas_bajo") F(`3 · las etiquetas no son las de la regla (${JSON.stringify(Object.fromEntries(et))})`);
      // Una etiqueta dice algo cierto: «El mejor puntaje» no cae en otro si el mejor ya tiene otra etiqueta.
      const et2 = etiquetar([entrada, op("P", { score: 90, flujoCLP: 10000 }), op("Q", { score: 80, flujoCLP: -90000, precioUF: 3100 })]);
      if (et2.get("Q") !== "tambien_conviene") F(`3 · una etiqueta cae en uno que no es el mejor en eso (${et2.get("Q")})`);
      // Los tres casos.
      if (casoDe(ops) !== "alcanza") F("3 · el suyo le alcanza y no da el caso normal");
      if (casoDe([{ ...entrada, alcanza: false }, a]) !== "caso1") F("3 · el suyo no alcanza, otros sí, y no da el caso 1");
      if (casoDe([{ ...entrada, alcanza: false }]) !== "caso2") F("3 · no alcanza ninguno y no da el caso 2");
      // Por qué no alcanza: Y = 20 % del precio − su pie; la renta limita el crédito; con las dos, ambos datos.
      const tRenta = hastaCuanto({ preaprobado: "no", pieUF: 300, rentaCLP: 2500000, otrasCuotasCLP: 0, tasaPct: 4.1, uf: 39000 });
      const p1 = porQueNoAlcanza(3250, tRenta, 300);
      // ⚠ ACTA (27-nov-2026, regla única): el pie que pide un depto de UF 3.250 cuenta los gastos: 793, así que le faltan 493 (no 350).
      // ⚠ ACTA (30-nov-2026): con gastos de 3,88 % pide 776 (23,88 %), así que le faltan 477.
      if (!p1 || p1.motivo !== "pie" || p1.faltaPieUF !== 477) F(`3 · falta de pie mal calculada (${JSON.stringify(p1)})`);
      const tCred = hastaCuanto({ preaprobado: "no", pieUF: 900, rentaCLP: 700000, otrasCuotasCLP: 0, tasaPct: 4.1, uf: 39000 });
      const p2 = porQueNoAlcanza(3250, tCred, 900);
      if (!p2 || p2.motivo !== "credito" || p2.faltaPieUF !== 0) F(`3 · con el pie de sobra no dice que limita la renta (${JSON.stringify(p2)})`);
      const tAmbas = hastaCuanto({ preaprobado: "no", pieUF: 300, rentaCLP: 700000, otrasCuotasCLP: 0, tasaPct: 4.1, uf: 39000 });
      const p3 = porQueNoAlcanza(3250, tAmbas, 300);
      if (!p3 || p3.motivo !== "pie_y_credito") F("3 · con las dos no dice las dos");
      // ⚠ ACTA (27-nov-2026, regla única): con UF 300 de pie llega hasta UF 1.229 (300 ÷ 24,4 %): el de 1.400 ya no le alcanza de verdad;
      // el chequeo pasa a uno de 1.200, que sí. Y el de 1.300, que con la regla vieja alcanzaba, ahora dice que falta pie.
      if (porQueNoAlcanza(1200, tRenta, 300) !== null) F("3 · dice que no alcanza uno que sí");
      if (porQueNoAlcanza(1300, tRenta, 300)?.motivo !== "pie") F("3 · un depto que pide más pie con los gastos dice que alcanza");
      // Textos de la tabla.
      if (MIN_PARECIDOS !== 30 || vsParecidos(3000, 50, { precioM2UF: 70, n: 29 }) !== null || vsParecidos(3000, 50, { precioM2UF: 75, n: 40 }) !== -20) F("3 · precio contra parecidos se muestra con menos de 30 parecidos (o mal calculado)");
      if (textoMetro({ estacion: "Ñuñoa", metros: 437 }) !== "Estación Ñuñoa, a 450 m aprox." || /min/.test(textoMetro({ estacion: "X", metros: 1200 }))) F("3 · el metro no es «Estación X, a N m aprox.» (o inventa minutos)");
      // ⚠ ACTA (18-nov-2026, decisión de Fabrizio) · la fila se llama «Al mes (con pie 20 %)»: «Te sobran $X» o «Pones $Y» en
      // rojo (monto negativo), en la tabla y en la base; la etiqueta del mejor flujo dice «más te deja» si deja plata.
      const sobra = textoAlMes({ flujoCLP: 72058 }), pone = textoAlMes({ flujoCLP: -62000 });
      // ⚠ ACTA 15-dic-2026 (paso 6 del recorrido, puntos 1 y 3, decisión de Fabrizio): a miles («Te sobran $72.000»), y la etiqueta del
      // que pone menos dice «Con el que pones menos al mes» (sin «pide»). «Pones» ya no va en rojo desde el 24-nov; el campo sigue.
      if (sobra.t !== "Te sobran $72.000" || sobra.pones || pone.t !== "Pones $62.000" || !pone.pones) F("3 · «Al mes» no dice «Te sobran $X» / «Pones $Y» (en rojo)");
      if (textoEtiqueta("menos_al_mes", { flujoCLP: 72058 }) !== "El que más te deja al mes" || textoEtiqueta("menos_al_mes", { flujoCLP: -62000 }) !== "Con el que pones menos al mes" || textoEtiqueta("mejor_precio", { flujoCLP: 72058 }) !== "Mejor precio frente a sus parecidos") F("3 · la etiqueta del mejor flujo no cambia según deje plata o no");
      const res = codigo("src/components/invierte-v2/ResultadoOpciones.tsx");
      // ⚠ ACTA (19-nov-2026, láminas del 19-nov, entregas 2 y 3): la lista se reemplazó por las tarjetas cortas: cada alternativa dice UN indicador contra el
      // suyo (indicadorAlternativa), no la etiqueta. «Al mes» en rojo sigue en la tabla a pedido y en el elegido.
      // ⚠ ACTA (24-nov-2026, Fabrizio): «Al mes» de la tabla va en negro (la excepción de Invierte, abajo); la fila y su dato siguen.
      if (!/const m = textoAlMes\(o\); return \{ t: m\.pones \? <span data-inv2="pones">\{m\.t\}<\/span> : m\.t, c: cls\(o\.flujoCLP, mejorPones\) \};/.test(res) || !/indicadorAlternativa\(o, entrada, grupo,/.test(res) || /ETIQUETAS\[/.test(res)) F("3 · la tabla no dice «Al mes», o la alternativa no dice su indicador");
      // ⚠ ACTA (24-nov-2026): «Pones» ya no va en rojo en ningún lugar de Invierte; la clase se retiró (prueba de la excepción, abajo).
      const base = codigo("src/components/invierte-v2/VistaBase.tsx"); // ⚠ ACTA (19-nov-2026): lo que dibuja la base vive en VistaBase (la usan la página y /dev/invierte-v2/base)
      // ⚠ ACTA (19-nov-2026, base completa): los datos del depto vienen en `d.datos` (base-servidor › leerBase).
      // ⚠ ACTA (20-nov-2026, etapa 3 A1, lámina 3.3-base): la tarjeta de la base vive en TarjetaDepto (TarjetaBase); «Al mes» es su tercer dato.
      const td3 = codigo("src/components/invierte-v2/TarjetaDepto.tsx");
      // ⚠ ACTA (23-nov-2026, ficha): «Al mes» de cada depto va como cuarta cifra (CuatroCifras, en rojo si pone: §27a).
      if (!/<TarjetaBase /.test(base) || !/<CuatroCifras c=\{ficha\?\.cifras \?\? sinFicha\(datos\)\} variante="base" \/>/.test(td3) ) F("3 · la base no dice «Al mes» de cada depto");
      // ⚠ EXCEPCIÓN DE INVIERTE (24-nov-2026, decisión de Fabrizio): la regla general pone en rojo los montos negativos; en Invierte el rojo
      // es solo el botón principal cuando le toca a la persona. «Pones al mes» va en NEGRO en la ficha, la base, el resultado, el bloque de
      // la oferta, «A este precio» y la tabla de la contraoferta: la etiqueta ya dice «Pones».
      const neg3 = { publicadoUF: 3090, arriendoCLP: 540000, capRatePct: 5.1, flujoCLP: -30000, pocosComparables: false };
      const htmlNeg3 = ["ficha", "base", "resultado"].map((v) => renderToStaticMarkup(createElement(CuatroCifras, { c: neg3, variante: v as "ficha" })))
        .concat(renderToStaticMarkup(createElement(OfertaForm, { avisoId: "x", urlFirmar: "/f", postura: "negocia_poco", pisoUF: 2905, recomendadoUF: 2936, altoUF: 2966, publicadoUF: 3090, razones: [], avisoFuertePct: 10, montoInicial: 3090, motor: { ...MOTOR_MUESTRA, arriendoCLP: 100000, cuerpo: { ...MOTOR_MUESTRA.cuerpo, arriendo: 100000 } } })));
      if (htmlNeg3.some((h) => /iv2-pones|signal-red/.test(h)) || !htmlNeg3[0].includes("Pones al mes") || /iv2-pones/.test(["CuatroCifras", "ResponderContraoferta", "ResultadoOpciones", "VistaBase", "TarjetaDepto", "VistaDepto"].map((x) => codigo(`src/components/invierte-v2/${x}.tsx`)).join("")) || /\.iv2-pones\s*\{/.test(leer("src/components/invierte-v2/invierte-v2.css")) || /\.iv2-4c-v\.iv2-pones|\.iv2-4c-precio-lista dd\.iv2-pones/.test(leer("src/components/invierte-v2/invierte-v2.css"))) F("3 · en Invierte «Pones» va en rojo en las cifras, la oferta, la contraoferta, la tabla del resultado o la línea de lo que cambió (la excepción dice negro)");
      // «Estás cerca» solo si lo que falta es poco (el más barato, a lo más un 10 % sobre lo que puede comprar), igual con pie y renta.
      if (UMBRAL_CERCA_PCT !== 10 || !estaCerca(1000, 1100) || estaCerca(1000, 1101) || estaCerca(1000, null) || estaCerca(0, 900)) F("3 · el umbral de «Estás cerca» no es el 10 %");
      if (RESULTADO_COPY.caso2.tituloCredito(false) !== "Hoy tu renta limita el crédito" || RESULTADO_COPY.caso2.tituloCredito(true) !== "Estás cerca: tu renta limita el crédito" || RESULTADO_COPY.caso2.tituloPie("97", false) !== "Hoy te faltan UF 97 de pie" || RESULTADO_COPY.caso2.tituloPie("97", true) !== "Estás cerca: te faltan UF 97 de pie") F("3 · los títulos del caso 2 no son «Hoy…» / «Estás cerca: …»");
      if (!/const cerca = estaCerca\(p\.tope\.topeUF, z\);/.test(res) || !/R\.caso2\.tituloCredito\(cerca\)/.test(res) || !/R\.caso2\.tituloPie\(fmtUF\(pq\?\.faltaPieUF \?\? 0\), cerca\)/.test(res)) F("3 · el caso 2 no decide «Estás cerca» con el umbral");
      if (RESULTADO_COPY.filas.pones !== "Al mes (con pie 20 %)" || RESULTADO_COPY.filas.metro !== "Metro" || /según tu pie/i.test(RESULTADO_COPY.notaTablaPie + RESULTADO_COPY.notaTabla)) F("3 · la tabla no dice «con pie 20 %», la fila no se llama Metro, o la nota dice «según tu pie»");
      if (RESULTADO_COPY.compararAvisoPc(MAX_OPCIONES) !== "" || !/Desliza la tabla/.test(RESULTADO_COPY.compararAvisoPc(7))) F("3 · con más de cinco deptos el PC no dice que la tabla se desliza");
      // Abrir los detalles tarda ≈ 10 s: una capa dice que está cargando, en el resultado y en la base.
      if (!/\{abriendo && <CargandoDetalles \/>\}/.test(codigo("src/components/invierte-v2/ResultadoOpciones.tsx")) || !/\{estado === "abriendo" && <CargandoDetalles \/>\}/.test(codigo("src/components/invierte-v2/BotonDetalles.tsx"))) F("3 · abrir los detalles no muestra que está cargando");
      // La lectura de Franco usa las mismas etiquetas (no nombra a otro como «el que menos te pide al mes»).
      const lec = lecturaDeFranco(ops, "arriendo", ["poner_plata"], Object.fromEntries(et));
      if (!lec.destacado || !/^el de Ñuñoa de 60 m² es el que mejor calza$/.test(lec.destacado) && !/^el de Ñuñoa/.test(lec.destacado) || !/^Buscas arriendo mes a mes y te preocupa poner plata cada mes\. Con eso,$/.test(lec.intro)) F(`3 · la lectura no parte por lo que respondió (${JSON.stringify(lec)})`);
      const lecSinA = lecturaDeFranco(ops, "arriendo", ["poner_plata"], { E: "el_que_elegiste", B: "menos_al_mes" });
      if (!/^el de Ñuñoa/.test(lecSinA.destacado ?? "") || !/con el que pones menos al mes/.test(lecSinA.resto)) F("3 · la lectura no sigue a la etiqueta «menos al mes»"); // acta 15-dic-2026: sin «pide»
      const conSobra = ops.map((o) => (o.avisoId === "B" ? { ...o, flujoCLP: 40000 } : o));
      const lecSobra = lecturaDeFranco(conSobra, "arriendo", ["poner_plata"], { E: "el_que_elegiste", B: "menos_al_mes" });
      if (!/más te deja al mes/.test(lecSobra.resto) || /menos te pide/.test(lecSobra.resto)) F("3 · la lectura dice «menos te pide» de uno que deja plata");
      if (/[ÁÉÍÓÚA-Z]/.test((lec.destacado ?? "").charAt(0))) F("3 · la lectura arranca con mayúscula después de «Con eso,»");
      const sinIA = codigo("src/lib/invierte-v2/opciones.ts") + codigo("src/components/invierte-v2/ResultadoOpciones.tsx");
      if (/anthropic|claude|messages\.create/i.test(sinIA)) F("3 · la lectura de Franco usa IA");
    }

    // ── 4 · LA ELECCIÓN: como mucho seis, solo opciones que le alcanzan ──
    {
      if (MAX_ACTIVOS !== 6) F("4 · el máximo de deptos activos no es 6");
      const srv = codigo("src/lib/invierte-v2/perfil-servidor.ts");
      if (!/if \(ids\.length > max\) return \{ ok: false, error: "maximo" \};/.test(srv) || !/some\(\(f\) => !f\.alcanza\)\) return \{ ok: false, error: "fuera" \};/.test(srv)) F("4 · la elección acepta más de seis o una que no alcanza");
      if (!/elegir\(createServiceClient\(\), \{ id: user\.id, email: user\.email \?\? null \}, ids, MAX_ACTIVOS,/.test(codigo("src/app/api/invierte-v2/eleccion/route.ts"))) F("4 · la ruta no pasa el máximo");
      if (!/if \(n\.size < MAX_ACTIVOS\) n\.add\(id\)/.test(codigo("src/components/invierte-v2/ResultadoOpciones.tsx"))) F("4 · la pantalla deja marcar más de seis");
      // Lo que deja de alcanzar se marca, no se borra; lo presentado queda en la bitácora con la orden.
      if (/from\(T_DEPTOS\)\.delete/.test(srv) || !/alcanza: o\.alcanza, fuera_de_alcance_at: o\.alcanza \? null : ahora/.test(srv)) F("4 · lo que deja de alcanzar se borra en vez de marcarse");
      // ⚠ ACTA (18-nov-2026, pregunta de Fabrizio por el sexto depto) · lo elegido que salió del top de Franco sigue en la tabla
      // (al final, marcado) y no se marca fuera de alcance por no aparecer: solo por precio.
      // ⚠ ACTA (19-nov-2026, láminas del 19-nov, entregas 2 y 3): el resultado muestra el de entrada y las recomendaciones de Franco (como mucho tres, contando las
      // que ya eligió); lo sumado desde el mapa no aparece y la elección no lo suelta (solo suelta las del resultado).
      if (!/const elegidasFranco = filasPrev\.filter\(\(x\) => x\.f\.estado === "elegido"\);/.test(srv) || !/\.in\("origen", \["entrada", "franco"\]\)\.not\("aviso_id", "in"/.test(srv)) F("4 · las recomendaciones que ya eligió desaparecen del resultado, o la elección suelta lo sumado desde el mapa");
      if (/!opciones\.some\(\(o\) => o\.avisoId === p\.aviso_id\) && p\.alcanza/.test(srv)) F("4 · salir del top de Franco se marca como fuera de alcance");
      if (!/accion: "depto_presentado"/.test(srv) || !/ordenId: orden\.id, actor: "sistema", accion: "depto_presentado"/.test(srv)) F("4 · lo que Franco le presentó no queda con la orden en la bitácora");
      if (!/tipo: "avisar_alcance"/.test(srv)) F("4 · «Avísenme» no crea la tarea avisar_alcance");
    }

    // ── 5 · /invierte decide con el perfil y la elección ──
    {
      const c = (x: Partial<Parameters<typeof destinoInvierte>[0]>) => { const d = destinoInvierte({ sesion: true, acceso: true, firmo: true, contacto: null, ...x }); return "url" in d ? d.url : d.tipo; };
      if (c({}) !== URL_PARTIMOS || c({ perfil: true }) !== URL_OPCIONES || c({ perfil: true, eligio: true }) !== URL_BASE) F("5 · /invierte no manda firmó→Partimos, perfil→resultado, eligió→base");
      // Sin sesión, a la entrada vigente con la vuelta a /invierte; ningún archivo del flujo enlaza a /login ni a /register.
      if (c({ sesion: false }) !== "/entrar?next=%2Finvierte" || c({ sesion: false, acceso: false }) !== "/entrar?next=%2Finvierte") F("5 · /invierte sin sesión no manda a /entrar con la vuelta");
      for (const f of ["src/lib/invierte-v2/destino.ts", "src/app/invierte/[avisoId]/firma/page.tsx", "src/app/invierte/page.tsx", "src/components/invierte-v2/PerfilForm.tsx", "src/components/invierte-v2/ResultadoOpciones.tsx", "src/app/invierte/base/page.tsx", "src/components/invierte-v2/VistaBase.tsx", "src/app/invierte/documentos/page.tsx", "src/app/invierte/[avisoId]/sumar/page.tsx", "src/components/invierte-v2/MenuBase.tsx"]) {
        if (/["'`]\/(login|register)\b/.test(codigo(f))) F(`5 · ${f} enlaza a /login o /register`);
      }
      if (c({ sesion: false }) === URL_BASE || c({ acceso: false, perfil: true, eligio: true }) !== "no-existe") F("5 · /invierte salta la sesión o el acceso");
      for (const r of ["src/app/api/invierte-v2/perfil/route.ts", "src/app/api/invierte-v2/eleccion/route.ts", "src/app/api/invierte-v2/avisar/route.ts", "src/app/api/invierte-v2/sumar/route.ts"]) {
        if (!/const user = await personaConAcceso\(\);\s*if \(!user\) return NO_EXISTE\(\);/.test(codigo(r))) F(`5 · ${r} responde sin acceso`);
      }
      // Con la espera (loading.tsx) la página ya respondió 200 cuando corre su notFound(): el 404 lo da el layout, que va arriba.
      if (!/if \(!user \|\| !acceso\) notFound\(\);/.test(codigo("src/app/invierte/opciones/layout.tsx"))) F("5 · /invierte/opciones responde 200 sin acceso (el layout no decide el acceso arriba de la espera)");
      for (const p of ["src/app/invierte/perfil/page.tsx", "src/app/invierte/opciones/page.tsx", "src/app/invierte/base/page.tsx", "src/app/invierte/documentos/page.tsx", "src/app/invierte/perfil/actualizado/page.tsx"]) {
        if (!/if \(!user \|\| !acceso\) notFound\(\);/.test(codigo(p)) || !/force-dynamic/.test(codigo(p))) F(`5 · ${p} no da 404 sin acceso`);
      }
    }

    // ── 6 · VER DETALLES SIN GASTAR CRÉDITOS, Y SU CATEGORÍA PROPIA ──
    {
      const det = codigo("src/lib/invierte-v2/detalles.ts");
      if (!/if \(!\(await accesoInvierteV2\(user\)\)\) return false;/.test(det) || !/return !!orden && !!depto;/.test(det) || !/deptoDelFlujo\(admin, avisoId\)/.test(det)) F("6 · ver gratis no exige acceso, orden firmada y depto usado");
      const ruta = codigo("src/app/api/lo-que-sigue/guia/analizar/route.ts");
      if (!/const gratisInvierte = desdeExplorar \? await verGratisInvierte\(admin, user, b\.avisoId\) : false;/.test(ruta)) F("6 · los detalles gratis no se deciden en la ruta del mapa");
      if (!/if \(gratisInvierte\) return \{ ok: true, mode: MODO_INVIERTE, devolucion: \{ tipo: "nada" \} \};\s*const c = await ensureCreditCharged/.test(ruta)) F("6 · quien firmó gasta un crédito al ver los detalles");
      if (!/const ae = gratisInvierte \? null : await emitirEventoMeta\(/.test(ruta)) F("6 · los detalles del flujo mandan un evento a Meta");
      if (!/if \(mode === MODO_INVIERTE\) waitUntil\(capturarServidor\(\{ event: EVENTO_DETALLE_ABIERTO/.test(ruta) || !/via: desde, cobro: mode, precioNegociado \}\)\)/.test(ruta)) F("6 · los detalles abiertos no quedan medidos por persona (evento inv2_ y el cobro en analisis_creado)");
      if (!codigo("src/lib/invierte-v2/detalles.ts").includes('"inv2_detalle_abierto"')) F("6 · el evento no lleva el prefijo inv2_");
      if (!/\.or\("charge_mode\.is\.null,charge_mode\.neq\.invierte"\)/.test(codigo("src/app/admin/operacion/page.tsx")) || !/\.eq\("charge_mode", "invierte"\)/.test(codigo("src/app/admin/operacion/page.tsx"))) F("6 · el panel de operación cuenta los detalles como Pro o no los muestra aparte");
      const embudo = codigo("src/lib/admin-funnel-data.ts");
      if (!/\.eq\("charge_mode", "invierte"\)/.test(embudo) || /in\("charge_mode", \[[^\]]*invierte/.test(embudo) || !/detallesInvierte,/.test(embudo)) F("6 · el embudo no tiene la categoría propia (o la cuenta como gratis)");
      if (!/\.\.\.\(p\.cobro \? \{ cobro: p\.cobro \} : \{\}\)/.test(codigo("src/lib/medicion-activacion.ts"))) F("6 · PostHog no distingue el cobro de los análisis");
      const mig = leer("supabase/migrations/20261119_invierte_v2_etapa2.sql");
      if (!/'anon_cap','invierte'\)\)/.test(mig) || !/'gestionar_corredor','avisar_alcance'\)/.test(mig)) F("6 · el archivo de la migración no es igual a lo aplicado (invierte / avisar_alcance)");
      // Los «Ver detalles» del flujo van por la ruta del mapa con pie 20 % y 30 años (la que decide el modo invierte).
      // ⚠ ACTA (18-nov-2026, entrega 2) · ahora por detalles-cliente.ts, en modo Invierte (`invierte: true`): abre directo lo ya
      // preparado y lee por el carril. Los dos botones llaman a `abrirDetalles`; el cuerpo es el de la ruta del mapa.
      const dc = codigo("src/lib/invierte-v2/detalles-cliente.ts");
      if (!/export const URL_DETALLES = "\/api\/lo-que-sigue\/guia\/analizar";/.test(dc) || JSON.stringify(JSON.parse(cuerpoDetalles("a", "abrir"))) !== JSON.stringify({ avisoId: "a", explorar: true, piePct: 20, plazoAnios: 30, invierte: true, origenInvierte: "abrir" })) F("6 · los detalles del flujo no van por la ruta del mapa con pie 20 %, 30 años y el modo Invierte");
      for (const f of ["src/components/invierte-v2/ResultadoOpciones.tsx", "src/components/invierte-v2/BotonDetalles.tsx"]) {
        if (!/const id = await abrirDetalles\((o\.)?avisoId\);/.test(codigo(f)) || /fetch\("\/api\/lo-que-sigue\/guia\/analizar"/.test(codigo(f))) F(`6 · ${f} no abre los detalles por detalles-cliente (modo Invierte)`);
      }
    }

    // ── 8 · ENTREGA 2: EL CARRIL, ABRIR DIRECTO, PREPARAR AL ELEGIR, LOS CAMBIOS Y SU CORREO ──
    {
      // ⚠ ACTA (20-nov-2026, decisión de Fabrizio): el carril lee también al firmar y al mostrarse el resultado, con su mismo tope, memoria y fusible;
      // la bitácora los anota con su origen («firma», «resultado»; SQL 20261125_lecturas_invierte_origenes para Claude).
      if (!/await chequearPublicacionInvierte\(admin, \{ avisoId, userId: user\.id, origen: "firma" \}\)/.test(codigo("src/app/api/invierte-v2/firma/route.ts")) || !/chequearPublicacionInvierte\(admin, \{ avisoId, userId: user\.id, origen: "resultado", forzar: true \}\)/.test(codigo("src/app/api/invierte-v2/lectura/route.ts"))) F("8 · el carril no lee al firmar o al mostrarse el resultado (o lo hace con otro origen)");
      if (!/'firma', 'resultado'/.test(leer("supabase/migrations/20261125_lecturas_invierte_origenes.sql"))) F("8 · el SQL de los orígenes nuevos del carril no está");
      // El resguardo que anotaba como 'abrir' mientras faltaba ese SQL se retiró (20-nov-2026: aplicado por Claude y verificado).
      // El carril: 60 pedidos por hora, memoria de 24 horas, fusible; lee también lo que la memoria da por despublicado.
      if (TOPE_CARRIL_POR_HORA !== 60 || RELECTURA_MS !== 24 * 3600 * 1000) F("8 · el carril no es de 60 pedidos por hora con relectura cada 24 horas");
      const ahora = new Date("2026-11-20T12:00:00Z");
      const hace = (h: number) => new Date(ahora.getTime() - h * 3600 * 1000);
      if (!leidaFresca(hace(23), ahora) || leidaFresca(hace(25), ahora) || leidaFresca(null, ahora)) F("8 · la memoria del carril no es de 24 horas");
      const dobles = (o: { estado?: "publicado" | "despublicado" | null; leidaAt?: Date | null; fusible?: boolean; lectura?: Awaited<ReturnType<DepsCarril["leer"]>> }) => {
        const r = { leidas: 0, fusibles: [] as string[] };
        const d: DepsCarril = {
          memoria: async () => ({ estado: o.estado ?? null, leidaAt: o.leidaAt ?? null }),
          fusible: async () => !!o.fusible,
          saltarFusible: async (m) => { r.fusibles.push(m); },
          leer: async () => { r.leidas++; return o.lectura ?? { leida: true, motivo: "publicado", codigo: 200, anio: null, gets: 2 }; },
        };
        return { d, r };
      };
      const a = dobles({ estado: "publicado", leidaAt: hace(2) });
      if ((await chequearPorCarril(a.d, ahora)).sinLeer !== "fresca" || a.r.leidas) F("8 · el carril lee un depto leído hace menos de 24 horas");
      const b = dobles({ estado: "despublicado", leidaAt: hace(30) });
      const rb = await chequearPorCarril(b.d, ahora);
      if (b.r.leidas !== 1 || rb.estado !== "publicado") F("8 · el carril no relee un despublicado (no sabría si volvió a publicarse)");
      const c = dobles({ fusible: true });
      if ((await chequearPorCarril(c.d, ahora)).sinLeer !== "fusible" || c.r.leidas) F("8 · el carril lee con el fusible puesto");
      const bl = dobles({ lectura: { leida: true, motivo: "bloqueo", codigo: 403, anio: null, gets: 1 } });
      await chequearPorCarril(bl.d, ahora);
      if (bl.r.fusibles[0] !== "bloqueo") F("8 · un bloqueo no salta el fusible del carril");
      const ra = dobles({ estado: "publicado", lectura: { leida: true, motivo: "publicado", codigo: 200, anio: null, gets: 2, rara: true } });
      const rra = await chequearPorCarril(ra.d, ahora);
      if (ra.r.fusibles[0] !== "rara" || rra.lectura?.leida !== true) F("8 · una respuesta rara no salta el fusible del carril");
      // El carril cuenta y anota en SU bitácora, nunca en la de las personas.
      const cs = codigo("src/lib/invierte-v2/carril-servidor.ts");
      if (!/from\("lecturas_invierte"\)\.select\("id", \{ count: "exact", head: true \}\)/.test(cs) || !/from\("lecturas_invierte"\)\.insert\(/.test(cs) || /lecturas_ficha/.test(cs)) F("8 · el carril cuenta o anota en la bitácora de las personas");
      if (!/return error \|\| count == null \? Number\.POSITIVE_INFINITY : count;/.test(cs) || !/leerFicha\(ficha, "clic", almacen, bajarFicha, new Date\(\), \{ tope: TOPE_CARRIL_POR_HORA(?:, puerta: "invierte")? \}\)/.test(cs)) F("8 · el carril no usa su tope (o sin conteo no se da por lleno)");
      // La ruta, en modo Invierte: lo preparado se abre ANTES de leer nada o de prepararlo; lo demás lee por el carril.
      const ruta = codigo("src/app/api/lo-que-sigue/guia/analizar/route.ts");
      const iYa = ruta.indexOf("const ya = await detallesPreparados(admin, user.id, b.avisoId);"), iMeta = ruta.indexOf("const ae = gratisInvierte ? null : await emitirEventoMeta("), iChq = ruta.indexOf("async chequear() {");
      if (!/const modoInvierte = gratisInvierte && b\.invierte === true;/.test(ruta) || iYa < 0 || iYa > iMeta || iYa > iChq || !/if \(ya\) return salir\(NextResponse\.json\(\{ id: ya, estado: "ya-creado"/.test(ruta)) F("8 · abrir lo ya preparado no es directo (lee o prepara antes)");
      if (!/async chequear\(\) \{\s*if \(modoInvierte\) \{\s*const c = await chequearPublicacionInvierte\(admin, \{ avisoId: b\.avisoId!, userId: user\.id, origen: b\.origenInvierte === "elegir" \? "elegir" : "abrir" \}\);/.test(ruta)) F("8 · el modo Invierte lee la ficha por el tope de las personas");
      // Preparar al elegir, y al entrar a la base lo que falte.
      // ⚠ ACTA (20-nov-2026, decisión de Fabrizio): al elegir, además, se olvida el menú y se refresca el caché de navegación (§11d).
      if (!/if \(res\.ok\) \{ prepararEnSegundoPlano\(Array\.from\(marcados\)\); olvidarMenu\(\); router\.push\(URL_BASE\); router\.refresh\(\); return; \}/.test(codigo("src/components/invierte-v2/ResultadoOpciones.tsx"))) F("8 · los detalles no se preparan al elegir");
      if (!/keepalive: true/.test(codigo("src/lib/invierte-v2/detalles-cliente.ts")) || !/cuerpoDetalles\(id, "elegir"\)/.test(codigo("src/lib/invierte-v2/detalles-cliente.ts"))) F("8 · la preparación no sigue si cambia la pantalla o no lee como «elegir»");
      const base = codigo("src/components/invierte-v2/VistaBase.tsx"); // ⚠ ACTA (19-nov-2026): lo que dibuja la base vive en VistaBase (la usan la página y /dev/invierte-v2/base)
      // ⚠ ACTA (19-nov-2026, base completa): qué está preparado lo lee base-servidor › leerBase (guia_analisis con informe) y la
      // página prepara los que no.
      if (!/<PrepararDetalles avisoIds=\{sinPreparar\} \/>/.test(base) || !/const sinPreparar = base\.elegidos\.filter\(\(d\) => !d\.preparado\)/.test(base) || !/\.from\("guia_analisis"\)[^\n]*\.not\("analysis_id", "is", null\)/.test(codigo("src/lib/invierte-v2/base-servidor.ts"))) F("8 · la base no prepara lo que quedó sin preparar");
      // Los cambios: los umbrales aprobados.
      const v: Vigente = { precioUF: 3000, publicado: true, veredicto: "COMPRAR", flujoCLP: 20000, alcanza: true, publicadorId: 7 };
      const h = (o: Partial<Parameters<typeof detectarCambios>[1]>) => ({ precioUF: 3000, publicado: true, veredicto: "COMPRAR", flujoCLP: 20000, alcanza: true, publicadorId: 7, ...o });
      if (UMBRAL_LINEA_PCT !== 0.5 || UMBRAL_CORREO_PCT !== 2) F("8 · los umbrales no son 0,5 % (línea) y 2 % (correo)");
      if (detectarCambios(v, h({ precioUF: 2990 })).length) F("8 · un cambio de 0,33 % sale en la base");
      const c1 = detectarCambios(v, h({ precioUF: 2970 }));
      if (c1.length !== 1 || c1[0].tipo !== "precio_baja" || !c1[0].enBase || c1[0].relevante) F("8 · un cambio de 1 % no va en la base sin correo");
      const c2 = detectarCambios(v, h({ precioUF: 2850, flujoCLP: 52000, veredicto: "COMPRAR" }));
      if (!c2.find((c) => c.tipo === "precio_baja" && c.relevante) || !c2.find((c) => c.tipo === "al_mes" && c.relevante)) F("8 · bajar 5 % y dejar $32.000 más al mes no va al correo");
      const c3 = detectarCambios(v, h({ precioUF: 3030, alcanza: false }));
      if (!c3.find((c) => c.tipo === "precio_sube" && c.relevante)) F("8 · subir y dejar de alcanzar no va al correo");
      if (detectarCambios(v, h({ veredicto: "BUSCAR OTRA", flujoCLP: -40000 })).length) F("8 · un veredicto o un al mes que cambian sin cambio de la publicación se le avisan");
      const c4 = detectarCambios(v, h({ publicado: false }));
      if (c4.length !== 1 || c4[0].tipo !== "despublicado" || !c4[0].relevante) F("8 · dejar de estar publicado no va al correo");
      const c5 = detectarCambios({ ...v, publicado: false }, h({ publicado: true }));
      if (!c5.find((c) => c.tipo === "republicado" && c.relevante)) F("8 · volver a publicarse no va al correo");
      const c6 = detectarCambios(v, h({ publicadorId: 9 }));
      if (c6.length !== 1 || c6[0].tipo !== "publicador" || c6[0].enBase || c6[0].relevante) F("8 · quién publica se le avisa a la persona (debe ser solo tarea)");
      // Los textos aprobados.
      if (lineaCambio({ tipo: "precio_baja", antes: { precioUF: 3000 }, despues: { precioUF: 2850 } }, "2026-11-20") !== "Bajó UF 150 el 20 de noviembre") F("8 · la línea del precio no es «Bajó UF 150 el 20 de noviembre»");
      if (lineaCambio({ tipo: "despublicado", antes: {}, despues: {} }, "2026-11-20") !== "Dejó de estar publicado el 20 de noviembre" || lineaCambio({ tipo: "republicado", antes: {}, despues: {} }, "2026-11-20") !== "Volvió a publicarse el 20 de noviembre") F("8 · las líneas de publicación no son las aprobadas");
      if (lineaCambio({ tipo: "al_mes", antes: {}, despues: { flujoCLP: -20000 } }, "2026-11-20") !== "Con el precio nuevo, pones $20.000 al mes") F("8 · la línea de al mes no es la aprobada");
      if (/AJUSTA SUPUESTOS|BUSCAR OTRA/.test(textoVeredicto("COMPRAR", "AJUSTA SUPUESTOS") + textoVeredicto("AJUSTA SUPUESTOS", "BUSCAR OTRA")) || !/ya no conviene al precio publicado/.test(textoVeredicto("COMPRAR", "AJUSTA SUPUESTOS")) || !/ahora conviene al precio publicado/.test(textoVeredicto("BUSCAR OTRA", "COMPRAR"))) F("8 · el cambio de veredicto usa nombres internos o no dice qué significa");
      // ⚠ ACTA (19-nov-2026, Fabrizio): el nombre de cada veredicto sale de la MISMA fuente que el mapa y el informe
      // (`etiquetaVeredicto`, forma «frase»), nunca escrito a mano. Se compara contra la fuente, no contra un literal.
      for (const [a, b] of [["AJUSTA SUPUESTOS", "COMPRAR"], ["BUSCAR OTRA", "COMPRAR"], ["COMPRAR", "AJUSTA SUPUESTOS"], ["BUSCAR OTRA", "AJUSTA SUPUESTOS"], ["COMPRAR", "BUSCAR OTRA"], ["AJUSTA SUPUESTOS", "BUSCAR OTRA"]] as const) {
        if (!textoVeredicto(a, b).includes(`es ${etiquetaVeredicto(b, "frase")}`)) F(`8 · el cambio ${a} → ${b} no nombra el veredicto con la fuente del mapa y el informe`);
      }
      for (const f of ["src/lib/invierte-v2/opciones.ts", "src/lib/invierte-v2/cambios.ts", "src/lib/invierte-v2/vigilancia-servidor.ts", "src/lib/email/correos.ts"]) {
        const c = codigo(f);
        const zona = f.endsWith("correos.ts") ? (c.match(/export function correoCambiosInvierte[\s\S]*?\n\}/)?.[0] ?? "") : c;
        if (f.endsWith("correos.ts") && !zona) F("8 · no encuentro correoCambiosInvierte");
        if (/["'`][^"'`\n]*\b(Comprar|Ajustar|Buscar otr[ao])\b/.test(zona)) F(`8 · ${f} escribe a mano el nombre de un veredicto (va con etiquetaVeredicto)`);
      }
      const dep = { avisoId: "x", comuna: "Ñuñoa", descripcion: "2D2B · 58 m²", cambios: [{ tipo: "precio_baja" as const, antes: { precioUF: 3000, alcanza: true }, despues: { precioUF: 2850, alcanza: true }, fecha: "2026-11-20" }, { tipo: "al_mes" as const, antes: { flujoCLP: 20000 }, despues: { flujoCLP: 52000 }, fecha: "2026-11-20" }] };
      if (asuntoCambios([dep]) !== "El depto de Ñuñoa bajó UF 150" || asuntoCambios([dep, dep]) !== "Cambiaron 2 deptos que elegiste") F("8 · el asunto del correo no es el aprobado");
      if (parrafoDepto(dep) !== "El depto de Ñuñoa (2D2B · 58 m²) que elegiste bajó UF 150 el 20 de noviembre: ahora está en UF 2.850. Con ese precio, te sobran $52.000 al mes.") F(`8 · el cuerpo del correo no es el aprobado (${parrafoDepto(dep)})`);
      // ⚠ ACTA (19-nov-2026, Fabrizio): precio y veredicto a la vez van en UNA frase («…y conviene al precio publicado (Comprar).»),
      // antes de lo que deja al mes; las otras combinaciones con la misma forma y el nombre de la fuente.
      const conV = (va: string, vb: string, fl: number) => parrafoDepto({ avisoId: "x", comuna: "Ñuñoa", descripcion: "2D2B · 58 m²", cambios: [
        { tipo: "precio_baja" as const, antes: { precioUF: 3000, alcanza: true }, despues: { precioUF: 2850, alcanza: true }, fecha: "2026-11-20" },
        { tipo: "veredicto" as const, antes: { veredicto: va }, despues: { veredicto: vb }, fecha: "2026-11-20" },
        { tipo: "al_mes" as const, antes: { flujoCLP: 0 }, despues: { flujoCLP: fl }, fecha: "2026-11-20" }] });
      const pv = `El depto de Ñuñoa (2D2B · 58 m²) que elegiste bajó UF 150 el 20 de noviembre: ahora está en UF 2.850`;
      const casosV: [string, string, number, string][] = [
        ["AJUSTA SUPUESTOS", "COMPRAR", 52000, `${pv} y conviene al precio publicado (${etiquetaVeredicto("COMPRAR", "frase")}). Con ese precio, te sobran $52.000 al mes.`],
        ["COMPRAR", "AJUSTA SUPUESTOS", -20000, `${pv} y ya no conviene al precio publicado: conviene si negocias el precio (${etiquetaVeredicto("AJUSTA SUPUESTOS", "frase")}). Con ese precio, pones $20.000 al mes.`],
        ["BUSCAR OTRA", "AJUSTA SUPUESTOS", -20000, `${pv} y conviene si negocias el precio (${etiquetaVeredicto("AJUSTA SUPUESTOS", "frase")}). Con ese precio, pones $20.000 al mes.`],
        ["COMPRAR", "BUSCAR OTRA", -90000, `${pv} y ya no conviene (${etiquetaVeredicto("BUSCAR OTRA", "frase")}). Con ese precio, pones $90.000 al mes.`],
        ["AJUSTA SUPUESTOS", "BUSCAR OTRA", -90000, `${pv} y ya no conviene ni negociando (${etiquetaVeredicto("BUSCAR OTRA", "frase")}). Con ese precio, pones $90.000 al mes.`],
      ];
      for (const [va, vb, fl, esp] of casosV) if (conV(va, vb, fl) !== esp) F(`8 · el correo con precio y veredicto a la vez no es el aprobado (${va} → ${vb}): «${conV(va, vb, fl)}»`);
      // El correo: uno por persona al día, solo a la lista mientras el modo no sea «todos», con botón a /invierte.
      const vig = codigo("src/lib/invierte-v2/vigilancia-servidor.ts");
      if (!/if \(yaHoy\.has\(userId\)\) continue;/.test(vig) || !/idempotencyKey: `invierte-cambio-\$\{p\.userId\}-\$\{p\.dia\}`/.test(codigo("src/lib/email.ts"))) F("8 · puede salir más de un correo de cambios por persona al día");
      if (!/if \(!orden\?\.email \|\| !puedeRecibirCopia\(modo, lista, orden\.email\)\) \{ fuera\+\+; continue; \}/.test(vig)) F("8 · el correo de cambios sale fuera de la lista");
      if (!/boton: \{ texto: BOTON_CAMBIOS, url: `\$\{sitio\}\$\{URL_INVIERTE\}` \}/.test(codigo("src/lib/email/correos.ts"))) F("8 · el correo de cambios no lleva a /invierte");
      if (!/if \(r\.sinLeer === "tope" \|\| r\.sinLeer === "fusible"\) break;/.test(vig) || !/if \(leidaFresca\(at, ahora\)\) continue;/.test(vig)) F("8 · la noche relee sin respetar el tope, el fusible o las 24 horas");
      if (!/ahora\.getUTCHours\(\) === HORA_CORREOS_UTC \? await correosDeCambios/.test(codigo("src/app/api/cron/invierte-vigilar/route.ts"))) F("8 · el correo sale en cada corrida de la mañana");
      // La migración: la tabla original y su disparador quedan intactos.
      const m2 = leer("supabase/migrations/20261120_invierte_v2_entrega2.sql").replace(/--.*$/gm, "");
      if (/(alter|drop|truncate)\s+table\s+(if exists\s+)?public\.scraped_properties_precios|delete\s+from\s+public\.scraped_properties_precios|update\s+public\.scraped_properties_precios|(drop|create( or replace)?)\s+trigger|registrar_precio_aviso/i.test(m2)) F("8 · la migración toca scraped_properties_precios o su disparador");
      // En los DOS lugares: el relleno inicial y la función de cada noche.
      if ((m2.match(/abs\((s\.)?puf \/ (s\.)?prev - 1\) >= 0\.001/g) ?? []).length !== 2 || (m2.match(/case when h\.moneda = 'UF' then h\.precio else h\.precio \/ u\.valor end/g) ?? []).length !== 2) F("8 · el historial no compara en UF con el umbral de 0,1 % (en el relleno y en la noche)");
    }

    // ── 9 · LA BASE COMPLETA (entrega 2, 19-nov-2026; láminas 3.3-base, -base-pc, -menu, -documentos, -perfil-editado y
    //        -sumar-otro-depto). Las reglas puras con datos, sumar con un fixture, y el cableado de cada pantalla. ──
    {
      // Los textos de la lámina, tal como están escritos.
      const esperado: [string, string][] = [
        [BASE_COPY.titulo, "Tu inversión con Franco"], [BASE_COPY.tusDeptos, "Tus deptos"], [BASE_COPY.tusDeptosLinea(2), "Los dos con que elegiste seguir. Cada uno avanza por su cuenta."],
        [BASE_COPY.otras(2), "Otras opciones que convienen · 2"], [BASE_COPY.seguirConEste, "Seguir con este"], [BASE_COPY.compararTodas, "Comparar todas"],
        [BASE_COPY.buscarEnMapa, "Buscar otro en el mapa"], [BASE_COPY.acompana, "Franco te acompaña en todo el proceso"], [BASE_COPY.escribirle, "Escribirle"],
        [BASE_COPY.francoEnEso, "Franco está en eso"], [MENU_COPY.perfil, "Mi perfil de inversión"], [MENU_COPY.documentos, "Mis documentos"],
        [MENU_COPY.documentosLinea, "Tu orden firmada y lo de cada depto"], [MENU_COPY.preguntas, "Preguntas frecuentes"], [MENU_COPY.preguntasLinea, "Qué firmé, cuánto cobra Franco"],
        [MENU_COPY.escribirle, "Escribirle a Franco"], [MENU_COPY.escribirleLinea, "Tu contacto durante todo el proceso"], [MENU_COPY.perfilLinea(4200, ["Ñuñoa", "Macul"]), "Hasta UF 4.200 · Ñuñoa y Macul"],
        [DOCUMENTOS_COPY.orden, "Orden de visita y acompañamiento"], [DOCUMENTOS_COPY.ordenLinea("15 de noviembre"), "Firmada el 15 de noviembre. Cubre todos tus deptos."],
        [DOCUMENTOS_COPY.preaprobacionLinea, "La necesitas para ofertar o visitar. Foto o PDF de tu banco."], [DOCUMENTOS_COPY.detallesLinea, "Los que elegiste, cada uno con todos sus detalles."],
        [DOCUMENTOS_COPY.promesaLinea, "Se firman en notaría; aquí queda la copia."], [SUMAR_COPY.titulo, "Súmalo a tus opciones de inversión"], [SUMAR_COPY.botonMapa, "Sumar a mis opciones de inversión"], [SUMAR_COPY.pocoSobreTitulo, "Este depto está un poco sobre tu rango"], [SUMAR_COPY.fueraTitulo, "Este depto está fuera de tu rango por ahora"], [SUMAR_COPY.sumarloIgual, "Sumarlo igual"], [SUMAR_COPY.sinFirmaT, "No tienes que firmar de nuevo"],
        [SUMAR_COPY.sinFirma("15 de noviembre"), "Tu orden del 15 de noviembre cubre también este depto. Franco va a empezar a gestionarlo y puedes ver todos sus detalles desde tus deptos."],
        [`${SUMAR_COPY.teAlcanza} ${SUMAR_COPY.conQue("renta")}`, "Te alcanza con tu pie y tu renta."], [`${SUMAR_COPY.entra} ${SUMAR_COPY.entraLinea(4)}`, "Entra a tu comparativo junto a las cuatro opciones que ya tienes."],
        [SUMAR_COPY.boton, "Sumar a mis opciones de inversión"], [ACTUALIZADO_COPY.titulo, "Perfil actualizado"], [ACTUALIZADO_COPY.masDeptos(2), "Ahora te alcanzan 2 deptos más"],
        [ACTUALIZADO_COPY.hasta(4200), "Estimamos que puedes comprar hasta UF 4.200. Sujeto a evaluación del banco."], [ACTUALIZADO_COPY.cambiaron, "Tus opciones cambiaron"],
        [ACTUALIZADO_COPY.siguen(4), "Las 4 que ya tenías siguen ahí."] /* ⚠ ACTA (24-nov-2026, sin redundancia, #15): sale «Nada sale por haber cambiado tu perfil.», que repetía la línea. */, [ACTUALIZADO_COPY.boton, "Ver mis opciones"],
      ];
      for (const [v, e] of esperado) if (v !== e) F(`9 · el texto no es el de la lámina: «${v}» (debía ser «${e}»)`);
      if (lineaDepto({ comuna: "Macul", dormitorios: 2, banos: 2, m2: 60.4 }) !== "Macul · 2D2B · 60 m²") F("9 · la línea del depto no es «Macul · 2D2B · 60 m²»");
      if (numeroWhatsapp("+56 9 1234 5678") !== "+56912345678" || numeroWhatsapp("912345678") !== "+56912345678" || numeroWhatsapp("+5622345678") !== null || numeroWhatsapp("") !== null) F("9 · el número de «Escribirle» no se valida como +569 y ocho dígitos");
      if (/text=[^"]*(Camila|@)/.test(urlWhatsapp("+56912345678"))) F("9 · el mensaje de «Escribirle» lleva datos de la persona");
      const pc = (o: Partial<PerfilComparable>): PerfilComparable => ({ pieUF: 700, rentaCLP: 2000000, otrasCuotasCLP: 0, comunas: ["Ñuñoa"], topeUF: 3000, montoPreaprobadoUF: null, ...o });
      if (fraseCambioPerfil(pc({}), pc({ pieUF: 900 })) !== "Subiste tu pie de UF 700 a UF 900.") F("9 · el cambio del pie no dice «Subiste tu pie de UF 700 a UF 900.»");
      if (fraseCambioPerfil(pc({}), pc({ rentaCLP: 1800000 })) !== "Bajaste tu renta de $2.000.000 a $1.800.000.") F("9 · el cambio de la renta no se dice");
      if (fraseCambioPerfil(pc({}), pc({ comunas: ["Ñuñoa", "Macul"] })) !== "Sumaste Macul a tus comunas.") F("9 · sumar una comuna no se dice");
      if (fraseCambioPerfil(pc({}), pc({})) !== null) F("9 · sin cambios, el perfil inventa una frase");

      // La tarjeta dice lo vigente (lo que supo la vigilancia), no la foto del día que lo eligió; y no repite «Al mes».
      const vs = vigenteSobre({ precioUF: 3000, veredicto: "AJUSTA SUPUESTOS", flujoCLP: -20000, score: 70, comuna: "Macul" }, { precioUF: 2850, veredicto: "COMPRAR", flujoCLP: 52000 });
      if (vs.precioUF !== 2850 || vs.veredicto !== "COMPRAR" || vs.flujoCLP !== 52000 || vs.score !== 70) F("9 · la tarjeta de la base no muestra el precio, el veredicto o el al mes vigentes");
      if (!/datos: vigenteSobre\(\(f\.datos \?\? \{\}\) as DatosDepto, f\.vigente/.test(codigo("src/lib/invierte-v2/base-servidor.ts"))) F("9 · la base no pone lo vigente sobre la foto del depto");
      // ⚠ ACTA (20-nov-2026, decisión de Fabrizio): la tarjeta entera es un botón (§14f): sus filas van en span.
      // ⚠ ACTA (20-nov-2026, etapa 3 A1, lámina 3.3-base): lo que cambió en la publicación sale de la tarjeta y pasa a la página del depto
      // (lámina 4.2, parte B): la tarjeta dice «Al mes» una sola vez, siempre como su tercer dato.
      if (/d\.lineas\.map/.test(codigo("src/components/invierte-v2/VistaBase.tsx"))) F("9 · la tarjeta de la base vuelve a traer lo que cambió (va en la página del depto)");
      if (!lineaDepto({ comuna: "X", m2: 58 }).includes("58 m²")) F("9 · «58 m²» puede quedar partido en dos renglones");
      const vb = codigo("src/components/invierte-v2/VistaBase.tsx");
      // ⚠ ACTA (20-nov-2026, etapa 3 A1): la línea de lo que cambió ya no va en la tarjeta; ConMontoNegativo queda para la página del depto.
      // ⚠ ACTA (24-nov-2026, Fabrizio): «pones $X» de la línea de lo que cambió va en negro; sigue sin partirse.
      if (!vb.includes("texto.split(/(pones \\$[\\d.]+)/)") || !vb.includes('<span key={i} className="iv2-nowrap">')) F("9 · «pones $X» de la línea de lo que cambió se parte");
      // Sumar: solo lo que le alcanza, hasta seis; con seis, deja uno elegido por ella; cada sumado deja su tarea interna.
      const ORDEN = { id: "o-1", user_id: USER.id, email: USER.email, nombre: "Camila Rojas", rut: "12345678-5", aviso_id: "a0", depto_linea: "x", texto_version: 1, texto_sha256: "h", texto: "t", es_prueba: true, firmado_at: "2026-11-15T15:00:00Z" };
      const PERFIL = { user_id: USER.id, objetivo: "arriendo", comunas: ["Macul"], preaprobado: "no", tope_uf: 3000, tope_fuente: "renta", es_prueba: true, updated_at: "x" };
      const aviso = (id: string, precio: number) => ({
        sp: { id, comuna: "Macul", lat: null, lng: null, superficie_m2: 54, dormitorios: 2, banos: 1, condicion: "usado" },
        ae: { aviso_id: id, precio_uf: precio, arriendo: null, venta: null, score_20: 80, flujo_20: 15000, veredicto_20: "COMPRAR" },
      });
      const mundo = (activos: number) => {
        const avisos = [aviso("nuevo", 2760), aviso("caro", 3600), ...Array.from({ length: activos }, (_, i) => aviso(`e${i}`, 2500))];
        return falso({
          inv_ordenes: [ORDEN], inv_perfiles: [PERFIL], inv_bitacora: [], inv_tareas: [],
          inv_deptos: Array.from({ length: activos }, (_, i) => ({ user_id: USER.id, aviso_id: `e${i}`, estado: "elegido", origen: "franco", alcanza: true, datos: { comuna: "Macul" } })),
          scraped_properties: avisos.map((a) => a.sp), avisos_evaluados: avisos.map((a) => a.ae),
        });
      };
      const u = { id: USER.id, email: USER.email };
      const w1 = mundo(2);
      const r1 = await sumarDepto(w1.sb, u, "nuevo", null, "mapa", null);
      const fila = w1.datos.inv_deptos.find((f) => f.aviso_id === "nuevo");
      if (!r1.ok || fila?.estado !== "elegido" || fila?.origen !== "mapa") F("9 · sumar desde el mapa no deja el depto elegido con origen «mapa»");
      if (!w1.datos.inv_tareas.some((t) => t.tipo === "gestionar_corredor" && t.aviso_id === "nuevo")) F("9 · sumar no deja la tarea «gestionar al corredor»");
      if (!w1.datos.inv_bitacora.some((b) => b.accion === "depto_sumado")) F("9 · sumar no queda en la bitácora");
      const r2 = await sumarDepto(mundo(2).sb, u, "caro", null, "mapa", null);
      if (r2.ok || r2.error !== "fuera") F("9 · se puede sumar un depto que no le alcanza");
      const w6 = mundo(MAX_ACTIVOS);
      const r3 = await sumarDepto(w6.sb, u, "nuevo", null, "base", null);
      if (r3.ok || r3.error !== "maximo" || w6.datos.inv_deptos.some((f) => f.aviso_id === "nuevo")) F("9 · con seis activos se suma un séptimo sin dejar uno");
      const r4 = await sumarDepto(w6.sb, u, "nuevo", "e3", "base", null);
      const estados = w6.datos.inv_deptos.filter((f) => f.estado === "elegido").map((f) => f.aviso_id).sort().join(",");
      if (!r4.ok || estados !== "e0,e1,e2,e4,e5,nuevo") F(`9 · con seis activos, dejar uno no suelta ESE y suma el nuevo (${estados})`);
      const r5 = await sumarDepto(mundo(MAX_ACTIVOS).sb, u, "nuevo", "otro", "base", null);
      if (r5.ok || r5.error !== "deja") F("9 · se puede dejar un depto que no está entre los suyos");
      const sinOrden = falso({ inv_ordenes: [], inv_perfiles: [PERFIL] });
      const r6 = await sumarDepto(sinOrden.sb, u, "nuevo", null, "mapa", null);
      if (r6.ok || r6.error !== "sin-orden") F("9 · se puede sumar sin orden firmada");

      // El cableado de cada pantalla.
      const base = codigo("src/components/invierte-v2/VistaBase.tsx"); // ⚠ ACTA (19-nov-2026): lo que dibuja la base vive en VistaBase (la usan la página y /dev/invierte-v2/base)
      if (!/<SumarDepto avisoId=\{o\.avisoId\} etiqueta=\{B\.seguirConEste\} origen="base" activos=\{activos\} variante="enlace" \/>/.test(base)) F("9 · las otras opciones no tienen «Seguir con este»");
      if (!/href=\{URL_OPCIONES\}[^>]*data-inv2="comparar-todas"/.test(base) || !/href="\/explorar"[^>]*data-inv2="buscar-mapa"/.test(base)) F("9 · la base no tiene «Comparar todas» o «Buscar otro en el mapa»");
      if (!/<MenuBase nombre=/.test(base) || !/<EnlacesBase whatsapp=\{base\.whatsapp\} \/>/.test(base)) F("9 · la base no tiene el menú en el celular o los enlaces en el PC");
      if (!/\{base\.whatsapp && <a href=\{urlWhatsapp\(base\.whatsapp\)\} target="_blank"/.test(base)) F("9 · «Escribirle» aparece sin número configurado (o saca de la página)");
      if (/iv2-ind-barra|Te toca a ti|BASE_COPY\.teTocaATi|B\.teTocaATi/.test(base)) F("9 · la base muestra la barra de cuatro tramos o «Te toca a ti» (no se construyen en esta etapa)");
      const lb = codigo("src/lib/invierte-v2/base-servidor.ts");
      // ⚠ ACTA (19-nov-2026, láminas del 19-nov, entregas 2 y 3): «Otras opciones que convienen» son solo las recomendaciones de Franco, y nunca más del cupo.
      if (!/f\.estado === "opcion" && f\.origen === "franco" && f\.alcanza === true && \(f\.datos as DatosDepto \| null\)\?\.veredicto === "COMPRAR"/.test(lb) || !/\.slice\(0, cuantasPedir\(elegidasFranco\)\);/.test(lb)) F("9 · las otras opciones no son solo las recomendaciones de Franco que convienen y le alcanzan, dentro del cupo de tres");
      const css = leer("src/components/invierte-v2/invierte-v2.css");
      if (!/\.iv2-base \{ display: grid; grid-template-columns: minmax\(0, 1fr\) 360px;/.test(css) || !/\.iv2-deptos \{ display: grid; grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/.test(css)) F("9 · la base del PC no va en dos columnas con los deptos de a dos");
      const menu = codigo("src/components/invierte-v2/MenuBase.tsx");
      // ⚠ ACTA (19-nov-2026, Fabrizio): las preguntas frecuentes van también en la columna derecha del PC (la lámina las omitió).
      if (!/export function EnlacesBase[\s\S]*data-inv2="pc-preguntas"[\s\S]*<ListaPreguntas preguntas=\{PREGUNTAS_INVIERTE\} \/>/.test(menu)) F("9 · las preguntas frecuentes no están en la columna derecha del PC");
      if (/Mis avisos/.test(menu)) F("9 · el menú trae «Mis avisos» (no se construye en esta etapa)");
      if (!/e\.key === "Escape"/.test(menu) || !/if \(e\.target === e\.currentTarget\) cerrar\(\);/.test(menu) || !/onClick=\{cerrar\}[^>]*data-inv2="menu-cerrar"/.test(menu)) F("9 · el menú no cierra con Escape, tocando afuera o con «Cerrar»");
      if (!/\.iv2-menu \{[^}]*max-height: calc\(100dvh - 88px\); overflow-y: auto;/.test(css)) F("9 · la hoja del menú puede pasarse del alto de la pantalla");
      const docs = codigo("src/app/invierte/documentos/page.tsx");
      if (!/<VerOrden clase="iv2-enlace-azul iv2-doc-accion" etiqueta=\{D\.ver\}/.test(docs)) F("9 · la orden de «Tus documentos» no se abre en la ventana");
      const hoja = codigo("src/components/invierte-v2/HojaContacto.tsx");
      if (!/router\.push\(`\$\{urlSumar\(depto\.avisoId\)\}/.test(hoja)) F("9 · el mapa no lleva a «Súmalo a tus opciones» a quien ya firmó");
      const sumar = codigo("src/app/invierte/[avisoId]/sumar/page.tsx");
      if (!/if \(!acceso\) notFound\(\);/.test(sumar) || !/force-dynamic/.test(sumar)) F("9 · la pantalla de sumar no da 404 sin acceso");
      // ⚠ ACTA (20-nov-2026, Fabrizio): cuando no alcanza, otra pantalla: «Este depto hoy no te alcanza», sin el recuadro de la
      // firma ni «Franco empieza a gestionarlo», con el precio y hasta cuánto puede comprar, y tres salidas (volver al mapa, ir a mi
      // inversión y revisar mi perfil, que dice para qué sirve). Antes exigía `{v.alcanza ? <SumarDepto`.
      const rama = sumar.match(/if \(v\.estado === "listo" && !v\.alcanza\) \{[\s\S]*?\n  \}\n/)?.[0] ?? "";
      // ⚠ ACTA (20-nov-2026, revisión de Fabrizio, pasos 1 a 5): un poco sobre su rango se suma igual; fuera de rango no, con el pie y los parecidos (§19b); un solo enlace arriba (§19c).
      if (!rama || /sinFirma|S\.entra\b/.test(rama) || !/\{rango === "poco_sobre" \? S\.pocoSobreTitulo : S\.fueraTitulo\}/.test(rama) || !/data-inv2="volver-mapa"/.test(rama) || !/data-inv2="revisar-perfil"/.test(rama)) F("9 · la pantalla de sumar cuando no alcanza no es la pedida (título, precio y tope, salidas)");
      if (sumar.indexOf('if (v.estado === "listo" && !v.alcanza)') > sumar.indexOf("<SumarDepto")) F("9 · la pantalla de sumar ofrece sumar antes de mirar si alcanza");
      if (!/volver=\{volverPerfil\(searchParams\.volver, g != null\)\}/.test(codigo("src/app/invierte/perfil/page.tsx"))) F("9 · el perfil no tiene «Volver»");
      // 5 · «Mis documentos» sin «Los detalles de tus deptos»; 7 · «Escribirle» con el ícono de WhatsApp; 8 · el botón del mapa.
      if (/doc-ver-detalles|D\.detalles\b/.test(codigo("src/app/invierte/documentos/page.tsx"))) F("9 · «Mis documentos» todavía tiene «Los detalles de tus deptos»");
      if (!/<IconoWhatsapp \/>\{M\.escribirle\}/.test(codigo("src/components/invierte-v2/MenuBase.tsx")) || !/data-inv2="pc-escribirle"><IconoWhatsapp \/>/.test(codigo("src/components/invierte-v2/MenuBase.tsx")) || !/data-inv2="escribirle"><IconoWhatsapp \/>/.test(codigo("src/components/invierte-v2/VistaBase.tsx"))) F("9 · «Escribirle» no lleva el ícono de WhatsApp");
      // ⚠ ACTA (19-nov-2026, láminas del 19-nov): en la tarjeta de uno de SUS deptos el botón dice «Mi inversión».
      // ⚠ ACTA (04-dic-2026, las dos puertas de un depto): un solo nombre en la tarjeta, «Invertir con Franco», firmado o no; uno de sus
      // deptos lleva a su página en Mis deptos (lo exige INVIERTE-V2 §2).
      if (!/etiquetaInvertir=\{\(p\) => \(destinoBoton\(\{ acceso: invierteV2, condicion: p\.condicion \}\) === "v2" \? INVERTIR_CON_FRANCO : undefined\)\}/.test(codigo("src/app/explorar/explorar-cliente.tsx")) || !/const invierteFirmo = invierteV2 \? !!\(await ultimaOrdenDe\(admin, user\.id\)\) : false;/.test(codigo("src/app/explorar/page.tsx"))) F("9 · el botón del mapa no dice «Invertir con Franco»");
      const ed = codigo("src/components/invierte-v2/PerfilForm.tsx");
      if (!/router\.push\(d\?\.editado \? URL_PERFIL_ACTUALIZADO : URL_OPCIONES\);/.test(ed)) F("9 · cambiar el perfil no lleva a «Perfil actualizado»");
      const ps = codigo("src/lib/invierte-v2/perfil-servidor.ts");
      if (!/const ultimoCambio = previo \? await cambioDelPerfil\(/.test(ps) || !/editado: !!ultimoCambio && ultimoCambio\.deptos\.some\(\(d\) => d\.estado === "elegido"\)/.test(ps)) F("9 · el perfil no guarda la foto de antes o «Perfil actualizado» se muestra a quien nunca eligió");
      if (!/await tareasGestionar\(admin, user\.id, ids,/.test(ps)) F("9 · elegir deptos no deja la tarea «gestionar al corredor»");
      // La ficha del admin: las tareas con «Marcar hecha», y quién publica no sale de ella.
      const ficha = codigo("src/app/admin/invierte-v2/[userId]/page.tsx");
      if (!/<TareaHecha id=\{t\.id as string\} \/>/.test(ficha) || !/requireAdminPage\(\)/.test(ficha)) F("9 · la ficha del admin no marca tareas hechas (o no pide admin)");
      if (/publicadores|avisos_publicador/.test(ficha)) F("9 · la ficha del admin lee quién publica");
      if (!/\.eq\("id", b\.id\)\.eq\("estado", "pendiente"\)/.test(codigo("src/app/api/admin/invierte-v2/route.ts"))) F("9 · «Marcar hecha» puede reescribir una tarea ya hecha");
    }

    // ── 10 · LA PREAPROBACIÓN (entrega 3, 19-nov-2026; láminas 3.4-preaprobacion, 3.4-preaprobacion-estados y el bloque de
    //        3.1-perfil-paso2-con-preaprobacion). Reglas puras, servidor con fixture (IA y correo falsos, sin red) y cableado. ──
    {
      const textos: [string, string][] = [
        [PREAPROB_COPY.titulo, "Para ofertar o visitar, sube tu preaprobación"],
        [PREAPROB_COPY.linea, "Es el documento de tu banco que dice hasta cuánto te prestaría. Se sube una vez y vale para todos tus deptos."],
        [PREAPROB_COPY.porQueT, "Por qué te la pedimos"], [PREAPROB_COPY.porQue, "Quien vende la exige para recibir una oferta o agendar una visita. Con ella llegas con respaldo."],
        [PREAPROB_COPY.cajaT, "Foto o PDF de tu preaprobación"], [PREAPROB_COPY.cajaS, "O el certificado de tu banco."],
        [PREAPROB_COPY.subir, "Subir mi preaprobación"], [PREAPROB_COPY.todaviaNo, "Todavía no la tengo"], [PREAPROB_COPY.sinCredito, "Compro sin crédito"],
        [PREAPROB_COPY.perfilS, "Foto o PDF. Puedes subirla ahora o después."], [PREAPROB_COPY.volver, "Volver a mis deptos"],
        [ESTADOS_COPY.en_revision.chip, "En revisión"], [ESTADOS_COPY.en_revision.titulo, "Recibimos tu preaprobación"], [ESTADOS_COPY.en_revision.texto, "La revisamos hoy. Mientras, puedes seguir viendo tus deptos."],
        [ESTADOS_COPY.en_revision.ver, "Ver lo que subí"], [ESTADOS_COPY.aprobada.chip, "✓ Aprobada"], [ESTADOS_COPY.aprobada.titulo, "Ya puedes ofertar o pedir visita"],
        [ESTADOS_COPY.aprobada.ver, "Ver mi preaprobación"], [ESTADOS_COPY.por_corregir.chip, "Te toca a ti"], [ESTADOS_COPY.por_corregir.titulo, "Necesitamos que la subas de nuevo"],
        [ESTADOS_COPY.por_corregir.boton, "Subir otra"],
        [lineaAprobada({ banco: "Estado", montoUF: 2600, vigenteHasta: "2027-02-15" }), "Banco Estado · crédito hasta UF 2.600 · vigente hasta el 15 de febrero."],
        [TE_TOCA_ROTULO, "Lo que te toca hoy"], [teTocaHoy("subir")?.titulo ?? "", "Sube tu preaprobación para ofertar o visitar"],
      ];
      for (const [v, e] of textos) if (v !== e) F(`10 · el texto no es el de la lámina: «${v}» (debía ser «${e}»)`);
      // Las reglas.
      if (!validarArchivo({ mime: "application/pdf", bytes: 1000 }).ok || validarArchivo({ mime: "image/gif", bytes: 1000 }).ok || validarArchivo({ mime: "image/jpeg", bytes: 16 * 1024 * 1024 }).ok || validarArchivo({ mime: "image/heic", bytes: 0 }).ok) F("10 · el archivo no se valida por tipo (PDF/foto) y tamaño (hasta 15 MB)");
      // Quien entró por la renta (sin la pregunta del pie) y le aprueban la preaprobación: cuenta el pie que declaró.
      // ⚠ ACTA (27-nov-2026, regla única): con el pie declarado (700) y el monto aprobado (2.600), el menor entre 700 ÷ 24,4 % y
      // (700 + 2.600) ÷ 1,044 —2.868,85—, no 700 + 2.600. Con el pie contado como cero daría 0.
      if (!cerca(hastaCuanto({ preaprobado: "no", pieUF: 700, rentaCLP: 2500000, otrasCuotasCLP: 0, tasaPct: 4.1, uf: 41357, aprobadaUF: 2600 }).topeUF, 700 / 0.2388, 0.01)) F("10 · con un monto aprobado, el pie declarado por el camino de la renta cuenta como cero");
      if (MAX_BYTES_PREAPROBACION !== 15 * 1024 * 1024) F("10 · el tope del archivo no es el del bucket (15 MB)");
      // ⚠ ACTA (20-nov-2026, revisión de Fabrizio, pasos 1 a 5): en revisión también tiene su bloque (sin botón rojo, §19a).
      if (teTocaHoy("en_revision")?.tipo !== "revision" || teTocaHoy("aprobada") || teTocaHoy("sin_credito") || teTocaHoy("explicando") || teTocaHoy("por_corregir")?.tipo !== "corregir") F("10 · «Lo que te toca hoy» aparece cuando no le toca a la persona (o falta cuando hay que corregir)");
      if (!puedeOfertar("aprobada") || !puedeOfertar("sin_credito") || puedeOfertar("en_revision") || puedeOfertar("subir") || puedeOfertar("por_corregir")) F("10 · se puede ofertar sin una preaprobación aprobada (o sin «compro sin crédito»)");
      if (estadoVisible(null, false) !== "subir" || estadoVisible(null, true) !== "explicando" || estadoVisible({ estado: "subiendo" }, false) !== "subir" || estadoVisible({ estado: "en_revision" }, true) !== "en_revision") F("10 · el estado visible no sale del documento y de la tarea de explicar");
      if (nombreCoincide("CAMILA ANDREA ROJAS PEREZ", "Camila Rojas Pérez") !== true || nombreCoincide("Rojas Pérez, Camila", "Camila Rojas Pérez") !== true || nombreCoincide("Pedro Rojas", "Camila Rojas Pérez") !== false || nombreCoincide("Camila", "Camila Rojas Pérez") !== false || nombreCoincide(null, "Camila Rojas") !== null) F("10 · el nombre del documento no se compara bien con el de la orden");
      if (!validarAprobacion({ banco: "Estado", montoUF: "2600", vigenteHasta: "2027-02-15" }).ok || validarAprobacion({ banco: "", montoUF: 2600, vigenteHasta: "2027-02-15" }).ok || validarAprobacion({ banco: "Estado", montoUF: 50, vigenteHasta: "2027-02-15" }).ok || validarAprobacion({ banco: "Estado", montoUF: 2600, vigenteHasta: "15-02-2027" }).ok) F("10 · la aprobación acepta datos incompletos o inválidos");
      if (validarMotivo("corto") || !validarMotivo("Venció el 3 de noviembre. Pídele a tu banco una vigente.")) F("10 · el motivo de corregir no se valida (10 a 300 caracteres)");
      if (CORREO_PREAPROB.aprobada.parrafo({ banco: "Estado", montoUF: 2600, vigenteHasta: "2027-02-15" }) !== "Banco Estado · crédito hasta UF 2.600 · vigente hasta el 15 de febrero. Ya puedes ofertar o pedir visita en tus deptos.") F("10 · el correo de aprobada no es el propuesto"); /* ⚠ ACTA (24-nov-2026, sin redundancia, #17): sin «Revisamos tu preaprobación:», que repetía el titular. */
      if (CORREO_PREAPROB.por_corregir.parrafo("Venció el 3 de noviembre") !== "Venció el 3 de noviembre.") F("10 · el correo de por corregir no es el propuesto");

      // La lectura con IA, con un cliente falso: transcribe; HEIC no se manda; una negativa no rompe nada; el costo con la tarifa.
      const respuesta = (o: { stop_reason?: string; texto?: string }) => ({ beta: { messages: { create: async () => ({ model: CLAUDE_MODEL_DOCUMENTOS, stop_reason: o.stop_reason ?? "end_turn", usage: { input_tokens: 3000, output_tokens: 200 }, content: o.texto ? [{ type: "text", text: o.texto }] : [] }) } } });
      const JSONLECT = JSON.stringify({ es_preaprobacion: true, banco: "Banco Estado", monto: 103000000, moneda: "CLP", vigente_hasta: "2027-02-15", nombre_titular: "Camila Rojas Pérez", rut_titular: "12.345.678-5", observaciones: null, certeza: { banco: "alta", monto: "alta", vigencia: "media", nombre: "alta" } });
      const l1 = await leerPreaprobacionIA(respuesta({ texto: JSONLECT }) as never, { bytes: new Uint8Array([37, 80]), mime: "application/pdf" });
      if (!l1.ok || l1.lectura.monto !== 103000000 || l1.lectura.moneda !== "CLP" || l1.lectura.vigenteHasta !== "2027-02-15" || l1.costoUsd !== 0.016) F(`10 · la lectura con IA no transcribe o no calcula su costo (${JSON.stringify(l1)})`);
      const l2 = await leerPreaprobacionIA(respuesta({ stop_reason: "refusal" }) as never, { bytes: new Uint8Array([1]), mime: "image/png" });
      const l3 = await leerPreaprobacionIA(respuesta({ texto: JSONLECT }) as never, { bytes: new Uint8Array([1]), mime: "image/heic" });
      if (l2.ok || l2.motivo !== "rechazo" || l3.ok || l3.motivo !== "formato") F("10 · una negativa o un HEIC no terminan en revisión a mano");
      // La API rechaza (400) un `enum` junto a `type: [..., "null"]`: así falló la primera lectura real (19-nov-2026). Lo nulo con
      // lista de valores va con anyOf.
      const malos = Object.entries(ESQUEMA_LECTURA.properties as Record<string, Record<string, unknown>>).filter(([, v]) => Array.isArray(v.type) && "enum" in v).map(([k]) => k);
      if (malos.length) F(`10 · el esquema de la lectura tiene enum con tipo nulo (la API lo rechaza): ${malos.join(", ")}`);
      if (!TARIFAS[CLAUDE_MODEL_DOCUMENTOS]) F("10 · el modelo de los documentos no tiene tarifa (el costo saldría sin medir)");
      // Voseo: imperativos y presentes agudos (Transcribí, calculá, tenés). `\b` no corta después de una vocal con tilde en JS, así
      // que se buscan palabras que terminan en á/é/í (con o sin s) seguidas de un separador, salvo las que son castellano neutro.
      const agudas = (INSTRUCCION_LECTURA.match(/[A-Za-zñ]+[íáé]s?(?=[\s.,:;)])/g) ?? []).filter((w) => !["está", "están", "más", "también", "aquí"].includes(w.toLowerCase()));
      if (agudas.length) F(`10 · la instrucción de la IA tiene voseo: ${agudas.join(", ")}`);

      // El servidor, con un fixture: subir, confirmar (huella, IA, tarea), aprobar (tope y correo) y corregir.
      const ORDEN_P = { id: "o-p", user_id: USER.id, email: USER.email, nombre: "Camila Rojas Pérez", rut: "12345678-5", aviso_id: "a0", depto_linea: "x", texto_version: 1, texto_sha256: "h", texto: "t", es_prueba: true, firmado_at: "2026-11-15T15:00:00Z" };
      const PERFIL_P = { user_id: USER.id, objetivo: "arriendo", comunas: ["Macul"], preaprobado: "no", pie_uf: 700, renta_liquida_clp: 2500000, otras_cuotas_clp: 0, tope_uf: 3500, tope_fuente: "renta", tope_supuestos: { reemplazoPrecioMax: true }, es_prueba: true, updated_at: "x" };
      const w = falso({ inv_ordenes: [ORDEN_P], inv_perfiles: [PERFIL_P], inv_documentos: [], inv_tareas: [{ user_id: USER.id, tipo: "explicar_preaprobacion", estado: "pendiente" }], inv_bitacora: [], config: [{ key: "uf_value", value: "41357" }, { key: "tasa_hipotecaria", value: "4.1" }], perfil_busqueda: [{ user_id: USER.id, precio_max_uf: 3500 }] });
      const u = { id: USER.id, email: USER.email };
      if ((await pedirSubida(w.sb, u, { mime: "image/gif", bytes: 10 })).ok) F("10 · se pide subida para un archivo que no es PDF ni foto");
      const ps = await pedirSubida(w.sb, u, { mime: "application/pdf", bytes: 120000 });
      if (!ps.ok || !/^preaprobaciones\/0381a589-0000-4000-8000-00000000abcd\/[0-9a-f-]+\.pdf$/.test(ps.path) || w.datos.inv_documentos[0]?.estado !== "subiendo") F(`10 · la subida no va a preaprobaciones/<persona>/<id>.pdf o no queda «subiendo» (${JSON.stringify(ps)})`);
      if (ps.ok) {
        const llamadas: unknown[] = [];
        const r = await confirmarSubida(w.sb, u, ps.id, { leerIA: async (a) => { llamadas.push(a.mime); return { ok: true, lectura: { esPreaprobacion: true, banco: "Banco Estado", monto: 103000000, moneda: "CLP", vigenteHasta: "2027-02-15", nombreTitular: "CAMILA ROJAS PEREZ", rutTitular: null, observaciones: null, certeza: { banco: "alta", monto: "alta", vigencia: "alta", nombre: "alta" } }, modelo: CLAUDE_MODEL_DOCUMENTOS, costoUsd: 0.016 }; } }, null);
        const d = w.datos.inv_documentos[0];
        const ia = (d?.ia ?? {}) as Record<string, unknown>;
        if (!r.ok || d.estado !== "en_revision" || typeof d.sha256 !== "string" || (d.sha256 as string).length !== 64 || llamadas.length !== 1) F("10 · confirmar no deja el documento en revisión con su huella, o no lo lee la IA");
        if (ia.montoUF !== Math.round(103000000 / 41357) || ia.nombreCoincide !== true) F(`10 · el monto no pasa a UF con la UF del día o el nombre no se compara con la orden (${JSON.stringify(ia)})`);
        if (!w.datos.inv_tareas.some((t) => t.tipo === "revisar_preaprobacion" && t.estado === "pendiente") || w.datos.inv_tareas.some((t) => t.tipo === "explicar_preaprobacion" && t.estado === "pendiente")) F("10 · confirmar no deja la tarea de revisar o no cierra la de explicar");
        if (!w.datos.inv_bitacora.some((b) => b.accion === "preaprobacion_subida")) F("10 · la subida no queda en la bitácora");
        // Una segunda subida reemplaza a la que seguía en revisión (el admin revisa la última).
        const ps2 = await pedirSubida(w.sb, u, { mime: "image/png", bytes: 5000 });
        if (ps2.ok) {
          await confirmarSubida(w.sb, u, ps2.id, { leerIA: null }, null);
          const vieja = w.datos.inv_documentos.find((x) => x.id === ps.id);
          if (vieja?.estado !== "por_corregir" || vieja?.motivo !== MOTIVO_REEMPLAZADA || w.datos.inv_documentos.find((x) => x.id === ps2.id)?.estado !== "en_revision") F("10 · una subida nueva no reemplaza a la que seguía en revisión");
          // Para seguir con la revisión de la primera, se devuelve a «en revisión».
          if (vieja) { vieja.estado = "en_revision"; vieja.motivo = null; }
          const nueva = w.datos.inv_documentos.find((x) => x.id === ps2.id); if (nueva) nueva.estado = "por_corregir";
        }
        const correos: { tipo: string; to: string }[] = [];
        const deps = { correo: async (p: { tipo: string; to: string }) => { correos.push(p); return true; }, puedeRecibir: async () => true } as never;
        const ap = await aprobar(w.sb, "admin@x", ps.id, { banco: "Estado", montoUF: 2600, vigenteHasta: "2027-02-15" }, deps);
        const pf = w.datos.inv_perfiles[0];
        if (!ap.ok || w.datos.inv_documentos[0].estado !== "aprobada" || w.datos.inv_documentos[0].monto_aprobado_uf !== 2600) F("10 · aprobar no deja la preaprobación aprobada con su monto");
        if (pf.tope_fuente !== "aprobada" || (pf.tope_supuestos as Record<string, unknown>).aprobadaUF !== 2600 || w.datos.perfil_busqueda[0].precio_max_uf !== Math.round(Number(pf.tope_uf))) F(`10 · el monto aprobado no reemplaza la estimación de hasta cuánto puede comprar (${pf.tope_fuente}, ${pf.tope_uf})`);
        if (correos.length !== 1 || correos[0].tipo !== "aprobada" || w.datos.inv_tareas.some((t) => t.tipo === "revisar_preaprobacion" && t.estado === "pendiente")) F("10 · aprobar no manda el correo o no cierra la tarea");
        const otra = await aprobar(w.sb, "admin@x", ps.id, { banco: "Estado", montoUF: 2600, vigenteHasta: "2027-02-15" }, deps);
        if (otra.ok || otra.error !== "estado") F("10 · se puede aprobar dos veces la misma preaprobación");
      }
      // Corregir, y el correo que no sale fuera de la lista.
      const w2 = falso({ inv_ordenes: [ORDEN_P], inv_documentos: [{ id: "00000000-0000-4000-8000-0000000000d1", user_id: USER.id, tipo: "preaprobacion", estado: "en_revision", path: "preaprobaciones/x/d1.pdf", es_prueba: true, created_at: "x" }], inv_tareas: [{ user_id: USER.id, tipo: "revisar_preaprobacion", estado: "pendiente" }], inv_bitacora: [] });
      const enviados: string[] = [];
      const fuera = { correo: async (p: { tipo: string }) => { enviados.push(p.tipo); return true; }, puedeRecibir: async () => false } as never;
      const co = await pedirCorregir(w2.sb, "admin@x", "00000000-0000-4000-8000-0000000000d1", "Venció el 3 de noviembre. Pídele a tu banco una vigente.", fuera);
      if (!co.ok || w2.datos.inv_documentos[0].estado !== "por_corregir" || w2.datos.inv_documentos[0].motivo !== "Venció el 3 de noviembre. Pídele a tu banco una vigente.") F("10 · pedir corregir no guarda el estado y el motivo");
      if (enviados.length || co.ok && co.correo) F("10 · el correo de la preaprobación sale a una cuenta fuera de la lista");
      const n = await borrarArchivosPreaprobacion(w2.sb, USER.id);
      if (n !== 1 || !w2.bucket.borrados.includes("preaprobaciones/x/d1.pdf")) F("10 · pedir la eliminación no borra los archivos de la preaprobación");

      // ⚠ ACTA (20-nov-2026, Fabrizio) · con una aprobada VIGENTE, una subida posterior rechazada (o en revisión) no le quita
      // «Aprobada»: la nueva se muestra aparte, con su motivo. Vencida, manda la última. (El fixture va de la más nueva a la más vieja,
      // como la consulta.)
      const docsP = (vence: string, estadoNueva: string) => falso({
        inv_documentos: [
          { id: "d-nueva", user_id: USER.id, tipo: "preaprobacion", estado: estadoNueva, motivo: "Es un documento de muestra.", created_at: "2026-11-20" },
          { id: "d-aprob", user_id: USER.id, tipo: "preaprobacion", estado: "aprobada", banco: "Estado", monto_aprobado_uf: 2600, vigente_hasta: vence, created_at: "2026-11-10" },
        ],
        inv_tareas: [],
      });
      const pv1 = await leerPreaprobacion(docsP("2099-12-31", "por_corregir").sb, USER.id);
      if (pv1.estado !== "aprobada" || pv1.doc?.id !== "d-aprob" || pv1.otra?.id !== "d-nueva") F("10 · con una aprobada vigente, una subida rechazada le quita «Aprobada»");
      const pv2 = await leerPreaprobacion(docsP("2099-12-31", "en_revision").sb, USER.id);
      if (pv2.estado !== "aprobada" || pv2.otra?.id !== "d-nueva") F("10 · con una aprobada vigente, una subida en revisión le quita «Aprobada»");
      const pv3 = await leerPreaprobacion(docsP("2020-01-01", "por_corregir").sb, USER.id);
      if (pv3.estado !== "por_corregir" || pv3.otra) F("10 · con la aprobada vencida, sigue mandando «Aprobada»");
      if (!vigente("2026-11-20", "2026-11-20") || vigente("2026-11-19", "2026-11-20") || !vigente(null, "2026-11-20") || !/^\d{4}-\d{2}-\d{2}$/.test(hoyChile())) F("10 · la vigencia no se mide hasta el día que dice, en la hora de Chile");
      if (!/\{pre\.otra && \(/.test(codigo("src/app/invierte/preaprobacion/page.tsx"))) F("10 · la subida posterior no se muestra aparte con su motivo");

      // ⚠ ACTA (20-nov-2026, la prueba de Fabrizio) · «Abrir» mientras la preparación en segundo plano está en curso: la ruta responde
      // 409 «en-curso» y antes eso era «no se pudo». Ahora espera y vuelve a preguntar; con otro error, no insiste.
      const respuestas = (lista: { status: number; body: Record<string, unknown> }[]) => { let i = 0; return (async () => { const r = lista[Math.min(i++, lista.length - 1)]; return { ok: r.status < 300, status: r.status, json: async () => r.body }; }) as unknown as typeof fetch; };
      const esperas: number[] = [];
      const a1 = await abrirDetalles("x", { pedir: respuestas([{ status: 409, body: { error: "en-curso" } }, { status: 409, body: { error: "en-curso" } }, { status: 200, body: { id: "inf-1" } }]), esperar: async (ms) => { esperas.push(ms); } });
      if (a1 !== "inf-1" || esperas.length !== 2) F("10 · «Abrir» no espera a que termine la preparación en curso");
      const a2 = await abrirDetalles("x", { pedir: respuestas([{ status: 409, body: { error: "sin-creditos" } }]), esperar: async () => { esperas.push(-1); } });
      if (a2 !== null || esperas.includes(-1)) F("10 · «Abrir» insiste ante un error que no es «en curso»");
      const a3 = await abrirDetalles("x", { pedir: respuestas([{ status: 409, body: { error: "en-curso" } }]), esperar: async () => undefined });
      if (a3 !== null) F("10 · «Abrir» espera para siempre una preparación que no termina");

      // El cableado.
      const ruta = codigo("src/app/api/invierte-v2/preaprobacion/route.ts");
      if (!/const user = await personaConAcceso\(\);\s*if \(!user\) return NO_EXISTE\(\);/.test(ruta) || !/export const maxDuration = 60;/.test(ruta)) F("10 · la ruta de la preaprobación responde sin acceso o puede cortarse antes de leer");
      if (!/process\.env\.ANTHROPIC_API_KEY \? new Anthropic\(\) : null/.test(ruta)) F("10 · sin la llave de Anthropic la subida se rompe (debe quedar para revisión a mano)");
      const adm = codigo("src/app/api/admin/invierte-v2/route.ts");
      if (!/puedeRecibir: async \(email\) => \{ const \{ modo, lista \} = await estadoInterruptor\(\); return puedeRecibirCopia\(modo, lista, email\); \}/.test(adm) || !/const v = validarAprobacion\(b\);/.test(adm) || !/const motivo = validarMotivo\(b\?\.motivo\);/.test(adm)) F("10 · el admin aprueba o corrige sin validar, o el correo no mira la lista");
      const vb = codigo("src/components/invierte-v2/VistaBase.tsx");
      if (!/const toca = teTocaHoy\(base\.preaprobacion, pd\.otra, pd\.motivo\);/.test(vb) || !/\{toca\.tipo === "subir" && <Link href=\{URL_PREAPROBACION\} className="inv-principal" data-inv2="te-toca-boton">/.test(vb)) F("10 · «Lo que te toca hoy» no está en la base o no lleva a la preaprobación");
      if (vb.indexOf('data-inv2="te-toca-hoy"') < 0 || vb.indexOf('data-inv2="te-toca-hoy"') > vb.indexOf('data-inv2="tus-deptos"')) F("10 · «Lo que te toca hoy» no va arriba de «Tus deptos» (lámina 3.3-base)");
      if (!/await borrarArchivosPreaprobacion\(admin, user\.id\);/.test(codigo("src/app/api/account/request-deletion/route.ts"))) F("10 · pedir la eliminación de la cuenta no borra los archivos de la preaprobación");
      if (!/\{inicial\.puedeSubirPreaprobacion && <SubirPreaprobacion variante="perfil" \/>\}/.test(codigo("src/components/invierte-v2/PerfilForm.tsx"))) F("10 · el paso 2 del perfil con preaprobación no deja subirla");
      const sub = codigo("src/components/invierte-v2/Preaprobacion.tsx");
      if (!/uploadToSignedUrl\(path, token, file/.test(sub) || !/disabled=\{enviando\} aria-busy=\{enviando \|\| undefined\} data-inv2="subir"/.test(sub)) F("10 · el archivo no va directo al bucket con la URL firmada, o «Subir» se puede apretar dos veces");
      if (!/<RevisarPreaprobacion id=\{pre\.doc\.id\}/.test(codigo("src/app/admin/invierte-v2/[userId]/page.tsx"))) F("10 · la ficha del admin no deja revisar la preaprobación");
    }

    // ── 11 · LÁMINAS DEL 19-nov-2026, ENTREGA 1: firmar cae en el perfil, la franja la primera vez, Nombres y Apellidos, «Mi
    //        inversión» en el menú y arriba de las páginas, los detalles que saben de dónde vienen, y ningún enlace al portal para
    //        quien firmó ──
    {
      // 11a · Al firmar se cae directo en el paso 1 del perfil; Partimos queda solo para quien vuelve sin perfil (/invierte).
      const firmaForm = codigo("src/components/invierte-v2/FirmaForm.tsx");
      if (!/if \(!res\.ok\) \{[\s\S]*?\}\s*olvidarMenu\(\);\s*router\.push\(URL_PERFIL\);/.test(firmaForm) || /URL_PARTIMOS/.test(firmaForm)) F("11a · al firmar no se cae en el perfil (o todavía se pasa por Partimos)");
      if (!/if \(orden\) redirect\(URL_INVIERTE\);/.test(codigo("src/app/invierte/[avisoId]/firma/page.tsx"))) F("11a · la firma con una orden ya firmada no deja decidir a /invierte");
      if (!/router\.push\(d\.firmo \? URL_INVIERTE : urlFirma\(/.test(codigo("src/components/invierte-v2/ContactoForm.tsx"))) F("11a · el contacto de quien ya firmó no deja decidir a /invierte");
      if (destinoInvierte({ sesion: true, acceso: true, firmo: true, contacto: null, perfil: false }).tipo !== "ir" || (destinoInvierte({ sesion: true, acceso: true, firmo: true, contacto: null, perfil: false }) as { url: string }).url !== URL_PARTIMOS) F("11a · quien vuelve sin perfil ya no va a Partimos");

      // 11b · La franja «Orden firmada» y el saludo, SOLO la primera vez (decisión de Fabrizio, 19-nov-2026), con la copia en chico.
      const perfilPag = codigo("src/app/invierte/perfil/page.tsx");
      if (!/const primeraVez = g == null;/.test(perfilPag) || !/franja=\{primeraVez \? <FranjaOrden orden=\{orden\} \/> : undefined\}/.test(perfilPag) || !/primeraVez: primeraVez \? \{ nombre: primerNombre\(orden\.nombre, orden\.nombres\) \} : undefined,/.test(perfilPag)) F("11b · la franja y el saludo no van solo la primera vez");
      const franja = codigo("src/components/invierte-v2/FranjaOrden.tsx");
      if (!/✓ \{P\.estado\}/.test(franja) || !/orden\.copiaEnviadaAt \? P\.guardada : P\.copiaPendiente/.test(franja) || !/<VerOrden etiqueta=\{FLUJO_COPY\.franjaVer\}/.test(franja)) F("11b · la franja no dice «✓ Orden firmada», la copia y «Ver» (la orden en ventana)");
      if (FLUJO_COPY.franjaVer !== "Ver" || FLUJO_COPY.partimos.guardada !== "Te mandamos una copia a tu correo.") F("11b · los textos de la franja no son los de la lámina");
      if (PERFIL_COPY.p1.tituloPrimera("Camila") !== "Partimos, Camila. ¿Qué buscas?" || PERFIL_COPY.p1.tituloPrimera(null) !== "Partimos. ¿Qué buscas?" || PERFIL_COPY.p1.lineaPrimera !== "Dos minutos. Con esto te mostramos las mejores opciones.") F("11b · el saludo del perfil no es el de la lámina 3.1");
      if (!/\{inicial\.primeraVez \? P1\.tituloPrimera\(inicial\.primeraVez\.nombre\) : P1\.titulo\}/.test(codigo("src/components/invierte-v2/PerfilForm.tsx"))) F("11b · el perfil no saluda la primera vez");
      const marco = codigo("src/components/invierte-v2/MarcoInvierte.tsx");
      if (marco.indexOf("{franja}") < 0 || marco.indexOf("{franja}") > marco.indexOf('<div className={`inv-cuerpo')) F("11b · la franja no va a todo el ancho, sobre el contenido");

      // 11c · Nombres y Apellidos: el formulario pide los dos con su autocompletado; el saludo, la primera palabra de los nombres.
      if (!/autoComplete="given-name"[^>]*value=\{nombres\}/.test(firmaForm) || !/autoComplete="family-name"[^>]*value=\{apellidos\}/.test(firmaForm) || /autoComplete="name"/.test(firmaForm)) F("11c · la firma no pide Nombres (given-name) y Apellidos (family-name)");
      if (!/validarFirma\(\{ avisoId: depto\.avisoId, nombres, apellidos, rut,/.test(firmaForm)) F("11c · la firma no manda nombres y apellidos");
      if (!/nombres: pedido\.nombres,\s*apellidos: pedido\.apellidos,/.test(codigo("src/lib/invierte-v2/servidor.ts"))) F("11c · la orden no guarda nombres y apellidos");
      // Nota (verificación por mutación, 19-nov-2026): leer `nombre` en vez de `nombres` es una mutación EQUIVALENTE —la regla de
      // la base obliga a que `nombre` empiece con los nombres—, así que ningún caso la distingue; lo que sí se fija es el resultado.
      if (primerNombre("María José Pérez", "María José") !== "María" || primerNombre("Camila Rojas", null) !== "Camila") F("11c · el saludo no sale de los nombres (o de `nombre` en las órdenes de antes)");
      for (const f of ["src/app/invierte/base/page.tsx", "src/app/invierte/partimos/page.tsx"]) if (!/primerNombre\([a-z.]*orden\.nombre, [a-z.]*orden\.nombres\)/.test(codigo(f))) F(`11c · ${f} no saluda con los nombres`);

      // 11d · La entrada de Invierte en el menú: solo con firma y acceso; el texto, según el estado; la consulta se guarda por correo.
      // ⚠ ACTA (20-nov-2026, decisión de Fabrizio): antes de elegir deptos dice «Seguir con Franco» y va a /invierte (que la lleva
      // adonde quedó: el perfil o el resultado); desde que elige al menos uno, «Mi inversión», a la base. Lo guardado en la sesión
      // del navegador es el estado, no un sí/no. Y elegir, sumar, firmar o guardar el perfil limpian el caché de navegación: sin eso,
      // «Volver» y «Mi inversión» reusaban el desvío guardado de /invierte al resultado (Mis documentos llevaba a /invierte/opciones
      // aunque la persona ya había elegido).
      const ms = codigo("src/lib/invierte-v2/menu-servidor.ts");
      if (!/if \(!\(await accesoInvierteV2\(user\)\.catch\(\(\) => false\)\)\) return false;/.test(ms) || !/return \(await ultimaOrdenDe\(createServiceClient\(\), user\.id\)[^;]*\) != null;/.test(ms)) F("11d · la entrada del menú no exige firma y acceso");
      if (!/if \(!user \|\| !\(await muestraMiInversion\(user\)\)\) return "ninguno";/.test(ms) || !/\.eq\("user_id", user\.id\)\.eq\("estado", "elegido"\);\s*return \(count \?\? 0\) > 0 \? "inversion" : "seguir";/.test(ms)) F("11d · el estado del menú no sale de la firma y de los deptos elegidos");
      if (!/const estado = await estadoMenuInvierte\(user \?\? null\);\s*return NextResponse\.json\(\{ estado,/.test(codigo("src/app/api/invierte-v2/menu/route.ts"))) F("11d · la consulta del menú no responde el estado");
      {
        const se = entradaMenu("seguir"), inv = entradaMenu("inversion");
        if (se?.texto !== "Seguir con Franco" || se.href !== "/invierte" || inv?.texto !== "Mi inversión" || inv.href !== URL_BASE || entradaMenu("ninguno") !== null || entradaMenu(null) !== null) F("11d · el menú no dice «Seguir con Franco» (a /invierte) antes de elegir y «Mi inversión» (a la base) después");
      }
      {
        const caja = new Map<string, string>();
        const g = globalThis as unknown as { window?: unknown };
        const antes = g.window;
        g.window = { sessionStorage: { getItem: (k: string) => caja.get(k) ?? null, setItem: (k: string, v: string) => void caja.set(k, v), removeItem: (k: string) => void caja.delete(k) } };
        try {
          if (leerMenuGuardado("a@x.cl") !== null) F("11d · sin consulta, el menú inventa una respuesta");
          guardarMenu("a@x.cl", "seguir");
          if (leerMenuGuardado("a@x.cl") !== "seguir" || leerMenuGuardado("b@x.cl") !== null) F("11d · la respuesta guardada no es por correo");
          caja.set(CLAVE_MENU_INVIERTE, JSON.stringify({ email: "a@x.cl", firmo: true }));
          if (leerMenuGuardado("a@x.cl") !== null) F("11d · lo guardado antes del 20-nov (solo «firmó») elige el texto sin volver a preguntar");
          guardarMenu("a@x.cl", "inversion");
          olvidarMenu();
          if (leerMenuGuardado("a@x.cl") !== null) F("11d · al firmar, elegir o salir no se olvida la respuesta");
        } finally { g.window = antes; }
        const resp = (cuerpo: unknown, ok = true) => (async () => ({ ok, json: async () => cuerpo })) as unknown as typeof fetch;
        const inv = await consultarMenu(resp({ estado: "inversion", firmo: true }));
        const viejo = await consultarMenu(resp({ firmo: true }));
        const no = await consultarMenu(resp({}, false));
        if (inv !== "inversion" || viejo !== null || no !== null || CLAVE_MENU_INVIERTE !== "franco_inv2_menu") F("11d · la consulta del menú no lee su respuesta (o inventa una ante un error)");
      }
      const header = codigo("src/components/chrome/HeaderFranco.tsx");
      const conSesion = header.slice(header.indexOf("  } else {\n    derecha = ("));
      if (!/\{entradaInvierte && <EnlaceCarga href=\{entradaInvierte\.href\} className="hf-lnk hf-solo-ancho" data-hf="mi-inversion">\{entradaInvierte\.texto\}<\/EnlaceCarga>\}\s*<EnlaceCarga href="\/dashboard"/.test(conSesion)) F("11d · la entrada de Invierte no es la primera del menú del PC, o no sale del estado");
      if (!/<div className="hf-menu-mail">\{email\}<\/div>\s*(?:\{\}\s*)?\{entrada && <EnlaceCarga href=\{entrada\.href\} role="menuitem" onClick=\{\(\) => setAbierto\(false\)\} data-hf="mi-inversion-menu">\{entrada\.texto\}<\/EnlaceCarga>\}/.test(header)) F("11d · la entrada de Invierte no va primera en el menú del celular");
      if (!/if \(!email\) \{ setEstado\(null\); return; \}/.test(header) || !/return email \? entradaMenu\(estado\) : null;/.test(header) || !/if \(dePagina === false\) \{ setEstado\("ninguno"\);/.test(header) || !/if \(esEstadoMenu\(dePagina\)\) \{ setEstado\(dePagina\); guardarMenu\(email, dePagina\); return; \}/.test(header)) F("11d · el menú muestra la entrada sin sesión, sin saber si firmó o sin respetar lo que dice la página");
      if (!/pc=\{\{ sesionEmail: user\.email \?\? null, invierte: "inversion" \}\}/.test(codigo("src/app/invierte/base/page.tsx"))) F("11d · la base no le dice al menú que ya eligió");
      if (!/olvidarMenu\(\); router\.push\(URL_BASE\); router\.refresh\(\);/.test(codigo("src/components/invierte-v2/ResultadoOpciones.tsx"))
        || !/olvidarMenu\(\); router\.push\(URL_BASE\); router\.refresh\(\);/.test(codigo("src/components/invierte-v2/SumarDepto.tsx"))
        || !/router\.push\(URL_PERFIL\);\s*router\.refresh\(\);/.test(codigo("src/components/invierte-v2/FirmaForm.tsx"))
        || !/router\.push\(d\?\.editado \? URL_PERFIL_ACTUALIZADO : URL_OPCIONES\);\s*router\.refresh\(\);/.test(codigo("src/components/invierte-v2/PerfilForm.tsx"))) F("11d · elegir, sumar, firmar o guardar el perfil no limpian el caché de navegación (Volver y «Mi inversión» reusan el desvío viejo)");
      if (!/purgarBorradoresYPestana\(\);\s*olvidarMenu\(\);/.test(header)) F("11d · al cerrar sesión no se olvida «Mi inversión»");

      // 11e · «← Mi inversión» arriba de las páginas de Invierte que no son la base (ni adonde /invierte lleva solo).
      if (!/\{miInversion && \(\s*<div className="iv2-mi-inversion">\s*<Link href=\{URL_INVIERTE\} className="iv2-mi-inversion-a" data-inv2="mi-inversion">← \{FLUJO_COPY\.miInversion\}<\/Link>/.test(marco)) F("11e · el marco no lleva «← Mi inversión» a /invierte");
      // El perfil la primera vez no lo lleva: la lámina 3.1 pone la franja justo bajo la cabecera, y /invierte lo mandaría a Partimos.
      if (!/invierte: true \}\} miInversion=\{!primeraVez\}/.test(perfilPag)) F("11e · el perfil no lleva «← Mi inversión» al editar (o lo lleva la primera vez)");
      for (const f of ["src/app/invierte/documentos/page.tsx", "src/app/invierte/preaprobacion/page.tsx", "src/app/invierte/perfil/actualizado/page.tsx", "src/app/invierte/[avisoId]/sumar/page.tsx"]) {
        if (!/invierte: true \}\} miInversion/.test(codigo(f))) F(`11e · ${f} no lleva «← Mi inversión»`);
      }
      for (const f of ["src/app/invierte/base/page.tsx", "src/app/invierte/opciones/page.tsx", "src/app/invierte/partimos/page.tsx"]) {
        if (/\bmiInversion\b/.test(codigo(f))) F(`11e · ${f} lleva «← Mi inversión» (es adonde /invierte lleva: daría vueltas)`);
      }

      // 11f · Los detalles abiertos desde Invierte: el modo solo con `?desde=invierte`, dueño y firma; qué es el depto, por su base.
      if (!abiertoDesdeInvierte({ desde: "invierte", esDueno: true, firmo: true }) || abiertoDesdeInvierte({ desde: "invierte", esDueno: false, firmo: true }) || abiertoDesdeInvierte({ desde: "invierte", esDueno: true, firmo: false }) || abiertoDesdeInvierte({ desde: null, esDueno: true, firmo: true }) || abiertoDesdeInvierte({ desde: "explorar", esDueno: true, firmo: true })) F("11f · el modo Invierte no exige el parámetro, ser dueño y la firma");
      if (urlDetallesInvierte("abc") !== "/analisis/abc?desde=invierte") F("11f · «Ver detalles» no dice que viene de Invierte");
      for (const f of ["src/components/invierte-v2/BotonDetalles.tsx", "src/components/invierte-v2/ResultadoOpciones.tsx"]) if (!/window\.location\.assign\(urlDetallesInvierte\(id\)\)/.test(codigo(f))) F(`11f · ${f} no abre los detalles en modo Invierte`);
      const ltr = codigo("src/app/analisis/[id]/informe-ltr.tsx");
      if (!/const modoInvierte = user && avisoInforme && abiertoDesdeInvierte\(\{ desde, esDueno: isOwner, firmo: firmoInvierte \}\)/.test(ltr)) F("11f · el informe activa el modo sin pasar por abiertoDesdeInvierte");
      if (!/invierte=\{modoInvierte \? null : invierte\}/.test(ltr) || !/\{modoInvierte && <BarraDetalles modo=\{modoInvierte\} \/>\}/.test(ltr) || !/\{modoInvierte && <AccionDetalles modo=\{modoInvierte\} \/>\}/.test(ltr)) F("11f · en modo Invierte no va la barra arriba y la acción abajo en vez de la franja");
      if (!/const desde = typeof searchParams\?\.desde === "string" \? searchParams\.desde : null;\s*return <InformeLtr id=\{params\.id\} desde=\{desde\} \/>;/.test(codigo("src/app/analisis/[id]/page.tsx"))) F("11f · la página del informe no le pasa de dónde viene");
      const mds = codigo("src/lib/invierte-v2/detalles-modo-servidor.ts");
      if (!/if \(v\.estado === "ya"\) return \{ cabeza, relacion: "suyo"/.test(mds) || !/if \(v\.estado !== "listo" \|\| !v\.alcanza \|\| v\.datos\?\.veredicto !== "COMPRAR" \|\| !v\.orden \|\| !v\.perfil\) return null;/.test(mds)) F("11f · «Te lo recomendamos» sin que dé Comprar y le alcance (o «Uno de tus deptos» sin estar en su base)");
      const det = codigo("src/components/invierte-v2/DetallesInvierte.tsx");
      // ⚠ ACTA (20-nov-2026, Fabrizio): su depto de entrada, antes de elegirlo, dice «El que elegiste» como en el resultado; «Uno de tus deptos», después (§17d).
      if (!/modo\.relacion === "entrada"\s*\? <span className="iv2-det-chip iv2-det-chip-suyo"[^>]*>\{D\.chipEntrada\}<\/span>\s*: modo\.relacion === "suyo"\s*\? <span className="iv2-det-chip iv2-det-chip-suyo"[^>]*>\{D\.chipSuyo\}<\/span>\s*: <span className="iv2-det-chip iv2-det-chip-reco"[^>]*>\{D\.chipRecomendado\}<\/span>/.test(det)) F("11f · el chip no dice qué es el depto para la persona");
      if (!/<SumarDepto avisoId=\{modo\.avisoId\} etiqueta=\{D\.seguir\} origen="base" variante="principal"/.test(det) || !/\{D\.estadoSuyo\}/.test(det) || !/href=\{urlWhatsapp\(modo\.whatsapp\)\}/.test(det)) F("11f · la acción no es «Seguir con este» (recomendación) o su estado y «Escribirle a Franco» (suyo)");
      if (DETALLES_COPY.chipSuyo !== "Uno de tus deptos" || DETALLES_COPY.chipRecomendado !== "Te lo recomendamos" || DETALLES_COPY.estadoSuyo !== "Ya sigues con este depto. Franco lo está gestionando." || DETALLES_COPY.escribirle !== "Escribirle a Franco" || DETALLES_COPY.seguir !== "Seguir con este") F("11f · los textos de los detalles no son los de la lámina");
      if (lineaRecomendado("a 4 cuadras del tuyo", "te pide $40.000 menos al mes") !== "Franco te lo recomienda: a 4 cuadras del tuyo y te pide $40.000 menos al mes.") F("11f · la línea de la recomendación no es la de la lámina");
      if (distanciaDelTuyo(420, "Ñuñoa") !== "a 4 cuadras del tuyo" || distanciaDelTuyo(90, null) !== "a 1 cuadra del tuyo" || distanciaDelTuyo(12300, "La Florida") !== "en La Florida, a 12 km del tuyo" || distanciaDelTuyo(800, "Ñuñoa", true) !== "en Ñuñoa, a 0,8 km del tuyo" || distanciaDelTuyo(1800, "Macul") !== "en Macul, a 1,8 km del tuyo") F("11f · la distancia no va en cuadras cerca y en comuna y km lejos (o en «Donde más convenga»)");
      if (Math.abs(metrosEntre({ lat: -33.45, lng: -70.6 }, { lat: -33.46, lng: -70.6 }) - 1112) > 5) F("11f · la distancia entre dos puntos está mal medida");
      const P0 = { objetivo: "arriendo" as const, preocupaciones: [] };
      if (indicadorContraElegido({ precioUF: 3180, flujoCLP: -45000 }, { precioUF: 3250, flujoCLP: -85000 }, P0)?.frase !== "pones $40.000 menos al mes") F("11f · el indicador no dice que pones menos al mes"); // acta 15-dic-2026: sin «pide»
      // ⚠ ACTA (20-nov-2026, decisión de Fabrizio): una ventaja cuenta solo si es relevante (5 % o más en precio): 160 de 3.250 (4,9 %) ya no; 170 sí.
      if (indicadorContraElegido({ precioUF: 3080, flujoCLP: -45000 }, { precioUF: 3250, flujoCLP: -85000 }, { objetivo: "plusvalia", preocupaciones: [] })?.frase !== "cuesta UF 170 menos" || indicadorContraElegido({ precioUF: 3090, flujoCLP: -90000 }, { precioUF: 3250, flujoCLP: -85000 }, { objetivo: "plusvalia", preocupaciones: [] }) !== null) F("11f · buscando plusvalía, el indicador no prefiere el precio (o cuenta una diferencia bajo el 5 %)");
      if (indicadorContraElegido({ precioUF: 3090, flujoCLP: -45000 }, { precioUF: 3250, flujoCLP: -85000 }, { objetivo: "plusvalia", preocupaciones: ["poner_plata"] })?.tipo !== "mes") F("11f · si le preocupa poner plata cada mes, el indicador no prefiere el mes");
      if (indicadorContraElegido({ precioUF: 3300, flujoCLP: -90000 }, { precioUF: 3250, flujoCLP: -85000 }, P0) !== null) F("11f · el indicador dice algo que no favorece a la alternativa");
      if (indicadorContraElegido({ precioUF: 3250, flujoCLP: 20000 }, { precioUF: 3250, flujoCLP: -30000 }, P0)?.frase !== "te deja $20.000 al mes" || indicadorContraElegido({ precioUF: 3250, flujoCLP: 60000 }, { precioUF: 3250, flujoCLP: 20000 }, P0)?.frase !== "te deja $40.000 más al mes") F("11f · el indicador no dice lo que deja al mes");

      // 11g · Ningún enlace al portal para quien firmó, en todos los modos (decisión de Fabrizio, 19-nov-2026). Censo: todo archivo
      // que lee `url` de scraped_properties pasa por sinEnlaceAlPortal, o está en la lista de los que solo leen la ficha (no la
      // muestran a una persona), con su razón.
      const SOLO_FICHA = new Map<string, string>([
        ["src/lib/guia/analizar-servidor.ts", "lee la ficha para chequearla; no devuelve el enlace a la pantalla"],
        ["src/lib/guia/semanal-servidor.ts", "lee la ficha para chequearla; el correo semanal enlaza a Franco"],
        ["src/lib/publicadores/publicadores-servidor.ts", "el panel interno de /admin/invierte"],
        ["src/lib/services/scraper/toctoc-unidades.ts", "el scraper de la noche"],
        ["src/lib/services/scraper/unidades-presupuesto.ts", "el scraper de la noche"],
        ["src/lib/services/market-suggestions.ts", "sugerencias del wizard: no trae avisos de Franco a una persona con orden"],
        ["src/lib/guia/publicacion-portada.ts", "la portada: el informe la descarta con sinEnlaceAlPortal"],
        ["src/lib/guia/seleccion-pagina-servidor.ts", "pasa por sinEnlaceAlPortal antes de publicacionesDeAvisos"],
        ["src/app/api/lo-que-sigue/quiero-verlo/route.ts", "pasa por sinEnlaceAlPortal antes de mandar el correo"],
      ]);
      const recorrer = (dir: string): string[] => readdirSync(join(RAIZ, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? recorrer(`${dir}/${e.name}`) : /\.tsx?$/.test(e.name) ? [`${dir}/${e.name}`] : []));
      for (const f of recorrer("src")) {
        const c = codigo(f);
        if (!/from\(["']scraped_properties["']\)\s*\.select\("[^"]*\burl\b/.test(c) && !/\.select\("id, comuna, lat, lng, superficie_m2, dormitorios, banos, condicion, direccion, fecha_entrega, url,/.test(c)) continue;
        if (!SOLO_FICHA.has(f) && !/sinEnlaceAlPortal\(/.test(c)) F(`11g · ${f} lee el enlace de la publicación sin pasar por sinEnlaceAlPortal ni estar en la lista`);
      }
      // ⚠ ACTA (08-dic-2026, rediseño H de Franco en el depto): un informe comprado sin el enlace (publicacion-portada.ts › sinEnlaceDelInforme)
      // también apaga el enlace y «Mandármelo por correo»; se suma ANTES de la regla de quien firmó, que sigue intacta.
      if (!/const sinPortal = (?:sinEnlaceDelInforme\(inputDataRaw\) \|\| )?await sinEnlaceAlPortal\(createServiceClient\(\), user\?\.id\);\s*const publicacion = sinPortal \? null :/.test(ltr)) F("11g · el informe de renta larga muestra el enlace a quien firmó");
      if (!/const sinPortal = (?:sinEnlaceDelInforme\(data\.input_data\) \|\| )?await sinEnlaceAlPortal\(createServiceClient\(\), user\?\.id\);\s*const publicacion = sinPortal \? null :/.test(codigo("src/app/analisis/renta-corta/[id]/informe-str.tsx"))) F("11g · el informe de renta corta muestra el enlace a quien firmó");
      if (!/\{esDueno && !invierte && !sinPortal && \(/.test(codigo("src/components/guia/InformeDeAviso.tsx"))) F("11g · «Mandármelo por correo» (el enlace por correo) se ofrece a quien firmó");
      for (const f of ["src/app/analisis/[id]/results-client.tsx", "src/app/analisis/renta-corta/[id]/results-client.tsx"]) if (!/publicacion=\{publicacion\} sinPortal=\{sinPortal\} \/>/.test(codigo(f))) F(`11g · ${f} no le pasa sinPortal a InformeDeAviso`);
      // ⚠ ACTA (08-dic-2026, textos del enlace aprobados por Fabrizio): el pop-up «no da» y la selección ya no le dan el enlace a NADIE
      // (dicen dónde queda), así que tampoco a quien firmó. Se exige que ninguno de los dos lea la URL de la publicación.
      if (/ficha\.url/.test(codigo("src/app/api/semanal/analizar-str/route.ts"))) F("11g · el pop-up «no da» de renta corta lleva el enlace a la publicación");
      if (/publicacionesDeAvisos|select\("id, url"\)/.test(codigo("src/lib/guia/seleccion-pagina-servidor.ts"))) F("11g · la selección lleva el enlace a la publicación");
      const qv = codigo("src/app/api/lo-que-sigue/quiero-verlo/route.ts");
      if (!/if \(await sinEnlaceAlPortal\(admin, user\.id\)\) return NextResponse\.json\(\{ error: "firmo" \}, \{ status: 403 \}\);/.test(qv) || qv.indexOf("sinEnlaceAlPortal(admin, user.id)") > qv.indexOf("interes_avisos")) F("11g · «Quiero verlo» le manda el enlace por correo a quien firmó");
      if (!/return \(await ultimaOrdenDe\(admin, userId\)\.catch\(\(\) => true\)\) != null;/.test(codigo("src/lib/invierte-v2/portal-servidor.ts"))) F("11g · la regla del portal no es «tiene una orden» (o ante un error muestra el enlace)");
    }

    // ── 12 · LÁMINAS DEL 19-nov-2026, ENTREGAS 2 Y 3: «¿Dónde buscamos?», las alternativas de la función con el tope de tres en
    //        todo el flujo, el resultado nuevo (el elegido en grande, las alternativas en corto, la tabla a pedido) y las fotos ──
    {
      // 12a · El tope de tres: cuentan las de Franco como opción y las que ya eligió; sumar una no rellena el cupo.
      if (MAX_RECOMENDADOS !== 3) F("12a · Franco recomienda más (o menos) de tres además del elegido");
      if (cuantasPedir(0) !== 3 || cuantasPedir(2) !== 1 || cuantasPedir(3) !== 0 || cuantasPedir(5) !== 0) F("12a · el cupo no es «tres menos las que ya cuentan»");
      if (cupoUsado([{ origen: "franco", estado: "opcion" }, { origen: "franco", estado: "elegido" }, { origen: "franco", estado: "descartado" }, { origen: "mapa", estado: "elegido" }, { origen: "entrada", estado: "elegido" }]) !== 2) F("12a · el cupo cuenta lo sumado desde el mapa, el de entrada o lo descartado (o no cuenta lo elegido)");
      const ps = codigo("src/lib/invierte-v2/perfil-servidor.ts");
      const calc = ps.slice(ps.indexOf("export async function calcularOpciones"), ps.indexOf("// ── LA ELECCIÓN"));
      // ⚠ ACTA (02-dic-2026, etapa 1 bis «el puente del perfil»): «metro» (el «Cerca del metro» del chat) no lo conoce la función SQL; el modo
      // pasa por modoAlternativas (puente-perfil.ts), que lo busca como «cerca». Lo fija además el tier PUENTE-PERFIL §4.3.
      if (!/admin\.rpc\("invierte_alternativas", \{ p_aviso: p\.aviso, p_modo: modoAlternativas\(p\.modo\), p_tope: p\.tope, p_comunas: null, p_excluir: p\.excluir, p_max: p\.cuantas \}\)/.test(ps)) F("12a · las alternativas no salen de la función con «¿Dónde buscamos?», el tope, la exclusión y el cupo");
      // ⚠ ACTA (20-nov-2026, decisión de Fabrizio): las alternativas quedan fijas; se piden todas solo en la primera búsqueda tras guardar el perfil, y
      // después solo para reemplazar las que dejaron de valer (§14c).
      if (!/const cuantas = Math\.min\(cuantasPedir\(elegidasFranco\.length \+ opcionesValidas\.length\), buscarTodas \? MAX_RECOMENDADOS : descartar\.length\);/.test(calc) || !/modo: perfil\.donde, tope, excluir, cuantas/.test(calc)) F("12a · se piden alternativas sin descontar las que ya cuentan (las elegidas y las opciones vigentes)");
      if (!/if \(vale && elegidasFranco\.length \+ opcionesValidas\.length < MAX_RECOMENDADOS\) opcionesValidas\.push\(x\);\s*else descartar\.push\(x\.f\.aviso_id\);/.test(calc)) F("12a · una opción de más (o que dejó de valer) no se descarta");
      if (!/x\.e\.veredicto === "COMPRAR" && Number\(x\.e\.fila\.precio_uf\) <= tope \+ 0\.5 && esNivel\(x\.f\.datos\?\.nivel\)/.test(calc)) F("12a · se queda una opción que ya no conviene, no le alcanza o no salió de la función");
      if (!/\]\.filter\(\(x\): x is \{ o: OpcionDepto; nivel: NivelAlt \| null; dist: number \| null \} => !!x\.o\)\.slice\(0, MAX_RECOMENDADOS\);/.test(calc)) F("12a · el resultado puede mostrar más de tres de Franco");
      if (!/\.filter\(\(f\) => f\.estado === "elegido" \|\| f\.estado === "opcion"\)\.map\(\(f\) => f\.aviso_id\), \.\.\.\(avisoEntrada \? \[avisoEntrada\] : \[\]\)/.test(calc)) F("12a · la función puede devolver deptos que ya están en su base");
      if (!/if \(previo\) await admin\.from\(T_DEPTOS\)\.update\(\{ estado: "descartado", updated_at: [^}]*\}\)\.eq\("user_id", user\.id\)\.eq\("origen", "franco"\)\.eq\("estado", "opcion"\);/.test(ps)) F("12a · un perfil nuevo no descarta las opciones de Franco que no eligió");

      // 12b · «¿Dónde buscamos?» reemplaza a «Comunas»: Cerca de este (marcado), En toda la comuna, Donde más convenga.
      // ⚠ ACTA (02-dic-2026, etapa 1 bis): DONDES suma «metro» («Cerca del metro», del chat); el formulario sigue mostrando los tres de la lámina
      // y el cuarto solo a quien lo eligió (abajo, el <Chips> filtrado).
      if (JSON.stringify(DONDES) !== '["cerca","comuna","convenga","metro"]' || (PERFIL_COPY.p1.dondes as Record<string, string>).metro !== "Cerca del metro" || PERFIL_COPY.p1.donde !== "¿Dónde buscamos?" || PERFIL_COPY.p1.dondes.cerca !== "Cerca de este" || PERFIL_COPY.p1.dondes.comuna !== "En toda la comuna" || PERFIL_COPY.p1.dondes.convenga !== "Donde más convenga") F("12b · «¿Dónde buscamos?» no dice lo de la lámina");
      if (PERFIL_COPY.p1.dondeLinea("cerca", "Ñuñoa") !== "Cerca del depto que elegiste en Ñuñoa, y parecidos en tamaño.") F("12b · la línea de «Cerca de este» no es la de la lámina");
      const pf = codigo("src/components/invierte-v2/PerfilForm.tsx");
      if (!/<Chips opciones=\{inicial\.donde === "metro" \? DONDES : DONDES\.filter\(\(d\) => d !== "metro"\)\} etiquetas=\{P1\.dondes\}/.test(pf) || /data-inv2="comuna"/.test(pf) || !/comunas, donde, objetivo,/.test(pf)) F("12b · el perfil todavía pregunta las comunas, o no manda «¿Dónde buscamos?»");
      if (validarPerfil({ comunas: ["Ñuñoa"], donde: "convenga", objetivo: "arriendo", preocupaciones: [], preaprobado: "no", pieUF: 700, rentaCLP: 2000000 }).ok !== true || (validarPerfil({ comunas: ["Ñuñoa"], donde: "convenga", objetivo: "arriendo", preocupaciones: [], preaprobado: "no", pieUF: 700, rentaCLP: 2000000 }) as { pedido: { donde: string } }).pedido.donde !== "convenga") F("12b · «¿Dónde buscamos?» no llega al perfil guardado");
      if (!/comunas: pedido\.comunas, donde: pedido\.donde,/.test(ps)) F("12b · el perfil no guarda «¿Dónde buscamos?»");

      // 12c · Los textos del resultado dicen la verdad del nivel usado.
      if (A12.titulo(3, "cerca", "Ñuñoa") !== "Tu depto te alcanza. Y hay 3 parecidos cerca que también convienen." || A12.titulo(0, "solo_elegido", "Ñuñoa") !== "Tu depto te alcanza." || A12.titulo(1, "comuna", "Ñuñoa") !== "Tu depto te alcanza. Y hay 1 parecido en Ñuñoa que también conviene.") F("12c · el título del resultado no es el de la lámina (o no dice el nivel)");
      if (A12.subtitulo(3, "cerca", "cerca", "Ñuñoa") !== "Parecidos que también convienen" /* ⚠ ACTA (24-nov-2026, sin redundancia, #16): el título ya dice «cerca». */ || A12.subtitulo(2, "tres_km", "cerca", "Ñuñoa") !== "Otros 2 parecidos, un poco más lejos: a menos de 3 km del tuyo" || A12.subtitulo(2, "comuna", "cerca", "Ñuñoa") !== "Cerca del tuyo no hay otros que convengan; estos están en el resto de Ñuñoa" || A12.subtitulo(3, "perfil", "convenga", null) !== "Los que más convienen, parecidos al tuyo") F("12c · el subtítulo no dice la verdad del nivel usado");
      if (A12.soloElegido !== "Hoy no hay otros parecidos que convengan. Te avisamos si aparece uno.") F("12c · sin alternativas, la línea no es la del LEEME");
      if (nivelDelBloque(["cerca", "tres_km"]) !== "tres_km" || nivelDelBloque(["cerca", "comuna"]) !== "comuna" || nivelDelBloque([]) !== "solo_elegido" || nivelDelBloque([null]) !== "perfil" || nivelDelBloque(["perfil", "cerca"]) !== "perfil") F("12c · el nivel de un bloque mezclado no es el más lejano (o inventa uno)");
      if (lineaPrecioDistancia(3180, 420, "Ñuñoa", "cerca") !== "UF 3.180 · a 4 cuadras del tuyo" || lineaPrecioDistancia(3180, 12300, "La Florida", "convenga") !== "UF 3.180 · en La Florida, a 12 km del tuyo" || lineaPrecioDistancia(3180, 800, "Ñuñoa", "convenga") !== "UF 3.180 · en Ñuñoa, a 0,8 km del tuyo") F("12c · la distancia no va en cuadras cerca y en comuna y km en «Donde más convenga»");

      // 12d · El indicador único, por reglas y contra el suyo.
      const ele12 = { precioUF: 3250, flujoCLP: -85000, score: 78 };
      const grupo12 = [{ avisoId: "e", precioUF: 3250 }, { avisoId: "a", precioUF: 3180 }, { avisoId: "b", precioUF: 2940 }];
      const per = (o: Partial<{ objetivo: "arriendo" | "plusvalia" | "ambas"; preocupaciones: ("poner_plata" | "no_arriende")[]; limitaPie: boolean }>) => ({ objetivo: "arriendo" as const, preocupaciones: [], limitaPie: false, ...o });
      // ⚠ ACTA (19-nov-2026): el indicador dice además si supera al suyo (para el subtítulo «El tuyo es el mejor…»); se compara su texto.
      if (indicadorAlternativa({ avisoId: "a", precioUF: 3180, flujoCLP: -45000, score: 77 }, ele12, grupo12, per({}))?.texto !== "Pones $40.000 menos al mes que el tuyo") F("12d · el indicador no dice que pones menos al mes"); // acta 15-dic-2026: sin «pide»
      if (indicadorAlternativa({ avisoId: "b", precioUF: 2940, flujoCLP: -90000, score: 76 }, ele12, grupo12, per({ limitaPie: true }))?.texto !== "El pie más bajo: UF 588") F("12d · si el pie es lo que lo limita, el indicador no dice el pie más bajo, como la lámina");
      if (indicadorAlternativa({ avisoId: "b", precioUF: 3080, flujoCLP: -45000, score: 81 }, ele12, [{ avisoId: "b", precioUF: 3080 }, { avisoId: "c", precioUF: 3000 }], per({ objetivo: "plusvalia" })).texto !== "Cuesta UF 170 menos que el tuyo") F("12d · buscando plusvalía, el indicador no dice el precio, como la lámina");
      // ⚠ ACTA (20-nov-2026, decisión de Fabrizio): sin ventaja relevante, «Parecido al tuyo», sin una cifra que se lea como ventaja (antes, lo que dejaba al mes).
      { const n12 = indicadorAlternativa({ avisoId: "x", precioUF: 3300, flujoCLP: 20000, score: 70 }, { precioUF: 3250, flujoCLP: 90000, score: 80 }, [], per({}));
        if (n12.texto !== "Parecido al tuyo" || n12.supera !== false) F("12d · sin nada a favor, no dice algo neutro (o inventa una ventaja)"); }

      // 12e · La pantalla: un solo botón rojo, sin pestañas Lista/Comparar, la tabla en ventana, sin alternativas la línea.
      const res12 = codigo("src/components/invierte-v2/ResultadoOpciones.tsx");
      const ele = res12.slice(res12.indexOf("const alternativas = p.opciones.filter"));
      if ((ele.match(/className="[^"]*\binv-principal\b/g) ?? []).length !== 1) F("12e · la elección no tiene un solo botón principal");
      if (/vista-lista|vista-comparar|role="tablist"/.test(res12)) F("12e · todavía están las pestañas Lista/Comparar");
      if (!/\{comparando && \(\s*<VentanaDocumento nombre="comparar" titulo=\{A\.compararTitulo\(listaOpciones\.length\)\}/.test(ele) || !/onClick=\{\(\) => setComparando\(true\)\} aria-haspopup="dialog" data-inv2="comparar">\{A\.comparar\(listaOpciones\.length\)\}/.test(ele)) F("12e · la tabla no se abre a pedido, en ventana, desde «Comparar los N lado a lado»");
      if (!/\) : entrada \? \(\s*<p className="iv2-linea-chica iv2-res-solo" data-inv2="solo-elegido">\{A\.soloElegido\}<\/p>/.test(ele)) F("12e · sin alternativas no va solo el elegido con su línea");
      // ⚠ ACTA (19-nov-2026, Fabrizio): cuando ninguna alternativa supera al suyo, el subtítulo es «El tuyo es el mejor…» (§13e).
      // ⚠ ACTA (20-nov-2026, decisión de Fabrizio): con niveles mezclados, el subtítulo dice cuántas hay de cada uno (subtituloAlternativas, §14d).
      if (!/data-inv2="subtitulo">\{ningunaSupera \? A\.tuyoMejor\(nivelDelBloque\(itemsNivel\.map\(\(x\) => x\.nivel\)\), entrada\?\.comuna \?\? null\) : subtituloAlternativas\(itemsNivel, modoAlternativas\(p\.donde\), entrada\?\.comuna \?\? null\)\}/.test(ele)) F("12e · el subtítulo no sale del nivel usado");
      // ⚠ ACTA (02-dic-2026, etapa 1 bis): el modo del subtítulo pasa por modoAlternativas, el mismo con que se pidieron («metro» = «cerca»).
      // ⚠ ACTA (19-nov-2026): Fabrizio aprobó los textos de «Lo que ve Franco»; esta regla pasa a la §13 (que exige que esté y
      // cómo). Lo que queda acá: el resultado no escribe la lectura a mano, la toma de LoQueVeFranco.
      if (/Lo que ve Franco|LO QUE VE FRANCO/.test(res12)) F("12e · el resultado escribe «Lo que ve Franco» a mano en vez de usar LoQueVeFranco");
      const opPag = codigo("src/app/invierte/opciones/page.tsx");
      if (!/const fotos = await fotosDe\(createServiceClient\(\), r\.opciones\.map\(\(o\) => o\.avisoId\)\);/.test(opPag) || !/nivel=\{r\.nivel\} donde=\{r\.perfil\.donde\} distancias=\{r\.distancias\} niveles=\{r\.niveles\} fotos=\{fotos\}/.test(opPag)) F("12e · el resultado no recibe el nivel, la distancia y las fotos");

      // 12f · Las fotos, el texto y la dirección: del mismo 200 de la ficha, sin un GET extra; nunca con la dirección de la fuente.
      const img = (n: string) => `https://cdn.ejemplo.cl/fotos/${n}.jpg`;
      const datos12 = { props: { pageProps: { initialState: { property: { property: { data: { description: "  Depto luminoso.\r\nCon bodega.  ", address: { street: "  Av. Siempre Viva   742 " }, multimedia: { images: [img("a"), img("a"), "http://inseguro.cl/x.jpg", "https://cdn.ejemplo.cl/video.mp4", img("b"), ...Array.from({ length: 45 }, (_, k) => img(`n${k}`))] } } } } } } } };
      const html12 = `<html><script id="__NEXT_DATA__" type="application/json">${JSON.stringify(datos12)}</script></html>`;
      const d12 = parsearDetalleFicha(html12);
      if (!d12 || d12.fotos[0] !== img("a") || d12.fotos[1] !== img("b") || d12.fotos.length !== MAX_FOTOS || d12.fotos.some((u) => !u.startsWith("https://") || !/\.jpg$/.test(u))) F("12f · las fotos no salen limpias (https, imágenes, sin repetir, como mucho 40)");
      if (d12?.descripcion !== "Depto luminoso.\nCon bodega." || d12?.direccion !== "Av. Siempre Viva 742") F("12f · el texto o la dirección no salen limpios");
      if (parsearDetalleFicha("<html>sin datos</html>") !== null || parsearDetalleFicha(null) !== null) F("12f · una página sin datos inventa un detalle");
      // leerFicha guarda el detalle del 200, con su puerta; una ficha «rara» no se guarda. Nota (mutación, 19-nov-2026): quitar el
      // `rara ?` es EQUIVALENTE hoy —una página sin los datos de la ficha tampoco trae el bloque que lee parsearDetalleFicha—; el
      // caso «rara» de abajo fija el resultado, no la línea.
      const guardados: { aviso: string; puerta: string; fotos: number }[] = [];
      const alm12 = {
        async publicacion() { return null; }, async lecturasUltimaHora() { return 0; }, async anotar() {}, async cerrar() {}, async guardarPublicacion() {}, async despublicar() {}, async alertarBloqueo() {}, async guardarPublicador() {},
        async guardarDetalle(aviso: string, d: { fotos: string[] }, puerta: string) { guardados.push({ aviso, puerta, fotos: d.fotos.length }); },
      };
      const htmlFicha = html12.replace("<html>", '<html><script>"initialState"</script>');
      const bajar12 = async () => ({ status: 200, location: null, html: htmlFicha });
      await leerFicha({ id: "av-1", url: "https://www.fuente.cl/venta/departamento/nunoa/o_1", edificio: "e" }, "relleno", alm12, bajar12);
      await leerFicha({ id: "av-2", url: "https://www.fuente.cl/venta/departamento/nunoa/o_2", edificio: "e" }, "clic", alm12, bajar12, new Date(), { puerta: "invierte" });
      await leerFicha({ id: "av-3", url: "https://www.fuente.cl/venta/departamento/nunoa/o_3", edificio: "e" }, "clic", alm12, async () => ({ status: 200, location: null, html: "<html>otra cosa</html>" }));
      if (JSON.stringify(guardados.map((g) => [g.aviso, g.puerta])) !== '[["av-1","relleno"],["av-2","invierte"]]' || guardados[0]?.fotos !== MAX_FOTOS) F("12f · la lectura no guarda el detalle con su puerta (o guarda el de una ficha «rara»)");
      if (!/leerFicha\(ficha, "clic", almacen, bajarFicha, new Date\(\), \{ tope: TOPE_CARRIL_POR_HORA, puerta: "invierte" \}\)/.test(codigo("src/lib/invierte-v2/carril-servidor.ts"))) F("12f · el carril no guarda el detalle como puerta de Invierte");
      if (!/from\("publicacion_detalle"\)\.upsert\(/.test(codigo("src/lib/guia/ficha-servidor.ts"))) F("12f · el detalle no se guarda en publicacion_detalle");
      const rel12 = leer("supabase/migrations/20261123_relleno_detalle_invierte.sql");
      if (!/from public\.inv_deptos d[\s\S]*?where d\.estado in \('opcion', 'elegido'\)[\s\S]*?publicacion_detalle pd where pd\.aviso_id = s\.id and pd\.leido_at > now\(\) - interval '7 days'/.test(rel12) || !/-1 as prio/.test(rel12)) F("12f · el SQL del relleno no pone primero los deptos de Invierte sin fotos");

      // 12g · Las fotos se ven solo con orden firmada, por la ruta propia; la página nunca lleva la dirección de la fuente.
      if (pedidoFoto("4f543801-000f-4d45-87b8-b245b4b014fb", "0")?.i !== 0 || pedidoFoto("x", "0") !== null || pedidoFoto("4f543801-000f-4d45-87b8-b245b4b014fb", String(MAX_FOTOS_VISTA)) !== null || pedidoFoto("4f543801-000f-4d45-87b8-b245b4b014fb", "-1") !== null) F("12g · la ruta de fotos acepta un pedido raro");
      if (!respuestaFotoValida("image/jpeg", 1000) || respuestaFotoValida("text/html", 10) || respuestaFotoValida("image/jpeg", 7 * 1024 * 1024)) F("12g · la ruta de fotos deja pasar algo que no es una imagen liviana");
      const ruta12 = codigo("src/app/api/invierte-v2/foto/route.ts");
      if (ruta12.indexOf("sinEnlaceAlPortal(admin, user.id)") < 0 || ruta12.indexOf("sinEnlaceAlPortal(admin, user.id)") > ruta12.indexOf('from("publicacion_detalle")') || !/if \(!user\) return NO_EXISTE\(\);/.test(ruta12)) F("12g · la ruta de fotos las entrega sin sesión o sin orden firmada");
      if (/NextResponse\.redirect|json\(\{[^}]*url/.test(ruta12)) F("12g · la ruta de fotos le pasa al navegador la dirección de la fuente");
      const fd = codigo("src/components/invierte-v2/FotosDepto.tsx");
      // ⚠ ACTA (20-nov-2026, prueba de Fabrizio del resultado): si una foto que no es la primera no carga, se salta a la siguiente; si no carga la primera, la tarjeta va sin foto.
      // ⚠ ACTA (20-nov-2026, Fabrizio, tercera ronda): una foto rota se salta, también la primera; solo si no carga ninguna, la tarjeta va sin el bloque (§18d).
      if (!/src=\{urlFoto\(avisoId, i\)\}/.test(fd) || !/if \(!n \|\| rotas\.size >= n\) return null;/.test(fd) || !/onError=\{romper\}/.test(fd)) F("12g · las fotos no van por la ruta propia, o una tarjeta sin fotos deja un hueco");
      if (!/select\("aviso_id, fotos"\)/.test(codigo("src/lib/invierte-v2/fotos-servidor.ts")) || !/Math\.min\(\(f\.fotos \?\? \[\]\)\.length, MAX_FOTOS_VISTA\)/.test(codigo("src/lib/invierte-v2/fotos-servidor.ts"))) F("12g · a la pantalla llega algo más que cuántas fotos hay");
      // ⚠ ACTA (20-nov-2026, decisión de Fabrizio): las fotos de los detalles viven en DetallesCabezaCliente: llegan solas si la publicación se lee en segundo plano.
      if (!/<FotosDepto avisoId=\{avisoId\} n=\{fotos\} clase="iv2-det-fotos" \/>/.test(codigo("src/components/invierte-v2/DetallesCabezaCliente.tsx")) || !/<DetallesCabezaCliente avisoId=\{c\.avisoId\} fotos=\{c\.fotos\} lectura=\{c\.lectura\}>/.test(codigo("src/components/invierte-v2/DetallesInvierte.tsx")) || !/\{modoInvierte && <CabezaDeDetalles modo=\{modoInvierte\} \/>\}/.test(codigo("src/app/analisis/[id]/informe-ltr.tsx"))) F("12g · los detalles desde Invierte no llevan las fotos arriba del informe");
    // ── 14 · PRUEBA DE FABRIZIO EN EL PREVIEW (20-nov-2026): las fotos y la lectura llegan al resultado; el pie lo escribe la
    //        persona; ventajas solo relevantes; «Sumar»; alternativas fijas; el subtítulo con niveles mezclados; la comuna solo
    //        si es otra ──
    {
      // 14a · La publicación se lee al firmar (el elegido) y al mostrarse el resultado (los que no la tienen), y la tarjeta se completa sola.
      const fir14 = codigo("src/app/api/invierte-v2/firma/route.ts");
      if (!/if \(!r\.yaFirmada\) \{[\s\S]*?waitUntil\(\(async \(\) => \{\s*await chequearPublicacionInvierte\(admin, \{ avisoId, userId: user\.id, origen: "firma" \}\)[^;]*;\s*if \(process\.env\.ANTHROPIC_API_KEY\) await lecturaDe\(admin, new Anthropic\(\), avisoId\)/.test(fir14)) F("14a · al firmar no se lee la publicación del elegido ni se escribe su lectura en segundo plano");
      const srv14 = codigo("src/lib/invierte-v2/lectura-franco-servidor.ts");
      const iMarca = srv14.indexOf('estado: "generando", version: VERSION_LECTURA'), iLeer = srv14.indexOf("if (!det && leerSiFalta) await leerSiFalta()"), iEntrada = srv14.indexOf("const e = await entradaDe(admin, avisoId);");
      if (iMarca < 0 || iLeer < 0 || iEntrada < 0 || !(iMarca < iLeer && iLeer < iEntrada)) F("14a · la lectura no lee la publicación que falta (o la lee antes de marcar «generando» y dos pantallas la leerían dos veces)");
      const lq14 = codigo("src/components/invierte-v2/LoQueVeFranco.tsx");
      if (INTENTOS_LECTURA < 15 || !/if \(r\.status !== 202\) return \{ lectura: null, fotos \};/.test(lq14) || !/if \(x\.fotos != null\) alFotos\?\.\(x\.fotos\);/.test(lq14)) F("14a · la tarjeta no sigue preguntando hasta que llega la lectura, o no avisa las fotos");
      const res14 = codigo("src/components/invierte-v2/ResultadoOpciones.tsx");
      if (!/const \[fotos, setFotos\] = useState<Record<string, number>>\(p\.fotos\);/.test(res14) || !/n=\{fotos\[entrada\.avisoId\] \?\? 0\}/.test(res14) || !/alFotos=\{conFotos\(entrada\.avisoId\)\}/.test(res14)) F("14a · las fotos del resultado no aparecen solas cuando llegan");

      // 14b · El pie lo escribe la persona: el tope nunca sale del precio del depto elegido (decisión de Fabrizio, 20-nov-2026).
      const ps14 = codigo("src/lib/invierte-v2/perfil-servidor.ts");
      if (!/pieSugeridoUF: guardado\?\.pieUF \?\? null, pieAyudaUF: ayudaPie\(persona\?\.pie \?\? null, entrada\?\.precioUF \?\? null\)/.test(ps14) || (ps14.match(/ayudaPie\(/g) ?? []).length !== 1) F("14b · el pie se llena con el precio del depto elegido (el tope saldría de su precio)");
      const pf14 = codigo("src/components/invierte-v2/PerfilForm.tsx");
      if (!/const \[pie, setPie\] = useState\(inicial\.pieSugeridoUF != null \? conPuntos\(String\(Math\.round\(inicial\.pieSugeridoUF\)\)\) : ""\);/.test(pf14) || /pieAyudaUF[^\n]*setPie|setPie\([^)]*pieAyudaUF/.test(pf14)) F("14b · el formulario llena el pie con la ayuda");
      // ⚠ ACTA (20-nov-2026): la ayuda se dibuja con sinCortar, para que «(20 %)» no se corte (§14g).
      if (!/\{inicial\.pieAyudaUF != null && <p className="iv2-linea-chica" data-inv2="pie-ayuda">\{sinCortar\(P2\.pieAyuda\(fmtUF\(inicial\.pieAyudaUF\)\)\)\}<\/p>\}/.test(pf14) || !/data-inv2="pie-no-se"/.test(pf14)) F("14b · bajo el pie no va la ayuda o falta «Todavía no sé»");
      // ⚠ ACTA (27-nov-2026, regla única): la ayuda dice que cuenta los gastos: «(20 % de pie más gastos)».
      if (PERFIL_COPY.p2.pieAyuda("220") !== "Para el depto que elegiste necesitas UF 220 (20 % de pie más gastos)." || PERFIL_COPY.p2.pieNoSe !== "Todavía no sé") F("14b · los textos del pie no son los de Fabrizio");
      // Con un depto de UF 1.100, renta de $3.000.000 y el pie escrito (o «Todavía no sé»), el tope no puede ser el precio del depto.
      const m14 = { tasaPct: 4.1, uf: 39000 };
      const credito14 = creditoPorRenta(3000000, 0, 4.1, 39000);
      const noSe = hastaCuanto({ preaprobado: "no", pieNoSabe: true, rentaCLP: 3000000, otrasCuotasCLP: 0, ...m14 });
      if (!cerca(noSe.topeUF, credito14 / 0.8, 0.02) || noSe.limita !== "credito" || noSe.supuestos.pieNoSabe !== true || cerca(noSe.topeUF, 1100, 1)) F("14b · «Todavía no sé» no calcula por la renta con un pie de 20 %");
      if (validarPerfil({ comunas: ["Ñuñoa"], donde: "cerca", objetivo: "arriendo", preocupaciones: [], preaprobado: "no", rentaCLP: 3000000 }).ok) F("14b · se acepta un perfil sin pie y sin «Todavía no sé» (el pie es obligatorio)");
      if (validarPerfil({ comunas: ["Ñuñoa"], donde: "cerca", objetivo: "arriendo", preocupaciones: [], preaprobado: "no", pieNoSabe: true, noDiceRenta: true }).ok) F("14b · «Todavía no sé» sin renta se acepta (no hay con qué estimar)");
      { const v14 = validarPerfil({ comunas: ["Ñuñoa"], donde: "cerca", objetivo: "arriendo", preocupaciones: [], preaprobado: "no", pieNoSabe: true, pieUF: 220, rentaCLP: 3000000 });
        if (!v14.ok || v14.pedido.pieUF !== null || v14.pedido.pieNoSabe !== true) F("14b · con «Todavía no sé» se guarda igual un pie"); }
      // La línea de hasta cuánto, según qué limita.
      if (lineaTope({ topeUF: 1100, fuente: "renta", limita: "pie", pieUF: 220, creditoUF: 3752 }, fmtUF) !== "Con tu pie de UF 220 puedes comprar hasta UF 1.100. Por tu renta, el banco podría prestarte hasta UF 3.752: con más pie te alcanzan deptos más grandes.") F("14b · cuando limita el pie, la línea no lo dice como Fabrizio");
      // ⚠ ACTA (27-nov-2026, regla única): «Con un pie de 20 % más gastos».
      if (lineaTope({ topeUF: 4690, fuente: "renta", limita: "credito", pieNoSabe: true, creditoUF: 3752 }, fmtUF) !== "Por tu renta, el banco podría prestarte hasta UF 3.752. Con un pie de 20 % más gastos podrías comprar hasta UF 4.690. Dinos tu pie para afinarlo.") F("14b · con «Todavía no sé», la línea no es la de Fabrizio");
      if (!/^Con tu pie y tu renta, estimamos/.test(lineaTope({ topeUF: 3000, fuente: "renta", limita: "credito", pieUF: 900, creditoUF: 2100 }, fmtUF))) F("14b · cuando limita la renta, la línea cambió");

      // 14c · Las alternativas quedan fijas desde que se muestran: solo se piden todas tras guardar el perfil.
      if (!/const buscarTodas = perfil\.topeSupuestos\?\.buscarAlternativas === true \|\| !previos\.some\(\(f\) => f\.origen === "franco"\);/.test(ps14)) F("14c · el resultado vuelve a buscar alternativas en cada visita");
      if (!/buscarAlternativas: true \};/.test(ps14) || !/tope_supuestos: \{ \.\.\.perfil\.topeSupuestos, buscarAlternativas: false \}/.test(ps14)) F("14c · guardar el perfil no pide una búsqueda nueva, o la lista no queda fija después de la primera");

      // 14d · El subtítulo con niveles mezclados y la comuna solo si es otra.
      if (subtituloAlternativas([{ nivel: "cerca", distanciaM: 420 }, { nivel: "cerca", distanciaM: 690 }, { nivel: "tres_km", distanciaM: 1800 }], "cerca", "Ñuñoa") !== "Otros 3 parecidos: 2 cerca del tuyo y 1 a 1,8 km.") F("14d · con niveles mezclados el subtítulo no dice cuántos de cada uno");
      if (subtituloAlternativas([{ nivel: "cerca", distanciaM: 420 }, { nivel: "cerca", distanciaM: 690 }], "cerca", "Ñuñoa") !== "Parecidos que también convienen") F("14d · con un solo nivel el subtítulo cambió"); /* ⚠ ACTA (24-nov-2026, #16). */
      if (nivelDelTitulo([{ nivel: "cerca" }, { nivel: "tres_km" }]) !== "perfil" || A12.titulo(3, nivelDelTitulo([{ nivel: "cerca" }, { nivel: "tres_km" }, { nivel: "cerca" }]), "Ñuñoa") !== "Tu depto te alcanza. Y hay 3 parecidos que también convienen.") F("14d · con niveles mezclados el título nombra un lugar que no es de todas");
      if (lineaPrecioDistancia(3180, 1800, "Ñuñoa", "cerca", "Ñuñoa") !== "UF 3.180 · a 1,8 km del tuyo" || lineaPrecioDistancia(3180, 1800, "Macul", "cerca", "Ñuñoa") !== "UF 3.180 · en Macul, a 1,8 km del tuyo") F("14d · la línea nombra la comuna cuando es la misma (o no la nombra cuando es otra)");
      if (!/alt\.comuna && alt\.comuna !== ele\.comuna \? alt\.comuna : null/.test(codigo("src/lib/invierte-v2/detalles-modo-servidor.ts"))) F("14d · los detalles nombran la comuna cuando es la misma");
      if (A12.tuyoMejor("tres_km", null) !== "El tuyo es el mejor de los parecidos que hay a menos de 3 km. Estos te sirven de respaldo si no se da.") F("14d · el respaldo con alternativas a menos de 3 km dice «cerca»");

      // 14e · Solo ventajas relevantes: 5 % o más en precio o pie, o $20.000 o más al mes; si no, algo neutro. «Sumar».
      if (UMBRAL_MES_CLP !== 20000 || UMBRAL_PRECIO_PCT !== 5) F("14e · los umbrales de ventaja no son los de Fabrizio ($20.000 al mes, 5 %)");
      const ele14 = { precioUF: 1100, flujoCLP: 80506, score: 88 };
      const g14 = [{ avisoId: "e", precioUF: 1100 }, { avisoId: "x", precioUF: 1065 }];
      const caso14 = indicadorAlternativa({ avisoId: "x", precioUF: 1065, flujoCLP: 55000, score: 80 }, ele14, g14, per({ limitaPie: true }));
      if (caso14.supera || caso14.texto !== "Parecido al tuyo") F("14e · el caso de Fabrizio (pie UF 213 contra 220, $55.000 contra $80.506) se muestra como ventaja");
      if (indicadorAlternativa({ avisoId: "x", precioUF: 1000, flujoCLP: 55000, score: 80 }, ele14, [{ avisoId: "e", precioUF: 1100 }, { avisoId: "x", precioUF: 1000 }], per({ limitaPie: true })).texto !== "El pie más bajo: UF 200") F("14e · un pie 9 % más bajo no cuenta como ventaja");
      if (indicadorAlternativa({ avisoId: "x", precioUF: 1100, flujoCLP: 100600, score: 80 }, ele14, [], per({})).texto !== "Te deja $20.000 más al mes que el tuyo" || indicadorAlternativa({ avisoId: "x", precioUF: 1100, flujoCLP: 99000, score: 80 }, ele14, [], per({})).supera) F("14e · el mes no cuenta desde $20.000 (o cuenta menos)");
      if (!/className=\{ind\.supera \? "iv2-res-indicador" : "iv2-linea-chica iv2-res-neutro"\}/.test(res14)) F("14e · lo neutro se ve como una ventaja (en azul)");
      if (A12.sumar !== "Sumar" || !/data-inv2="check" \/>\s*\{A\.sumar\}/.test(res14) || !/\{entrada\.alcanza \? A\.sigo : "Fuera de tu alcance hoy"\}/.test(res14)) F("14e · la casilla de las alternativas no dice «Sumar» (o el elegido dejó de decir «Sigo con este»)");
    }

    // 14g · El «%» no queda solo en la línea siguiente (20-nov-2026: «(20 %)» se cortaba a 360 px): la ayuda del pie y la línea
    // del tope se dibujan con sinCortar; el texto y lo que fija el tier no cambian.
    if (sinCortar("UF 540 (20 %).") !== "UF 540 (20 %)." || !/\{sinCortar\(P2\.pieAyuda\(fmtUF\(inicial\.pieAyudaUF\)\)\)\}/.test(codigo("src/components/invierte-v2/PerfilForm.tsx")) || !/\{sinCortar\(lineaTope\(p\.tope, fmtUF\)\)\}/.test(codigo("src/components/invierte-v2/ResultadoOpciones.tsx"))) F("14g · el «%» de la ayuda del pie o de la línea del tope puede quedar solo en otra línea");
    if (!/\.iv2-campo-uf \.inv-campo:disabled \{ opacity: 0\.5;/.test(leer("src/components/invierte-v2/invierte-v2.css"))) F("14g · el pie con «Todavía no sé» se ve como un campo vacío por llenar, no apagado");

    // 14f · «Tus deptos» en la base (20-nov-2026, decisión de Fabrizio): la tarjeta entera se toca y abre los detalles, con una
    // flecha a la derecha en vez del enlace «Abrir». Por ahora lleva a los detalles. «Escribirle a Franco» se queda como está.
    {
      const vb = codigo("src/components/invierte-v2/VistaBase.tsx");
      const bd = codigo("src/components/invierte-v2/BotonDetalles.tsx");
      const tarjeta = bd.slice(bd.indexOf("export function TarjetaDetalles"), bd.indexOf("export function PrepararDetalles"));
      // ⚠ ACTA (21-nov-2026, etapa 3 B1): la tarjeta de «Tus deptos» abre la página del depto (un enlace), ya no los detalles.
      const dentro = vb.slice(vb.indexOf('data-inv2="abrir-depto">'), vb.indexOf("</Link>", vb.indexOf('data-inv2="abrir-depto">')));
      if (!/<Link href=\{urlDepto\(d\.avisoId\)\} className=\{`iv2-depto iv2-depto-tocable\$\{NIVEL_CLASE\[estado\.nivel\]\}`\} aria-label=\{B\.abrirDepto\(d\.ficha\?\.titulo \?\? lineaDepto\(d\.datos\)\)\} data-inv2="abrir-depto">/.test(vb) || /<BotonDetalles/.test(dentro) /* ⚠ ACTA (20-nov-2026, etapa 3 A1): «Ver detalles» vuelve, solo en las otras opciones */ || /B\.abrir\}/.test(vb)) F("14f · la tarjeta de «Tus deptos» no se toca entera (o sigue el enlace «Abrir»)");
      if (!dentro || /<(p|div|a|button|Link|BotonDetalles|SumarDepto)[\s>]/.test(dentro)) F("14f · dentro de la tarjeta hay un bloque o un control (un enlace no admite otro control adentro)");
      if (!/<button type="button" className="iv2-depto iv2-depto-tocable" onClick=\{abrir\} disabled=\{estado === "abriendo"\} aria-label=\{etiqueta\}/.test(tarjeta)
        // ⚠ ACTA (20-nov-2026, etapa 3 A1): la tarjeta de la base lleva su flecha en la fila del estado (TarjetaBase, iv2-td-flecha): `sinFlecha`.
        || !/<span className="iv2-depto-cuerpo">\{children\}<\/span>\s*\{!sinFlecha && <span className="iv2-depto-flecha" aria-hidden="true">›<\/span>\}\s*<\/button>/.test(tarjeta)
        || !/<span className="iv2-td-flecha" aria-hidden="true">›<\/span>/.test(codigo("src/components/invierte-v2/TarjetaDepto.tsx"))
        || !/const id = await abrirDetalles\(avisoId\);\s*if \(id\) \{ window\.location\.assign\(urlDetallesInvierte\(id\)\); return; \}\s*setEstado\("error"\);/.test(tarjeta)) F("14f · la tarjeta no abre los detalles en modo Invierte, o no lleva la flecha a la derecha");
      if (BASE_COPY.abrirDepto("2D · 1B · 52 m²") !== "Abrir 2D · 1B · 52 m²") F("14f · el lector de pantalla no dice qué depto abre");
      const css14 = leer("src/components/invierte-v2/invierte-v2.css");
      if (!/\.iv2-depto-tocable \{[^}]*flex-direction: row;[^}]*min-height: 44px;/.test(css14) || !/\.iv2-depto-cuerpo \.iv2-depto-t, \.iv2-depto-cuerpo \.iv2-depto-s, \.iv2-depto-cuerpo \.iv2-cambio, \.iv2-depto-cuerpo \.iv2-cambio-sub \{ display: block; \}/.test(css14)) F("14f · la tarjeta no pone la flecha a la derecha, no llega a 44 px o sus filas no van en bloque");
      if (!/data-inv2="escribirle"><IconoWhatsapp \/>\{B\.escribirle\}<\/a>/.test(vb)) F("14f · «Escribirle a Franco» cambió (se rediseña con el flujo de cada depto)");
    }

    // ── 19 · LA REVISIÓN DE FABRIZIO, PASOS 1 A 5 (20-nov-2026): correcciones, la síntesis con el cap rate y sumar fuera de rango ──────
    {
      // 19a · «Lo que te toca hoy»: cada vez que sube una preaprobación (también la primera, y aunque tenga una aprobada), en revisión,
      // con el chip, la línea y «Ver lo que subí», sin botón rojo; por corregir, con el chip y el motivo como mensaje de Franco; bajo el
      // título, hasta cuánto puede comprar.
      const rev = teTocaHoy("en_revision"), revOtra = teTocaHoy("aprobada", { estado: "en_revision" }), cor = teTocaHoy("por_corregir", null, "La imagen está cortada.");
      if (rev?.tipo !== "revision" || rev.titulo !== "Tu preaprobación está en revisión" || rev.chip !== "Franco está en eso" || rev.linea !== "Te avisamos apenas la revisemos" || rev.ver !== "Ver lo que subí" || revOtra?.tipo !== "revision") F("19a · al subir una preaprobación (aunque haya una aprobada) no queda «en revisión» con su chip, línea y «Ver lo que subí»");
      if (cor?.tipo !== "corregir" || cor.chip !== "Por corregir" || cor.motivo !== "La imagen está cortada." || teTocaHoy("aprobada", { estado: "por_corregir" }) !== null) F("19a · por corregir no lleva el chip y el motivo (o una aprobada vigente pide corregir)");
      const vb19 = codigo("src/components/invierte-v2/VistaBase.tsx");
      const rev19 = vb19.slice(vb19.indexOf('{toca.tipo === "revision" && ('), vb19.indexOf('{toca.tipo === "corregir" && ('));
      if (!rev19 || /inv-principal/.test(rev19) || !/<VerPreaprobacion etiqueta=\{toca\.ver\}[^>]*ultima \/>/.test(rev19)) F("19a · «en revisión» lleva botón rojo o no deja ver lo que subió");
      if (!/\{toca\.motivo && <p className="iv2-msj-franco" data-inv2="te-toca-motivo"><span className="iv2-msj-franco-de">\{TE_TOCA_COPY\.mensajeDeFranco\}<\/span>\{toca\.motivo\}<\/p>\}\s*<Link href=\{`\$\{URL_PREAPROBACION\}\?subir=1`\} className="inv-principal"/.test(vb19)) F("19a · el motivo no va como mensaje de Franco antes del botón");
      if (lineaCapacidad({ topeUF: 3300, aprobada: { banco: "Santander", vigenteHasta: "2027-01-15" } }) !== "Puedes comprar hasta UF 3.300, según tu preaprobación de Banco Santander, vigente hasta el 15 de enero." || lineaCapacidad({ topeUF: 3500, aprobada: null }) !== "Estimamos que puedes comprar hasta UF 3.500. Sujeto a evaluación del banco." || lineaCapacidad({ topeUF: null, aprobada: null }) !== null) F("19a · la línea de capacidad de la base no es la pedida");
      if (!/\{capacidad && \(\s*<p className="iv2-linea-chica iv2-base-capacidad" data-inv2="capacidad">/.test(vb19) || vb19.indexOf('data-inv2="capacidad"') > vb19.indexOf('data-inv2="te-toca-hoy"')) F("19a · la capacidad no va bajo el título de la base");
      const rpre = codigo("src/app/api/invierte-v2/preaprobacion/route.ts");
      if (!/const doc = new URL\(request\.url\)\.searchParams\.get\("ultima"\) === "1" \? pre\.otra \?\? pre\.doc : pre\.doc;/.test(rpre)) F("19a · «Ver lo que subí» no muestra la última subida cuando hay una aprobada vigente");

      // 19b · Sumar un depto que no alcanza: hasta 15 % sobre el tope y sin preaprobación aprobada, se suma igual; más, no (con el pie
      // que necesitaría y hasta tres parecidos que sí le alcanzan); con la preaprobación aprobada, el tope es firme.
      if (TOLERANCIA_SOBRE_TOPE19 !== 0.15 || rangoSumar19({ precioUF: 3000, topeUF: 3000, firme: false }) !== "alcanza" || rangoSumar19({ precioUF: 3450, topeUF: 3000, firme: false }) !== "poco_sobre" || rangoSumar19({ precioUF: 3460, topeUF: 3000, firme: false }) !== "fuera" || rangoSumar19({ precioUF: 3100, topeUF: 3000, firme: true }) !== "fuera") F("19b · la tolerancia de 15 % no es la pedida (o vale con la preaprobación aprobada)");
      if (SUMAR_COPY.pocoSobreLinea(3400, 3000) !== "Cuesta UF 3.400 y estimamos que puedes comprar hasta UF 3.000. La estimación no es exacta y el precio se negocia." || SUMAR_COPY.fueraLinea(4000, 3000, false) !== "Cuesta UF 4.000 y estimamos que puedes comprar hasta UF 3.000. Para comprarlo necesitarías un pie de UF 800 (el 20 % del precio)." || !/según tu preaprobación puedes comprar/.test(SUMAR_COPY.fueraLinea(4000, 3000, true))) F("19b · los textos de sumar fuera de rango no son los pedidos");
      const bs19 = codigo("src/lib/invierte-v2/base-servidor.ts");
      if (!/if \(!v\.alcanza && rangoSumar\(\{ precioUF: v\.datos\?\.precioUF \?\? Infinity, topeUF: v\.perfil\?\.topeUF \?\? 0, firme: v\.perfil\?\.topeFuente === "aprobada" \}\) !== "poco_sobre"\) return \{ ok: false, error: "fuera" \};/.test(bs19)) F("19b · el servidor deja sumar fuera de rango (o no deja sumar un poco sobre)");
      const sp19 = codigo("src/app/invierte/[avisoId]/sumar/page.tsx");
      if (!/\{rango === "poco_sobre" && <SumarDepto avisoId=\{depto\.avisoId\} etiqueta=\{S\.sumarloIgual\} origen="mapa" activos=\{activos\} variante="principal" \/>\}/.test(sp19) || !/const parecidos = rango === "fuera" \? await parecidosQueAlcanzan\(/.test(sp19) || !/className=\{rango === "fuera" && !parecidos\.length \? "inv-principal" : "iv2-secundario"\} data-inv2="volver-mapa"/.test(sp19)) F("19b · la pantalla no ofrece «Sumarlo igual», los parecidos o «Volver al mapa» como corresponde");
      const ps19 = codigo("src/lib/invierte-v2/perfil-servidor.ts");
      if (!/pedirAlternativas\(admin, \{ aviso: avisoId, modo: "cerca", tope: topeUF, excluir, cuantas: MAX_RECOMENDADOS \* 2 \}\)/.test(ps19) || !/filter\(\(r\) => recomendable\(lecturas\[r\.avisoId\]\)\)\.slice\(0, MAX_RECOMENDADOS\)/.test(ps19)) F("19b · los parecidos no salen de la misma función de alternativas, alrededor del depto, sin los graves y como mucho tres");
      // B4 · Lo que se suma así (origen «mapa») no cuenta para el cupo de tres recomendaciones: el cupo cuenta solo las de Franco.
      if (cupoUsado([{ origen: "franco", estado: "opcion" }, { origen: "mapa", estado: "elegido" }, { origen: "entrada", estado: "elegido" }] as never) !== 1) F("19b · un depto sumado desde el mapa cuenta para el cupo de recomendaciones");

      // 19c · Correcciones de pantalla: el PDF se ve dentro de la ventana (con «Abrir PDF» si no hay visor), «Subir otra» es el principal al
      // corregir, un solo enlace para volver en sumar, y el admin dice qué limita el tope.
      const pre19 = codigo("src/components/invierte-v2/Preaprobacion.tsx");
      if (!/esPdf && visorPdf \? \(src \? <iframe src=\{src\} title=\{titulo\} className="iv2-doc-pdf"/.test(pre19) || !/pdfViewerEnabled === true/.test(pre19) || /Es un PDF: se abre en una pestaña nueva/.test(pre19)) F("19c · el PDF no se ve dentro de la ventana (o falta el respaldo sin visor)");
      const pp19 = codigo("src/app/invierte/preaprobacion/page.tsx");
      if (!/\{pre\.estado === "por_corregir" \? \(\s*<div className="iv2-acciones">\s*<Link href=\{`\$\{URL_PREAPROBACION\}\?subir=1`\} className="inv-principal" data-inv2="subir-otra">\{E\.por_corregir\.boton\}<\/Link>\s*<Link href=\{URL_BASE\} className="iv2-secundario" data-inv2="volver-deptos">/.test(pp19)) F("19c · por corregir, «Subir otra» no es el principal (o «Volver a mis deptos» no es el secundario)");
      if (!/<MarcoInvierte volver=\{null\} pantalla="sumar"[^>]*miInversion>/.test(sp19.slice(sp19.indexOf("if (v.estado === \"listo\" && !v.alcanza)")))) F("19c · sumar fuera de alcance tiene dos enlaces para volver arriba");
      if (porQueTopeAdmin19({ topeFuente: "renta", pieUF: 700, topeSupuestos: { limita: "pie", creditoUF: 3800 } }, fmtUF) !== "lo limita su pie (UF 700); por su renta, el banco le prestaría hasta UF 3.800" || porQueTopeAdmin19({ topeFuente: "renta", pieUF: 1500, topeSupuestos: { limita: "credito", creditoUF: 3000 } }, fmtUF) !== "lo limita su renta (el banco le prestaría hasta UF 3.000)" || !/\{porQueTopeAdmin\(perfil, fmtUF\)\}/.test(codigo("src/app/admin/invierte-v2/[userId]/page.tsx"))) F("19c · el admin no dice qué limita el tope");

      // 19d · ⚠ ACTA (23-nov-2026, ficha y B4, decisión de Fabrizio): la lectura YA NO cita las cifras de la tarjeta: no las recibe y la red
      // las bota (§27g). Lo que sigue en pie: la síntesis primero (segunda si hay alerta), el estado para arrendar y que al releer la lectura
      // no se boten los números que ya pasaron (ahora, los de la publicación y nuestros datos).
      const num19 = ["88", "2"];
      if (reglaDescarte17("Cap rate de 5,7 %, pero la cocina es original.", num19) === null || reglaDescarte17("Te sobran $88.244 al mes.", num19) === null) F("19d · el saneado deja pasar una cifra de la tarjeta");
      const g19 = sanearLectura({ alerta: { nivel: "ninguna", motivo: null }, larga: [{ etiqueta: "Estado", texto: "Bien.", fuente: "fotos" }], corta: [{ texto: "Tiene 88 m² y está listo.", fuente: "datos" }, { texto: "Son 2 baños.", fuente: "datos" }, { texto: "C.", fuente: "datos" }], estado_arriendo: "listo" }, { numeros: num19 });
      if (!g19 || g19.estadoArriendo !== "listo" || g19.corta.length !== 3 || JSON.stringify(sanearLectura(g19)) !== JSON.stringify(g19)) F("19d · el estado para arrendar no queda, o al releer la lectura se botan los números que ya pasaron");
      if (ESQUEMA_LECTURA_FRANCO.required.join("|") !== "alerta|larga|corta|estado_arriendo|calle|numero|preguntas|arreglos" /* ⚠ ACTA (22-nov-2026, B3, §24l): y los arreglos */ /* ⚠ ACTA (20-nov-2026, etapa 3 A1): más la calle y el número (§20c); y las preguntas (22-nov-2026, B2, §23b) */ || ESQUEMA_LECTURA_FRANCO.properties.estado_arriendo.enum.join("|") !== "listo|arreglos_menores|remodelacion" || VERSION_LECTURA15 < 7 || MIN_ARRIENDOS19 !== 6) F("19d · falta el estado para arrendar en el esquema, la versión no subió o el mínimo de arriendos no es 6");
      // ⚠ ACTA (20-nov-2026, Fabrizio): la síntesis ya no «cruza un número» siempre: parte por lo que más pesa (§19e).
      if (!/La primera línea es la SÍNTESIS: una frase que dice qué significa este depto como inversión, a partir de lo que MÁS pesa en él/.test(INSTRUCCION_LECTURA_FRANCO) || !/Si la alerta no es «ninguna», la primera línea es esa alerta y la síntesis pasa a la segunda/.test(INSTRUCCION_LECTURA_FRANCO) /* ⚠ ACTA (23-nov-2026): sin «No los recalcules»: ya no recibe números de la tarjeta (§27g) */) F("19d · la instrucción no pide la síntesis primero (segunda con alerta)");
      const sv19 = codigo("src/lib/invierte-v2/lectura-franco-servidor.ts");
      // ⚠ ACTA (23-nov-2026, ficha): la lectura ya no recibe cap rate ni flujo (§27g); el conteo de arriendos de su tamaño queda para la marca gris.
      if (!/\.filter\(\(a\) => a\.superficie_m2 != null && Number\(a\.superficie_m2\) >= p\.m2 \* 0\.8 && Number\(a\.superficie_m2\) <= p\.m2 \* 1\.2\)/.test(sv19)) F("19d · el conteo de arriendos de su tamaño no es ±20 % en el radio del motor");
      const r19 = codigo("src/components/invierte-v2/ResultadoOpciones.tsx");
      // ⚠ ACTA (23-nov-2026, ficha): el cap rate del elegido va en las cuatro cifras (§27b); sobre la foto de cada alternativa, igual.
      if (!/<CuatroCifras variante="resultado" c=\{p\.cifrasEntrada/.test(r19) || !/etiqueta=\{o\.capRatePct != null \? `\$\{A\.capRate\} \$\{pctUno\(o\.capRatePct\)\}` : null\}/.test(r19)) F("19d · el cap rate no va como cuarto dato del elegido o sobre la foto de cada alternativa");
      if (!/const conCap = opciones\.map\(\(o\) => \(\{ \.\.\.o, capRatePct: capRatePct\(o\.arriendoCLP, o\.precioUF, m\.uf\) \}\)\);/.test(ps19)) F("19d · el cap rate del resultado no es el de la tarjeta del mapa");
    }

    // ── 19e · LA SÍNTESIS NO SUENA A PLANTILLA (20-nov-2026, Fabrizio: las cuatro partían con «Cap rate de X %», y dos tenían el mismo 7,1 %) ──
    {
      const I = INSTRUCCION_LECTURA_FRANCO;
      // ⚠ ACTA (23-nov-2026, Fabrizio): la síntesis sigue partiendo por lo que más pesa, sin plantilla, pero ya sin las cifras de la ficha (§27g).
      if (!/Empieza por lo que más pesa en este depto, sin una frase de partida fija/.test(I)) F("19e · la instrucción no deja que la síntesis parta por lo que más pesa, sin plantilla");
      // ⚠ ACTA (20-nov-2026, Fabrizio): la lectura depende SOLO del depto: el número que más dice por sí solo, sin comparar con otros.
      if (!/Sin las cifras de la ficha: si usas un número, que venga de la publicación o de nuestros datos y diga algo de este depto en particular\. No lo compares con otros deptos\./.test(I) || /otras opciones del resultado/.test(I)) F("19e · la instrucción deja usar las cifras de la ficha en la síntesis (o compara con otros deptos)");
      if (!/Si ningún número agrega algo a lo que se ve, la síntesis va sin número/.test(I)) F("19e · la instrucción obliga a poner un número en la síntesis");
      // Sin una lista de arranques ni ejemplos que la modelen: los ejemplos de antes partían con el número.
      if (/Ejemplos del tono|«Cap rate de 5,8 %|«Deja \$88 mil/.test(I)) F("19e · la instrucción vuelve a traer ejemplos de arranque (otra plantilla)");
      const ia19 = codigo("src/lib/invierte-v2/lectura-franco-ia.ts");
      const sv19e = codigo("src/lib/invierte-v2/lectura-franco-servidor.ts");
      // La lectura se guarda una vez por depto y la ven todos: no recibe nada del resultado de quien la pide.
      if (/capRatesOtras|OTRAS OPCIONES DEL RESULTADO|capRatesDeSuResultado/.test(ia19 + sv19e) || /lecturaDe\(admin[^;]*user\.id/.test(codigo("src/app/api/invierte-v2/lectura/route.ts") + codigo("src/app/api/invierte-v2/firma/route.ts"))) F("19e · la lectura depende del resultado de quien la pide (se guarda por depto y la ven todos)");
      if (VERSION_LECTURA15 < 10) F("19e · la versión no subió: las lecturas que comparaban con otros deptos no se rehacen");
      // ⚠ ACTA (20-nov-2026): con maxLength 120 en el esquema la API cortaba la frase; el esquema queda holgado (200) y el código exige el
      // largo (120) y el punto final, y rehace la lectura si falta.
      const ok19 = { alerta: { nivel: "ninguna" as const, motivo: null }, larga: [], corta: ["A.", "B.", "C."] };
      if (problemaCorta18({ ...ok19, corta: ["A.", "B.", "piden inversión antes de que te sobren $75.060"] }) === null || problemaCorta18(ok19) !== null) F("19e · una línea sin punto final (cortada) pasa como válida");
      if (!/No nombres «la tarjeta» ni «el informe»/.test(INSTRUCCION_LECTURA_FRANCO)) F("19e · la instrucción deja nombrar «la tarjeta»");
    }

    // ── 20 · ETAPA 3, PARTE A1: LA TARJETA DE LA BASE Y LA CALLE (20-nov-2026, láminas 3.3-base y 3.3-base-pc, y su LEEME) ──
    {
      // 20a · El título: calle y metro cercano, SIN número; sin calle, el metro; sin metro cerca, el sector (la comuna).
      const m = (metros: number) => ({ estacion: "Ñuñoa", metros });
      if (tituloDepto({ calle: "Dublé Almeyda", metro: m(400), comuna: "Ñuñoa" }) !== "Dublé Almeyda · Metro Ñuñoa") F("20a · el título no es «calle · Metro estación»");
      if (tituloDepto({ calle: null, metro: m(400), comuna: "Ñuñoa" }) !== "Metro Ñuñoa") F("20a · sin calle, el título no es el metro");
      if (tituloDepto({ calle: null, metro: m(DIST_METRO_TITULO + 300), comuna: "Macul" }) !== "Macul") F("20a · sin calle y con el metro lejos, el título no es el sector");
      if (tituloDepto({ calle: "Serrano", metro: m(DIST_METRO_TITULO + 300), comuna: "Santiago" }) !== "Serrano") F("20a · con el metro lejos, el título no se queda solo con la calle");
      if (/\d/.test(tituloDepto({ calle: "Av. Irarrázaval 2400, depto 304", metro: m(300), comuna: "Ñuñoa" }))) F("20a · el título lleva número");
      // 20b · La dirección sucia: lo que no es una calle confiable no entra al título.
      const casos: [string, string | null, string | null][] = [
        ["Serrano Sin número", "Santiago", "Serrano"], ["SANTIAGO CENTRO 0", "Santiago Centro", null], ["ANTIGUO AMUNATEGUI REMODELADO 0", "Santiago", null],
        ["DUBLE ALMEYDA 1234", "Ñuñoa", "Duble Almeyda"], ["Av. Irarrázaval 2400, depto 304", "Ñuñoa", "Av. Irarrázaval"], ["Ñuñoa", "Ñuñoa", null],
      ];
      for (const [x, c, esp] of casos) if (limpiarCalle(x, c) !== esp) F(`20b · limpiarCalle(${JSON.stringify(x)}) = ${JSON.stringify(limpiarCalle(x, c))}, se esperaba ${JSON.stringify(esp)}`);
      if (limpiarNumero("1234") !== "1234" || limpiarNumero("s/n") !== null || limpiarNumero("0") !== null) F("20b · el número no sale solo cuando es limpio");
      // 20c · La lectura trae la calle y el número (internos), con la misma limpieza; sin calle, sin número.
      const base20 = { alerta: { nivel: "ninguna", motivo: null }, larga: [], corta: ["Una.", "Dos.", "Tres."], estado_arriendo: "listo" };
      const l20 = sanearLectura({ ...base20, calle: "DUBLE ALMEYDA 1234", numero: "1234" });
      if (l20?.calle !== "Duble Almeyda" || l20?.numero !== "1234") F("20c · la lectura no guarda la calle limpia y su número");
      const l20b = sanearLectura({ ...base20, calle: "ANTIGUO AMUNATEGUI REMODELADO 0", numero: "1234" });
      if (l20b?.calle !== null || l20b?.numero !== null) F("20c · una calle que no es confiable (o su número) queda en la lectura");
      const req20 = (ESQUEMA_LECTURA_FRANCO as unknown as { required: string[] }).required;
      if (!req20.includes("calle") || !req20.includes("numero")) F("20c · el esquema no pide la calle y el número");
      if (!/5\. calle y numero \(internos, no se muestran en la lectura; sirven para nombrar el depto\)/.test(INSTRUCCION_LECTURA_FRANCO) || !/Nunca los deduzcas de la ubicación, del metro ni de las fotos/.test(INSTRUCCION_LECTURA_FRANCO)) F("20c · la instrucción no pide la calle de la publicación sin deducirla");
      if (VERSION_LECTURA15 < 11) F("20c · la versión no subió: las lecturas sin calle no se rehacen");
      const ia20 = codigo("src/lib/invierte-v2/lectura-franco-ia.ts"), sv20 = codigo("src/lib/invierte-v2/lectura-franco-servidor.ts");
      if (!/JSON\.stringify\(\{ titulo: e\.titulo, descripcion: e\.descripcion, direccion: e\.direccion \?\? null \}/.test(ia20) || !/select\("fotos, descripcion, direccion, leido_at"\)/.test(sv20) || !/direccion: \(d\.direccion as string \| null\) \?\? null/.test(sv20)) F("20c · la lectura no recibe la dirección de la publicación");
      // 20d · La tarjeta de «Tus deptos», dibujada: de dónde salió, el título con la calle de la lectura, la síntesis, los tres datos y el estado.
      const lec20 = { alerta: { nivel: "ninguna" as const, motivo: null }, larga: [], corta: ["Cocina y baños renovados: se arrienda tal como está.", "Dos.", "Tres."], calle: "Dublé Almeyda" };
      const ficha20 = { titulo: "Metro Ñuñoa", metro: m(400), comuna: "Ñuñoa", fotos: 0, capRatePct: 4.7, lectura: lec20, cifras: { publicadoUF: 3250, arriendoCLP: 520000, capRatePct: 4.7, flujoCLP: -85000, pocosComparables: false } };
      const datos20 = { comuna: "Ñuñoa", dormitorios: 2, banos: 2, m2: 58, precioUF: 3250, veredicto: "COMPRAR", score: 78, flujoCLP: -85000 };
      const h20 = renderToStaticMarkup(createElement(TarjetaBase, { avisoId: "x", datos: datos20, ficha: ficha20, alcanza: true, estado: { chip: BASE_COPY.francoEnEso, tono: "gris", nivel: "partiendo", linea: BASE_COPY.confirmandoLinea } }));
      const t20 = h20.replace(/<[^>]+>/g, "|");
      // ⚠ ACTA (23-nov-2026, rediseño, lámina 3.3): sale la etiqueta «El que elegiste / Te lo recomendamos» y el título pasa a ser la
      // dirección (sin número si no está confirmada), con el metro en la línea de abajo.
      if (/Te lo recomendamos|El que elegiste/.test(t20)) F("20d · la tarjeta sigue diciendo de dónde salió (la lámina 3.3 la saca)");
      if (!t20.includes("|Dublé Almeyda|") || !/\|Metro Ñuñoa · Ñuñoa · 2D2B · 58\sm²\|/.test(t20)) F("20d · el título de la tarjeta no es la calle que leyó la lectura, con el metro debajo");
      if (!t20.includes("|Cocina y baños renovados: se arrienda tal como está.|")) F("20d · la tarjeta no muestra la síntesis de «Lo que ve Franco»");
      // ⚠ ACTA (23-nov-2026, ficha): las cuatro cifras, con la cuarta en su etiqueta y el número solo (§27a).
      if (!t20.includes("|UF\u00a03.250|") || !t20.includes("|4,7\u00a0%|") || !t20.includes("|Pones al mes|") || !t20.includes("|$85.000|")) F("20d · la tarjeta no muestra precio, cap rate y al mes");
      if (!t20.includes(`|${BASE_COPY.francoEnEso}|`) || !t20.includes(`|${BASE_COPY.confirmandoLinea}|`)) F("20d · la tarjeta no dice su estado con su línea");
      if (/<(div|section|p|ul|li)\b/.test(h20)) F("20d · la tarjeta trae bloques que un botón no admite (debe ir en span)");
      const o20 = renderToStaticMarkup(createElement(TarjetaOtra, { avisoId: "y", datos: datos20, ficha: ficha20, acciones: null })).replace(/<[^>]+>/g, "|");
      if (!o20.includes("|Dublé Almeyda · Metro Ñuñoa|") || !o20.includes("|UF 3.250 · Rinde al año (bruto) 4,7 % · ✓ Comprar · 78|") /* acta 15-dic-2026: «Cap rate» pasa a «Rinde al año (bruto)» */ || !o20.includes("|Cocina y baños renovados: se arrienda tal como está.|")) F("20d · la otra opción no lleva lo mismo en chico (título, resumen con cap rate, una línea de Franco)");
      // 20e · Cableado: la base lee la ficha de cada tarjeta y la dibuja una por fila.
      const bs20 = codigo("src/lib/invierte-v2/base-servidor.ts"), vb20 = codigo("src/components/invierte-v2/VistaBase.tsx");
      if (!/const fichas = await fichasDe\(admin, todos\.map\(\(d\) => d\.avisoId\)/.test(bs20) || !/for \(const d of todos\) d\.ficha = fichas\[d\.avisoId\] \?\? null;/.test(bs20)) F("20e · la base no lee la ficha de sus tarjetas"); /* ⚠ ACTA (23-nov-2026, ficha): sin cap rate encima: las cuatro cifras ya vienen de la ficha (§27b) */ /* ⚠ ACTA (21-nov-2026, B1): con el cap rate del análisis rehecho encima */
      if (!/<TarjetaBase avisoId=\{d\.avisoId\} datos=\{d\.datos\} ficha=\{d\.ficha\} numeroConfirmado=\{d\.numeroConfirmado\}/.test(vb20) || !/<TarjetaOtra avisoId=\{o\.avisoId\} datos=\{o\.datos\} ficha=\{o\.ficha\}/.test(vb20)) F("20e · la base no dibuja la tarjeta nueva");
      const css20 = leer("src/components/invierte-v2/invierte-v2.css");
      const pc20 = css20.slice(css20.indexOf("/* LA TARJETA DE UN DEPTO EN LA BASE (etapa 3"));
      if (!/@media \(min-width: 1024px\) \{\n  \.iv2-deptos \{ display: flex; flex-direction: column; gap: 14px; \}/.test(pc20)) F("20e · en el PC las tarjetas no van una por fila");
      if (!/\.iv2-td-principal \{ flex: 1; display: grid; grid-template-columns: 170px minmax\(0, 1fr\);/.test(pc20)) F("20e · en el PC la foto no va a la izquierda");
    }

    // ── 21 · ETAPA 3, PARTES A2 Y A3: EL TÍTULO EN EL RESULTADO Y LA PANTALLA DE SUMAR (20-nov-2026, láminas 3.2-resultado y 3.x-sumar-sobre-el-rango) ──
    {
      // 21a · El resultado: cada tarjeta lleva el título calle·metro (con la calle de la lectura) y, debajo, comuna y programa.
      const t21 = renderToStaticMarkup(createElement(TituloCalle, { avisoId: "x", metro: { estacion: "Ñuñoa", metros: 300 }, comuna: "Ñuñoa", inicial: { alerta: { nivel: "ninguna", motivo: null }, larga: [], corta: ["a"], calle: "Dublé Almeyda" } }));
      if (t21 !== "Dublé Almeyda · Metro Ñuñoa") F(`21a · el título del resultado no es calle · metro (${t21})`);
      const ro21 = codigo("src/components/invierte-v2/ResultadoOpciones.tsx");
      if (!/<span className="iv2-res-nombre" id="iv2-ele-t" data-inv2="titulo-depto"><TituloCalle avisoId=\{entrada\.avisoId\} metro=\{entrada\.metro\} comuna=\{entrada\.comuna\} inicial=\{p\.lecturas\[entrada\.avisoId\] \?\? null\} \/><\/span><span className="iv2-res-programa">\{nombreDepto\(entrada\)\}<\/span>/.test(ro21)) F("21a · el elegido del resultado no lleva el título calle·metro con su programa debajo");
      if (!/<span className="iv2-res-alt-nombre" data-inv2="titulo-depto"><TituloCalle avisoId=\{o\.avisoId\} metro=\{o\.metro\} comuna=\{o\.comuna\} inicial=\{p\.lecturas\[o\.avisoId\] \?\? null\} \/><\/span><span className="iv2-res-programa">\{nombreDepto\(o\)\}<\/span>/.test(ro21)) F("21a · las alternativas del resultado no llevan el título calle·metro con su programa debajo");
      if (!ro21.includes("${Math.round(o.m2)} m²")) F("21a · «62 m²» se puede partir en dos renglones en el resultado");
      const css21 = leer("src/components/invierte-v2/invierte-v2.css");
      if (!/\.iv2-res-fila:has\(\.iv2-res-nombre-bloque\) \{ align-items: flex-start; \}/.test(css21)) F("21a · el chip del resultado no queda arriba a la derecha del título");
      // 21b · Sumar sobre el rango: el depto en su tarjeta con foto y título, la explicación en el recuadro azul, y los parecidos con foto,
      // título, programa y precio, cap rate y veredicto, y «Sumar» como botón gris chico.
      const su21 = codigo("src/app/invierte/[avisoId]/sumar/page.tsx");
      if (!/const fichas = await fichasDe\(createServiceClient\(\), \[depto\.avisoId, \.\.\.parecidos\.map\(\(o\) => o\.avisoId\)\]/.test(su21)) F("21b · la pantalla de sumar no lee la ficha del depto y de sus parecidos");
      if (!/<FotoPortada avisoId=\{depto\.avisoId\} n=\{fd\?\.fotos \?\? 0\} clase="iv2-sumar-depto-foto" lupa titulo=\{fd\?\.titulo \?\? null\} \/>/.test(su21) || !/data-inv2="titulo-depto">\{fd\?\.titulo \?\? depto\.linea\}<\/p>/.test(su21)) F("21b · el depto de sumar no va en su tarjeta con foto y título calle·metro");
      if (!/<p className="iv2-sumar-ex" data-inv2=\{rango === "poco_sobre" \? "poco-sobre" : "fuera-de-rango"\}>/.test(su21) || !/\.iv2-sumar-ex \{[^}]*background: var\(--franco-elevated, #EEF2F8\)/.test(css21)) F("21b · la explicación de sumar no va en el recuadro azul");
      // ⚠ ACTA (09-dic-2026, punto 8): el parecido dice «Rinde X al año», no «Cap rate X».
      if (!/<FotoPortada avisoId=\{o\.avisoId\} n=\{fichas\[o\.avisoId\]\?\.fotos \?\? 0\} clase="iv2-sumar-parecido-foto" lupa titulo=\{fichas\[o\.avisoId\]\?\.titulo \?\? null\} \/>/.test(su21) || !/`Rinde \$\{pctUno\(fichas\[o\.avisoId\]!\.capRatePct!\)\} al año`/.test(su21) || !/variante="secundario" \/>/.test(su21)) F("21b · los parecidos de sumar no llevan foto, cap rate y «Sumar» gris");
      if (!/lineaDepto\(\{ dormitorios: o\.dormitorios, banos: o\.banos, m2: o\.m2 \}\), `UF \$\{fmtUF\(o\.precioUF\)\}`/.test(su21)) F("21b · el programa del parecido no va sin la comuna y con su precio");
      if (!/variante === "secundario" \? "iv2-secundario iv2-sumar-chico"/.test(codigo("src/components/invierte-v2/SumarDepto.tsx")) || !/\[data-theme="light"\] \.iv2-secundario\.iv2-sumar-chico \{ background: #F4F4F6;/.test(css21)) F("21b · «Sumar» del parecido no es el botón gris chico");
    }

    // ── 22 · ETAPA 3, B1: LA ETAPA DE CADA DEPTO, LA UBICACIÓN CONFIRMADA Y LA PÁGINA DEL DEPTO (21-nov-2026, láminas 4.1 y 4.2) ──
    {
      // 22a · Un elegido sin etapa guardada está confirmando; las opciones no tienen página.
      if (etapaDe({ estado: "elegido", etapa: null }) !== "confirmando" || etapaDe({ estado: "opcion", etapa: null }) !== null || etapaDe({ estado: "elegido", etapa: "listo" }) !== "listo") F("22a · la etapa de un depto no se lee bien (un elegido sin etapa está confirmando)");
      // 22b · Pasa de confirmando solo con acuerdo Y la ubicación confirmada con su análisis rehecho; Comprar, o Ajusta supuestos con precio a Comprar.
      const C = { veredicto: "COMPRAR", precioComprarUF: null }, A = { veredicto: "AJUSTA SUPUESTOS", precioComprarUF: 2900 }, A0 = { veredicto: "AJUSTA SUPUESTOS", precioComprarUF: null }, B0 = { veredicto: "BUSCAR OTRA", precioComprarUF: null };
      if (etapaSiguiente({ acuerdo: "con_acuerdo", ubicacion: null, preaprobacion: "aprobada" }) !== null) F("22b · sin la ubicación confirmada el depto deja de estar confirmando");
      if (etapaSiguiente({ acuerdo: "pendiente", ubicacion: C, preaprobacion: "aprobada" }) !== null) F("22b · sin acuerdo el depto deja de estar confirmando");
      if (etapaSiguiente({ acuerdo: "con_acuerdo", ubicacion: C, preaprobacion: "aprobada" })?.etapa !== "listo") F("22b · con acuerdo, ubicación en Comprar y preaprobación aprobada, no queda listo");
      if (etapaSiguiente({ acuerdo: "con_acuerdo", ubicacion: C, preaprobacion: "subir" })?.etapa !== "sin_preaprobacion") F("22b · sin preaprobación queda listo");
      if (etapaSiguiente({ acuerdo: "con_acuerdo", ubicacion: A, preaprobacion: "sin_credito" })?.etapa !== "listo") F("22b · un Ajusta supuestos con precio al que vuelve a Comprar no queda listo");
      const d0 = etapaSiguiente({ acuerdo: "con_acuerdo", ubicacion: A0, preaprobacion: "aprobada" }), d1 = etapaSiguiente({ acuerdo: "con_acuerdo", ubicacion: B0, preaprobacion: "aprobada" });
      if (d0?.etapa !== "no_avanza" || d0?.motivo !== "dejo_de_convenir" || d1?.motivo !== "dejo_de_convenir") F("22b · un depto que dejó de convenir con la ubicación confirmada no va a «no avanza, dejó de convenir»");
      const s0 = etapaSiguiente({ acuerdo: "sin_acuerdo", ubicacion: null, preaprobacion: "aprobada" });
      if (s0?.etapa !== "no_avanza" || s0?.motivo !== "sin_acuerdo") F("22b · sin acuerdo no va a «no avanza, sin acuerdo»");
      if (!ubicacionConviene(A) || ubicacionConviene(A0) || ubicacionConviene(B0)) F("22b · la regla de lo que conviene con la ubicación confirmada cambió");
      if (etapaConPreaprobacion("sin_preaprobacion", "aprobada") !== "listo" || etapaConPreaprobacion("listo", "por_corregir") !== "sin_preaprobacion" || etapaConPreaprobacion("confirmando", "aprobada") !== "confirmando") F("22b · la preaprobación no mueve bien a los que esperaban");
      // 22c · La base lo impone también (el trigger de la migración de la etapa 3, con su revoke).
      const mig22 = leer("supabase/migrations/20261128_invierte_etapa3.sql");
      if (!/if new\.etapa = 'listo' and not exists \(\s*select 1 from public\.inv_ubicaciones u/.test(mig22) || !/if new\.etapa = 'no_sigo' and old\.etapa in \('en_firme','promesa','escritura','inscrito'\)/.test(mig22) || !/revoke execute on function public\.inv_deptos_transicion\(\) from public, anon, authenticated;/.test(mig22) || /muy_lejos/.test(mig22.replace(/--.*$/gm, ""))) F("22c · la migración de la etapa 3 no impone listo, no_sigo o el revoke (o volvió muy_lejos)");
      // 22d · Una sola fuente de números: con ubicación confirmada, los del análisis rehecho (y la lectura y la base los usan).
      const u22 = { avisoId: "x", direccion: "Serrano", numero: "1", lat: -33.4, lng: -70.6, distanciaM: 0, precioComprarUF: null, cargadaAt: "x", analisis: { veredicto: "BUSCAR OTRA", score: 40, flujoCLP: -90000, arriendoCLP: 400000, capRatePct: 3.1, precioUF: 3000, radio: 750, n: 9 } };
      const n22 = numerosDe({ precioUF: 3000, veredicto: "COMPRAR", score: 80, flujoCLP: 50000 }, u22);
      if (n22.veredicto !== "BUSCAR OTRA" || n22.flujoCLP !== -90000 || n22.precioUF !== 3000 || numerosDe({ veredicto: "COMPRAR" }, null).veredicto !== "COMPRAR") F("22d · con la ubicación confirmada no mandan los números del análisis rehecho");
      if (!/for \(const d of todos\) d\.datos = numerosDe\(d\.datos, ubic\[d\.avisoId\]\);/.test(codigo("src/lib/invierte-v2/base-servidor.ts"))) F("22d · la base no usa los números del análisis rehecho");
      if (!/admin\.from\("inv_ubicaciones"\)\.select\("lat, lng, analisis"\)/.test(codigo("src/lib/invierte-v2/lectura-franco-servidor.ts")) || !/await admin\.from\("lecturas_franco"\)\.delete\(\)\.eq\("aviso_id", avisoId\);/.test(codigo("src/lib/invierte-v2/depto-servidor.ts"))) F("22d · la lectura no se rehace con los números de la ubicación confirmada");
      // 22e · El análisis se rehace cuando cambia el precio, la versión del motor o pasa una semana.
      const ah = new Date("2026-11-21T12:00:00Z");
      // ⚠ ACTA (02-dic-2026, decisión de Fabrizio: el precio se compara en la moneda del aviso) · el precio del análisis y el de hoy
      // van en pesos contra pesos (UF contra UF), no en UF con 0,5 de tolerancia: un aviso en pesos con el mismo precio se rehacía cada
      // vez que la noche lo reevaluaba con la UF de otro día. Sin el precio publicado en el análisis, se rehace (una vez); sin el de hoy,
      // no se decide por precio. La regla del motor y la de la semana siguen.
      const base22 = { analisis: { precioPublicado: 120000000, monedaPublicada: "CLP" }, analisis_motor_version: VERSION_EVALUACION22, analisis_at: "2026-11-20T12:00:00Z" };
      const hoy22 = (precio_publicado: number | string | null, moneda_publicada: string | null = "CLP") => ({ precio_publicado, moneda_publicada });
      if (reanalisisVencido(base22, hoy22(120000000), ah) || reanalisisVencido(base22, hoy22("120000000"), ah)) F("22e · el análisis se rehace con el mismo precio en pesos (la UF de otro día)");
      if (!reanalisisVencido(base22, hoy22(118000000), ah)) F("22e · el análisis no se rehace cuando cambia el precio publicado");
      if (!reanalisisVencido(base22, hoy22(3000, "UF"), ah)) F("22e · el análisis no se rehace cuando el aviso cambia de moneda");
      if (!reanalisisVencido({ ...base22, analisis: { precioPublicado: null, monedaPublicada: null } }, hoy22(120000000), ah) || !reanalisisVencido({ ...base22, analisis: null }, hoy22(120000000), ah)) F("22e · un análisis sin el precio publicado no se rehace");
      if (reanalisisVencido(base22, null, ah) || reanalisisVencido(base22, hoy22(null, null), ah)) F("22e · sin el precio de hoy se rehace igual (no hay con qué comparar)");
      if (!reanalisisVencido({ ...base22, analisis_motor_version: "otra" }, hoy22(120000000), ah) || !reanalisisVencido({ ...base22, analisis_at: "2026-11-13T12:00:00Z" }, hoy22(120000000), ah)) F("22e · el análisis rehecho no se rehace con el motor o la semana");
      // ⚠ ACTA (03-dic-2026, tier AVISOS §5c) · el análisis guarda además el precio en UF del día del listado y la mañana lo compara: un
      // depto publicado en UF (guardado en pesos con la UF de cada día) ya no se rehace todas las mañanas.
      const baseUF22 = { ...base22, analisis: { precioPublicado: 41453670, monedaPublicada: "CLP", precioPublicadoUF: 1000 } };
      if (reanalisisVencido(baseUF22, { precio_publicado: 41460560, moneda_publicada: "CLP", precio_publicado_uf: 1000 }, ah)) F("22e · un depto publicado en UF se rehace porque la UF del día movió sus pesos");
      if (!reanalisisVencido(baseUF22, { precio_publicado: 37314504, moneda_publicada: "CLP", precio_publicado_uf: 900 }, ah)) F("22e · un depto publicado en UF que bajó de precio no se rehace");
      const ds = codigo("src/lib/invierte-v2/depto-servidor.ts");
      if (!/admin\.from\("avisos_evaluados"\)\.select\("aviso_id, precio_publicado, moneda_publicada, precio_publicado_uf"\)/.test(ds) || !/precioPublicado: fila\.precio_publicado \?\? null, monedaPublicada: fila\.moneda_publicada \?\? null, precioPublicadoUF: fila\.precio_publicado_uf \?\? null,/.test(ds)) F("22e · la mañana no compara con el precio publicado de la noche, o el análisis no lo guarda");
      if (!/const reanalisis = await reanalizarVencidas\(admin, ahora\)/.test(codigo("src/app/api/cron/invierte-vigilar/route.ts"))) F("22e · la vigilancia de la mañana no rehace los análisis vencidos");
      // 22f · La ubicación que carga el admin: calle y punto dentro de Gran Santiago.
      if (validarUbicacion({ direccion: "Serrano", numero: "120", lat: -33.45, lng: -70.65 }).ok !== true || validarUbicacion({ direccion: "S", lat: -33.45, lng: -70.65 }).ok || validarUbicacion({ direccion: "Serrano", lat: -30, lng: -70.65 }).ok) F("22f · la ubicación confirmada no se valida (calle y punto en Gran Santiago)");
      // 22g · La entrada: la misma regla del botón en el contacto, la firma y sumar.
      const sv22 = codigo("src/lib/invierte-v2/servidor.ts");
      if (!/export async function deptoDeEntrada[\s\S]{0,300}puedeInvertir\(\{ condicion: aviso\.condicion, veredicto: aviso\.veredicto, negociable: aviso\.negociable \}\)/.test(sv22) || (sv22.match(/= await deptoDeEntrada\(admin, pedido\.avisoId\);/g) ?? []).length !== 2 || !/await deptoDeEntrada\(createServiceClient\(\)/.test(codigo("src/lib/invierte-v2/paginas.ts")) || !/if \(!puedeInvertir\(\{ condicion: ent\.fila\.condicion \?\? "usado", veredicto: ent\.veredicto, negociable: ent\.negociable \}\)\) return \{ estado: "depto"/.test(codigo("src/lib/invierte-v2/base-servidor.ts"))) F("22g · el contacto, la firma o sumar dejan entrar un depto que el botón no ofrece");
      // 22h · La base: la tarjeta abre la página del depto y su estado sale de la etapa.
      if (urlDepto("abc") !== "/invierte/depto/abc") F("22h · la página del depto cambió de dirección");
      if (estadoEnBase("listo", "aprobada", null).chip !== "Te toca a ti" || estadoEnBase("confirmando", "subir", null).titulo !== "Confirmando el depto" || estadoEnBase("confirmando", "subir", null).linea !== "Con quien lo vende" || estadoEnBase("no_avanza", "subir", "dejo_de_convenir").linea !== "Al confirmar dónde está, dejó de convenir") F("22h · la línea de estado de la tarjeta de la base no sale de la etapa");
      if (!/const estado = estadoEnBase\(d\.etapa, base\.preaprobacion, d\.noAvanzaMotivo, d\.oferta, undefined, d\.pausaAcuerdo === true\);/.test(codigo("src/components/invierte-v2/VistaBase.tsx")) || !/estado=\{estado\} camino=\{caminoDepto\(d\.etapa, d\.oferta, d\.pausaAcuerdo === true\)\} \/>/.test(codigo("src/components/invierte-v2/VistaBase.tsx"))) /* ⚠ ACTA (25-nov-2026, Fabrizio): con un acuerdo en otro depto, en pausa. */ F("22h · la base no dibuja el estado de cada depto (con su oferta)");
      // 22i · «Lo que sigue»: a lo más un botón, rojo solo cuando le toca a la persona; la página entera cambia en «no avanza».
      const ls = (e: Parameters<typeof loQueSigue>[0], pr: Parameters<typeof loQueSigue>[1]) => loQueSigue(e, pr, "/invierte/preaprobacion");
      if (ls("confirmando", "subir")?.boton !== null || ls("sin_preaprobacion", "en_revision")?.boton !== null || ls("sin_preaprobacion", "subir")?.boton?.href !== "/invierte/preaprobacion" || ls("no_avanza", "subir") !== null) F("22i · «Lo que sigue» pone un botón cuando no le toca a la persona (o no lo pone cuando sí)");
      const P22 = (etapa: string, o: Record<string, unknown> = {}) => ({ avisoId: "x", etapa, noAvanzaMotivo: null, datos: { comuna: "Ñuñoa", dormitorios: 2, banos: 2, m2: 58, precioUF: 3090, veredicto: "COMPRAR", score: 81 }, ficha: null, tituloConNumero: "Serrano 120 · Metro Ñuñoa", direccion: null, ubicacion: null, cambios: ["Bajó UF 80 el 12 nov"], cambiosFilas: [{ icono: "↓", t: "Bajó UF 80", s: "12 nov · de UF 3.170 a UF 3.090" }], preaprobacion: "subir", whatsapp: "+56912345678", alternativa: null, activos: [], preguntas: [], documentos: [], ...o });
      const h22 = renderToStaticMarkup(createElement(VistaDepto, { p: P22("confirmando") as never })).replace(/<[^>]+>/g, "|");
      // ⚠ ACTA (09-dic-2026, punto 6): el rótulo del mapa del depto es «Ubicación aproximada» (texto aprobado), sin «según la publicación».
      if (!h22.includes("|Serrano 120 · Metro Ñuñoa|") || !h22.includes("|Franco está confirmando este depto con quien lo vende|") || !h22.includes("|Bajó UF 80|") || !h22.includes("|12 nov · de UF 3.170 a UF 3.090|") || !h22.includes("|Ubicación aproximada|")) F("22i · la página del depto en confirmando no dice su título, «Lo que sigue», los cambios (en filas, rediseño del 23-nov) o la ubicación aproximada");
      const h22c = renderToStaticMarkup(createElement(VistaDepto, { p: P22("listo", { ubicacion: u22, preaprobacion: "aprobada" }) as never }));
      if (/Ubicación aproximada/.test(h22c) || /class="inv-principal"/.test(h22c)) F("22i · con la ubicación confirmada sigue diciendo «aproximada», o listo trae un botón rojo antes de la oferta (B3)");
      const h22n = renderToStaticMarkup(createElement(VistaDepto, { p: P22("no_avanza", { noAvanzaMotivo: "dejo_de_convenir" }) as never })).replace(/<[^>]+>/g, "|");
      if (!h22n.includes("|No pudimos avanzar con este depto|") || !h22n.includes("dejó de convenir") || /Franco está confirmando este depto/.test(h22n)) F("22i · «no avanza» no cambia la página entera o no dice que dejó de convenir");
      const wa = renderToStaticMarkup(createElement(VistaDepto, { p: P22("confirmando") as never }));
      if (!wa.includes(encodeURIComponent("Hola, tengo una pregunta sobre Serrano 120 · Metro Ñuñoa."))) F("22i · «Pregúntale a Franco» no abre WhatsApp con el depto ya escrito");
      // 22j · El admin: acuerdo y ubicación (con el análisis rehecho) por la ruta del admin; la IA no mueve etapas.
      const ra22 = codigo("src/app/api/admin/invierte-v2/route.ts");
      if (!/if \(accion === "acuerdo"\)[\s\S]{0,400}registrarAcuerdo\(createAdminServiceClient\(\), \{ id: adminUser\.id/.test(ra22) || !/if \(accion === "ubicacion"\)[\s\S]{0,400}confirmarUbicacion\(createAdminServiceClient\(\), \{ id: adminUser\.id/.test(ra22) || !/if \(doc\?\.user_id\) await ajustarPorPreaprobacion\(/.test(ra22)) F("22j · el admin no registra el acuerdo, la ubicación o no ajusta los deptos al aprobar la preaprobación");
    }

    // ── 23 · ETAPA 3, B2 Y EL AJUSTE DE B1: LO QUE FRANCO AVERIGUÓ, LOS DOCUMENTOS Y LA LÍNEA DE UBICACIÓN (22-nov-2026, Fabrizio) ──
    {
      // 23a · La línea de la ubicación confirmada: solo si cambia el veredicto o lo que deja al mes cambia más que el umbral de los
      // indicadores ($20.000); el texto no habla de la publicación.
      const c0 = { veredicto: "COMPRAR", flujoCLP: 188927 };
      if (cambioDeUbicacionRelevante(c0, { veredicto: "COMPRAR", flujoCLP: 179431 })) F("23a · una diferencia menor por los datos del día deja línea");
      if (!cambioDeUbicacionRelevante(c0, { veredicto: "COMPRAR", flujoCLP: 160000 }) || !cambioDeUbicacionRelevante(c0, { veredicto: "AJUSTA SUPUESTOS", flujoCLP: 188000 })) F("23a · un cambio sobre el umbral o de veredicto no deja línea");
      if (cambioDeUbicacionRelevante(null, c0)) F("23a · sin cálculo previo deja línea");
      const l23 = lineaCambio({ tipo: "ubicacion" as never, antes: {}, despues: { flujoCLP: 179431 } }, "2026-11-22"), l23n = lineaCambio({ tipo: "ubicacion" as never, antes: {}, despues: { flujoCLP: -45000 } }, "2026-11-22");
      // ⚠ ACTA 15-dic-2026 (paso 6 del recorrido, puntos 1, 2 y 3): «te sobran» / «pones» en vez de «deja» / «pide», a miles.
      if (l23 !== "Con la ubicación confirmada, el cálculo cambió: ahora te sobran $179.000 al mes." || l23n !== "Con la ubicación confirmada, el cálculo cambió: ahora pones $45.000 al mes.") F(`23a · el texto de la línea de ubicación cambió (${l23})`);
      const ds23 = codigo("src/lib/invierte-v2/depto-servidor.ts");
      if (!/const cambio = cambioDeUbicacionRelevante\(noche \? \{/.test(ds23) || !/const cambio = cambioDeUbicacionRelevante\(antes, r\.analisis\);/.test(ds23) || /\)\) >= 5000/.test(ds23)) F("23a · al confirmar o en la mañana no se usa el umbral de los indicadores");
      // 23b · Las preguntas de la lectura: de una a cuatro, cada una UNA pregunta «¿…?», sin precio ni fotos; en el esquema y la versión.
      const q23 = limpiarPreguntas(["¿Incluye estacionamiento?", "¿Cuánto cuesta? UF 2.700", "Pide fotos del baño", "¿Hay fotos del baño?", "¿Incluye estacionamiento?", "¿Cuánto son los gastos comunes?", "¿Tiene bodega?", "¿Hay ascensor?", "¿De qué año es?"]);
      if (q23.join("|") !== "¿Incluye estacionamiento?|¿Cuánto son los gastos comunes?|¿Tiene bodega?|¿Hay ascensor?" || MAX_PREGUNTAS !== 4) F(`23b · las preguntas de la lectura no se limpian bien (${q23.join("|")})`);
      if (!(ESQUEMA_LECTURA_FRANCO as unknown as { required: string[] }).required.includes("preguntas") || VERSION_LECTURA15 < 12 || !/6\. preguntas \(internas; Franco se las hace a quien vende mientras confirma el depto/.test(INSTRUCCION_LECTURA_FRANCO)) F("23b · la lectura no pide las preguntas para quien vende (o la versión no subió)");
      const l23b = sanearLectura({ alerta: { nivel: "ninguna", motivo: null }, larga: [], corta: ["Una.", "Dos.", "Tres."], estado_arriendo: "listo", calle: null, numero: null, preguntas: ["¿Tiene bodega?"] });
      if (l23b?.preguntas?.join() !== "¿Tiene bodega?") F("23b · el saneado no guarda las preguntas");
      // 23c · Lo que ve la persona: solo lo preguntado, con la respuesta (quién y cuándo) o desde cuándo espera.
      const P = (o: Record<string, unknown>) => ({ id: "q", pregunta: "¿Incluye estacionamiento?", enviadaAt: null, respuesta: null, fuente: null, respondidaAt: null, ...o }) as never;
      if (lineaPregunta(P({})) !== null || preguntasVisibles([P({})]).length !== 0) F("23c · una pregunta que Franco todavía no hizo se muestra");
      if (lineaPregunta(P({ enviadaAt: "2026-11-18T15:00:00Z" })) !== "Preguntado el 18 nov. Esperando respuesta.") F(`23c · la pregunta en espera no dice desde cuándo (${lineaPregunta(P({ enviadaAt: "2026-11-18T15:00:00Z" }))})`);
      if (lineaPregunta(P({ enviadaAt: "2026-11-18T15:00:00Z", respuesta: "Sí, uno.", fuente: "quien_vende", respondidaAt: "2026-11-19T15:00:00Z" })) !== "Sí, uno. Respondió quien lo vende, el 19 nov.") F("23c · la respuesta no dice quién y cuándo");
      // 23d · La página: «Lo que Franco averiguó» con lo preguntado; en confirmando, la frase de las preguntas; los documentos desde listo.
      const P23 = (etapa: string, o: Record<string, unknown> = {}) => ({ avisoId: "x", etapa, noAvanzaMotivo: null, datos: { comuna: "Ñuñoa", precioUF: 3090, veredicto: "COMPRAR", score: 81 }, ficha: null, tituloConNumero: "Serrano · Metro Ñuñoa", direccion: null, ubicacion: null, cambios: [], cambiosFilas: [], preaprobacion: "aprobada", whatsapp: null, alternativa: null, activos: [], documentos: [], preguntas: [P({ enviadaAt: "2026-11-18T15:00:00Z" })], ...o });
      const h23 = renderToStaticMarkup(createElement(VistaDepto, { p: P23("confirmando") as never })).replace(/<[^>]+>/g, "|");
      if (!h23.includes("|Lo que Franco averiguó|") || !h23.includes("|¿Incluye estacionamiento?|") || !h23.includes("|Esperando respuesta|") || h23.includes("Documentos de este depto")) F("23d · en confirmando la página no muestra lo averiguado (lo pendiente con «Esperando respuesta», rediseño del 23-nov) o muestra los documentos");
      const h23s = renderToStaticMarkup(createElement(VistaDepto, { p: P23("confirmando", { preguntas: [P({})] }) as never }));
      if (/Lo que Franco averiguó|Esperando respuesta/.test(h23s)) F("23d · sin preguntas hechas igual aparece «Lo que Franco averiguó»");
      const h23l = renderToStaticMarkup(createElement(VistaDepto, { p: P23("listo") as never })).replace(/<[^>]+>/g, "|");
      if (!h23l.includes("|Documentos de este depto|") || !h23l.includes("|Todavía no hay documentos|") || !conDocumentos("sin_preaprobacion") || conDocumentos("confirmando")) F("23d · desde listo la página no muestra los documentos (con su vacío)");
      // 23e · Las preguntas son por depto, la página las copia de la lectura y el admin las marca, responde y agrega.
      const pg23 = codigo("src/lib/invierte-v2/depto-pagina-servidor.ts"), ra23 = codigo("src/app/api/admin/invierte-v2/route.ts");
      if (!/await asegurarPreguntasDeLectura\(admin, avisoId, ficha\?\.lectura\?\.preguntas \?\? \[\]/.test(pg23) || !/\.eq\("aviso_id", avisoId\)\.is\("user_id", null\)/.test(ds23)) F("23e · las preguntas no se copian de la lectura o no son por depto");
      if (!/accion === "preguntas_enviadas"/.test(ra23) || !/responderPregunta\(createAdminServiceClient\(\), \{ id: adminUser\.id/.test(ra23) || !/accion === "pregunta"/.test(ra23)) F("23e · el admin no puede marcar, responder o agregar preguntas");
      // 23f · A los 3 días confirmando, una tarea interna (una sola por depto), desde la vigilancia de la mañana.
      if (CONFIRMAR_DIAS_TAREA !== 3 || !/const atrasados = await tareasConfirmacionAtrasada\(admin, ahora\)/.test(codigo("src/app/api/cron/invierte-vigilar/route.ts")) || !/\.eq\("tipo", "confirmar_depto_atrasado"\);\n\s*if \(\(count \?\? 0\) > 0\) continue;/.test(ds23)) F("23f · la tarea de los 3 días confirmando no se crea (o se repite)");
    }

    // ── 24 · ETAPA 3, B3: EL RANGO v1, LA OFERTA Y SU FIRMA (22-nov-2026, láminas 5.1 y 5.1b; regla de Fabrizio con sus tres ajustes) ──
    {
      const ah24 = new Date("2026-11-22T12:00:00Z");
      const S0 = { bajada: null, vecinos: null, pinSospechoso: false, estadoArriendo: "listo", arreglos: [] as string[] };
      // 24a · Sin señales: la base (5 %), «Negocia un poco» y la razón única; el rango un punto arriba y uno abajo del recomendado.
      const r0 = calcularRango(3000, S0, ah24);
      if (r0.descuentoPct !== 5 || r0.postura !== "negocia_poco" || r0.recomendadoUF !== 2850 || r0.pisoUF !== 2820 || r0.altoUF !== 2880 || r0.techoUF !== 3000 || r0.regla !== "v1.1" || REGLA_VERSION !== "v1.1" || r0.comprarUF !== null) F(`24a · la base del rango no da 5 % con su rango ±1 punto (${JSON.stringify(r0)})`);
      if (r0.razones.join() !== "No vimos nada en este depto que mueva el precio. Estimamos que quienes venden deptos usados y ajustan su precio ceden cerca de 5 %.") F("24a · sin señales, la razón no es la decidida");
      // 24b · Ya bajó: +1, con cuánto y cuándo.
      const r1 = calcularRango(3000, { ...S0, bajada: { uf: 80, fecha: "2026-11-01" } }, ah24);
      if (r1.descuentoPct !== 6 || r1.razones[0] !== "Ya bajó UF 80 hace tres semanas: quien vende está dispuesto a moverse.") F(`24b · «ya bajó» no suma 1 o no dice cuánto y cuándo (${r1.razones[0]})`);
      // 24c · Vecinos del edificio: +2 más de 5 % sobre su mediana; −1 más de 10 % bajo; sin señal con menos de 2, con pin sospechoso o si
      // la diferencia pasa de 25 % (es otro edificio).
      const V = (ufm2: number[], propio: number) => ({ ufm2, propioUfm2: propio });
      const rs = calcularRango(3000, { ...S0, vecinos: V([50, 50, 60], 53) }, ah24), rb = calcularRango(3000, { ...S0, vecinos: V([60, 60, 60, 60, 60, 60, 60], 52) }, ah24);
      if (rs.descuentoPct !== 7 || rs.razones[0] !== "En su mismo edificio se venden 2 deptos parecidos más baratos: es un argumento para pedir rebaja.") F(`24c · sobre sus vecinos no suma 2 o no lo dice en fácil (${rs.razones[0]})`);
      if (rb.descuentoPct !== 4 || rb.razones[0] !== "Es más barato que los 7 deptos parecidos que se venden en su edificio: hay poco margen para pedir rebaja.") F(`24c · bajo sus vecinos no resta 1 o no lo dice en fácil (${rb.razones[0]})`);
      if (calcularRango(3000, { ...S0, vecinos: V([60], 52) }, ah24).descuentoPct !== 5 || calcularRango(3000, { ...S0, vecinos: V([50, 50], 53), pinSospechoso: true }, ah24).descuentoPct !== 5) F("24c · la señal de vecinos se usa con un solo vecino o con el pin sospechoso");
      if (calcularRango(3000, { ...S0, vecinos: V([53.6, 53.6], 35.7) }, ah24).descuentoPct !== 5 || calcularRango(3000, { ...S0, vecinos: V([40, 40], 52) }, ah24).descuentoPct !== 5) F("24c · con más de 25 % de diferencia (otro edificio) la señal de vecinos se usa");
      // 24d · Arreglos: suman solo con un arreglo concreto nombrado (visto o dicho); remodelación +3.
      if (calcularRango(3000, { ...S0, estadoArriendo: "arreglos_menores", arreglos: [] }, ah24).descuentoPct !== 5) F("24d · suma por arreglos sin que la lectura nombre uno concreto");
      const ra = calcularRango(3000, { ...S0, estadoArriendo: "arreglos_menores", arreglos: ["la cocina tiene muebles dañados", "piso manchado"] }, ah24);
      if (ra.descuentoPct !== 6 || ra.razones[0] !== "La cocina tiene muebles dañados y piso manchado: es un argumento concreto para pedir rebaja.") F(`24d · los arreglos no suman 1 o no lo dicen en fácil (${ra.razones[0]})`);
      if (calcularRango(3000, { ...S0, estadoArriendo: "remodelacion", arreglos: ["la cocina está para cambiarla entera"] }, ah24).descuentoPct !== 8) F("24d · la remodelación no suma 3");
      if (calcularRango(3000, { ...S0, estadoArriendo: "listo", arreglos: ["piso manchado"] }, ah24).descuentoPct !== 5) F("24d · un depto «listo» suma por arreglos");
      // 24e · Tope 2 a 9 %, posturas 4 / 5-6 / 7+, el techo de un Ajusta supuestos y el borde alto que no pasa el techo.
      const rmax = calcularRango(3000, { ...S0, bajada: { uf: 50, fecha: "2026-11-20" }, vecinos: V([50, 50], 55), estadoArriendo: "remodelacion", arreglos: ["x tiene y"] }, ah24);
      if (rmax.descuentoPct !== 9 || calcularRango(3000, { ...S0, vecinos: V([60, 60], 52) }, ah24, { ...CONFIG_RANGO_V1, base: 1 }).descuentoPct !== 2) F("24e · el descuento no queda entre 2 y 9 %");
      if (posturaDe(4) !== "asegura" || posturaDe(5) !== "negocia_poco" || posturaDe(6) !== "negocia_poco" || posturaDe(7) !== "negocia_argumentos") F("24e · las posturas no siguen los tramos 4 / 5-6 / 7+");
      if (calcularRango(2700, S0, ah24).techoUF !== 2700 || r0.altoUF > r0.techoUF || calcularRango(3000, { ...S0, vecinos: V([60, 60], 52) }, ah24, { ...CONFIG_RANGO_V1, base: 1, min: 0 }).altoUF > 3000) F("24e · el rango no parte del techo o el borde alto pasa el techo");
      // 24f · Las razones van en fácil: sin «mediana» ni UF por m².
      const todas24 = [r0, r1, rs, rb, ra, rmax].flatMap((r) => r.razones).join(" ");
      if (/mediana|\/m²|por m²|UF\/m/i.test(todas24)) F("24f · una razón habla de la mediana o de UF por m²");
      // 24g · Los avisos: bajo el piso suave; piso menos oferta sobre 5 % del publicado, fuerte; sobre el borde alto, «puedes partir más abajo».
      const R24 = { pisoUF: 2905, altoUF: 2967 };
      if (avisoOferta(2936, R24, 3090) !== "ninguno" || avisoOferta(2880, R24, 3090) !== "bajo_piso" || avisoOferta(2700, R24, 3090) !== "bajo_piso_fuerte" || avisoOferta(3000, R24, 3090) !== "sobre_recomendado" || avisoOferta(2751, R24, 3090) !== "bajo_piso") F("24g · los avisos de la oferta no siguen la regla (suave, fuerte sobre 5 % del publicado, sobre lo recomendado)");
      // 24h · La pantalla de la oferta: el campo parte en el recomendado; con aviso fuerte, el principal es «Hablarlo con Franco».
      const OF = (monto: number | null) => renderToStaticMarkup(createElement(OfertaForm, { avisoId: "x", urlFirmar: "/f", postura: "negocia_poco", pisoUF: 2905, recomendadoUF: 2936, altoUF: 2967, publicadoUF: 3090, razones: ["Una razón."], avisoFuertePct: 5, montoInicial: monto }));
      const o0 = OF(null), of = OF(2700);
      if (!/value="2\.936"/.test(o0) || !/class="inv-principal" data-inv2="revisar"[^>]*>Revisar y firmar mi oferta</.test(o0) || /data-inv2="aviso"/.test(o0)) F("24h · la oferta no parte en el recomendado (con punto de miles) o su botón principal no es «Revisar y firmar mi oferta»");
      if (!/class="inv-principal"[^>]*data-inv2="hablar">Hablarlo con Franco/.test(of) || !/data-nivel="bajo_piso_fuerte"/.test(of) || !/Puedes ofertar igual\./.test(of) || !/Firmar igual por UF 2\.700/.test(of)) F("24h · con el aviso fuerte el principal no es «Hablarlo con Franco» o desaparece firmar igual");
      if (/comisi|le conviene que yo pague|gana Franco/i.test(JSON.stringify(OFERTA_COPY) + JSON.stringify(FIRMA_COPY) + o0 + of)) F("24h · el flujo de la oferta habla de lo que gana Franco");
      // 24n · (ajuste del 22-nov) El aviso nunca queda tapado por la barra fija: cada vez que aparece o cambia de nivel se lleva a la vista,
      // con el alto de la barra como margen inferior. Vale para el suave, el fuerte y el de ofrecer más que lo recomendado.
      let pedido24: ScrollIntoViewOptions | null = null;
      const av24 = { style: {} as Record<string, string>, scrollIntoView: (o: ScrollIntoViewOptions) => { pedido24 = o; } };
      llevarAvisoALaVista(av24 as unknown as HTMLElement, { offsetHeight: 150 } as HTMLElement);
      if (av24.style.scrollMarginBottom !== "162px" || (pedido24 as ScrollIntoViewOptions | null)?.block !== "nearest") F("24n · el aviso no se lleva a la vista por encima de la barra fija (margen = alto de la barra)");
      const fOF = leer("src/components/invierte-v2/OfertaForm.tsx");
      const refsAviso = (fOF.match(/<div ref=\{refAviso\} className="iv2-of-aviso" data-inv2="aviso"/g) ?? []).length;
      if (!/useEffect\(\(\) => \{ if \(aviso !== "ninguno"\) llevarAvisoALaVista\(refAviso\.current, refBarra\.current\); \}, \[aviso\]\);/.test(fOF) || refsAviso !== 1 || !/<div ref=\{refBarra\} className="iv2-acciones iv2-of-acciones">/.test(fOF)) F("24n · la oferta no lleva el aviso a la vista al aparecer o cambiar de nivel (el aviso y la barra con su ref)");
      // 24i · La firma: el documento es de prueba y lo dice; el botón no se activa sin la casilla; se firma el texto exacto y su hash.
      const doc24 = textoOferta({ nombre: "A", rut: "1-9", depto: "D", montoUF: 2936, publicadoUF: 3090, pagas: "P", sujetaAVisita: true, vigenciaDias: 5 });
      if (!VERSION_TEXTO_OFERTA.startsWith("borrador-") || doc24[0] !== MARCA_BORRADOR || doc24[doc24.length - 1] !== MARCA_BORRADOR || !/BORRADOR/.test(MARCA_BORRADOR)) F("24i · el documento de la oferta no está marcado BORRADOR en el texto y en su versión");
      const f24 = renderToStaticMarkup(createElement(FirmaOfertaForm, { avisoId: "x", montoUF: 2936, publicadoUF: 3090, documento: doc24, urlVolver: "/v", pagas: "P", pagasLinea: null }));
      if (!/disabled=""[^>]*data-inv2="boton-firmar-oferta"/.test(f24) || /type="checkbox" checked=""/.test(f24)) F("24i · el botón de firmar está activo antes de marcar la casilla (o la casilla parte marcada)");
      const rg24 = codigo("src/lib/invierte-v2/rango-servidor.ts");
      if (!/if \(pedido\.acepto !== true\) return \{ ok: false, error: "casilla" \};/.test(rg24) || !/texto_sha256: sha256\(texto\)/.test(rg24) || !/if \(p\.etapa !== "listo"\) return \{ ok: false, error: "etapa" \};/.test(rg24) || !/if \(!puedeOfertar\(p\.preaprobacion\)\) return \{ ok: false, error: "preaprobacion" \};/.test(rg24) || !/if \(!p\.ubicacion\) return \{ ok: false, error: "ubicacion" \};/.test(rg24)) F("24i · la firma no exige la casilla, el depto listo, la preaprobación y la ubicación, o no guarda el hash del texto");
      if (!/const estado = \(viva \?\? \[\]\)\.length \? "en_cola" : "firmada";/.test(rg24) || !/if \(estado === "firmada"\) await admin\.from\("inv_tareas"\)\.insert\(\{ user_id: user\.id, tipo: "presentar_oferta"/.test(rg24) || /presentada_at|presentada_por/.test(rg24.slice(rg24.indexOf("export async function firmarOferta"), rg24.indexOf("export async function hablarConFranco")))) F("24i · con otra oferta viva no queda en cola, o firmar la presenta (la presenta una persona de Franco)");
      // 24j · El rango vive en la oferta borrador: se recalcula si cambia el precio (o la regla), queda congelado al firmar; el admin lo corrige.
      if (!/if \(abierta && abierta\.estado !== "borrador"\) return abierta;/.test(rg24) || !/Math\.abs\(Number\(filaAbierta\.publicado_uf\) - publicadoUF\) <= 0\.5 && filaAbierta\.regla_version === REGLA_VERSION\) return abierta;/.test(rg24)) F("24j · el rango no se recalcula con el precio (o la regla) o no se congela al firmar");
      if (!/rango_fuente: "admin", senales: \{ \.\.\.\(\(f\.senales \?\? \{\}\) as Record<string, unknown>\), alto, corregido: \{ por: quien\.email, at: ahora \} \}/.test(rg24) || !/accion === "rango"/.test(codigo("src/app/api/admin/invierte-v2/route.ts"))) F("24j · la corrección del admin no queda registrada con quién");
      // 24o · (22-nov, Fabrizio; regla v1.1) El rango del Ajusta supuestos. El recomendado normal se calcula sobre el publicado: si queda en o
      // bajo el precio al que vuelve a Comprar, el rango es el normal con el borde alto tope en ese precio; si queda sobre él, el
      // recomendado es ese precio, el rango baja 2 puntos, «Negocia con argumentos» y la razón decidida primero. Ofrecer sobre ese precio
      // trae «deja de convenir», que no bloquea. Un Comprar no cambia.
      const rj1 = calcularRango(3000, S0, ah24, CONFIG_RANGO_V1, 2870);
      if (rj1.recomendadoUF !== 2850 || rj1.pisoUF !== 2820 || rj1.altoUF !== 2870 || rj1.techoUF !== 2870 || rj1.comprarUF !== 2870 || rj1.postura !== "negocia_poco" || /no conviene/.test(rj1.razones.join())) F(`24o · un Ajusta con el recomendado normal bajo el precio a Comprar no lleva el rango normal con ese tope (${JSON.stringify(rj1)})`);
      const rj2 = calcularRango(3000, S0, ah24, CONFIG_RANGO_V1, 2760);
      if (rj2.recomendadoUF !== 2760 || rj2.altoUF !== 2760 || rj2.techoUF !== 2760 || rj2.pisoUF !== 2700 || rj2.descuentoPct !== 8 || rj2.postura !== "negocia_argumentos" || rj2.razones[0] !== "Al precio publicado no conviene. Conviene desde UF 2.760 hacia abajo. Es más rebaja de la que suele dar quien vende: puede que no la acepte.") F(`24o · un Ajusta que necesita más rebaja que la normal no recomienda el precio a Comprar con 2 puntos abajo, «Negocia con argumentos» y su razón (${JSON.stringify(rj2)})`);
      // Aunque la rebaja que necesita (6 %) caiga en el tramo de «Negocia un poco», la postura es «Negocia con argumentos».
      const rj5 = calcularRango(3000, { ...S0, vecinos: V([60, 60, 60, 60, 60, 60, 60], 52) }, ah24, CONFIG_RANGO_V1, 2820);
      if (rj5.recomendadoUF !== 2820 || rj5.descuentoPct !== 6 || rj5.postura !== "negocia_argumentos") F(`24o · un Ajusta sobre el precio a Comprar no va con «Negocia con argumentos» cuando la rebaja cae en otro tramo (${rj5.postura})`);
      const rj3 = calcularRango(3000, S0, ah24, CONFIG_RANGO_V1, 2850), rj4 = calcularRango(3000, S0, ah24, CONFIG_RANGO_V1, 2900);
      if (rj3.postura !== "negocia_poco" || rj3.recomendadoUF !== 2850 || rj3.altoUF !== 2850 || rj4.altoUF !== 2880 || calcularRango(3000, S0, ah24, CONFIG_RANGO_V1, null).altoUF !== 2880 || calcularRango(3000, S0, ah24, CONFIG_RANGO_V1, null).techoUF !== 3000) F("24o · el borde (recomendado normal = precio a Comprar) no queda en el rango normal, o un Comprar cambió");
      if (avisoOferta(2761, rj2, 3000) !== "sobre_techo" || avisoOferta(2760, rj2, 3000) !== "ninguno" || avisoOferta(2890, rj4, 3000) !== "sobre_recomendado" || avisoOferta(2901, rj4, 3000) !== "sobre_techo" || avisoOferta(2500, rj2, 3000) !== "bajo_piso_fuerte" || avisoOferta(3010, { pisoUF: 2820, altoUF: 2880 }, 3000) !== "sobre_recomendado") F("24o · ofrecer sobre el precio a Comprar no trae «deja de convenir» (o lo trae un Comprar)");
      if (OFERTA_COPY.sobreTecho(2760) !== "Sobre UF 2.760 este depto deja de convenir.") F("24o · el aviso sobre el precio a Comprar no dice el texto decidido");
      const ojt = renderToStaticMarkup(createElement(OfertaForm, { avisoId: "x", urlFirmar: "/f", postura: "negocia_argumentos", pisoUF: 2700, recomendadoUF: 2760, altoUF: 2760, publicadoUF: 3000, razones: ["Una razón."], avisoFuertePct: 5, comprarUF: 2760, montoInicial: 2800 }));
      if (!/data-nivel="sobre_techo"/.test(ojt) || !/Sobre UF 2\.760 este depto deja de convenir\./.test(ojt) || !/class="inv-principal"[^>]*data-inv2="volver-recomendada">Volver a la recomendada</.test(ojt) || !/data-inv2="revisar"[^>]*>Firmar igual por UF 2\.800</.test(ojt)) F("24o · la pantalla no muestra «deja de convenir» con el rojo «Volver a la recomendada» y firmar igual como enlace (no bloquea)");
      if (!/const r = calcularRango\(publicadoUF, s, ahora, cfg, ubic\?\.precioComprarUF \?\? null\);/.test(rg24) || !/descuentoPct: r\.descuentoPct, comprarUF: r\.comprarUF,/.test(rg24) || !/comprarUF: num\(s\.comprarUF\)/.test(rg24) || !/const aviso = avisoOferta\(monto, of, of\.publicadoUF, cfg\);/.test(rg24) || !/comprarUF=\{o\.comprarUF\}/.test(codigo("src/app/invierte/depto/[avisoId]/oferta/page.tsx"))) F("24o · el precio a Comprar no entra a la regla, no se guarda en la oferta o la firma y la pantalla no lo usan para el aviso");
      if (!/'sobre_techo'/.test(leer("supabase/migrations/20261130_oferta_aviso_sobre_techo.sql"))) F("24o · aviso_nivel no admite 'sobre_techo' en las migraciones");
      // 24p · (rediseño del 23-nov-2026, láminas 5.1) EL TOPE DURO ES EL PRECIO PUBLICADO: nunca se oferta sobre lo publicado. El + se
      // detiene ahí, el campo y la dirección no aceptan más, la barra tampoco, y el servidor y la pantalla de firma lo rechazan.
      if (topeOferta(3090) !== 3090 || topeOferta(2779.48) !== 2779 || acotarOferta(3500, 3090) !== 3090 || acotarOferta(2501, 2485) !== 2485 || acotarOferta(2936, 3090) !== 2936 || acotarOferta(-5, 3090) !== 1) F("24p · el monto no queda acotado al precio publicado");
      const ot = OF(3500), ot2 = OF(3080);
      if (!/value="3\.090"/.test(ot) || !/disabled=""[^>]*data-inv2="subir"/.test(ot) || /disabled=""[^>]*data-inv2="subir"/.test(ot2)) F("24p · la oferta acepta un monto sobre lo publicado (desde la dirección) o el + no se detiene en el publicado");
      const fOFp = leer("src/components/invierte-v2/OfertaForm.tsx");
      // ⚠ ACTA (23-nov-2026, B4): «Proponer otro monto» acota además entre la oferta anterior y lo que piden (§28d); el tope sigue siendo el publicado.
      if (!/const v = Math\.min\(n, tope\);/.test(fOFp) || !/const tope = Math\.min\(topeOferta\(publicadoUF\), maxUF \?\? Infinity\);/.test(fOFp) || !/const acotar = \(n: number\) => Math\.max\(piso, Math\.min\(tope, acotarOferta\(n, publicadoUF\)\)\);/.test(fOFp) || !/const fijar = \(n: number\) => \{ const v = acotar\(n\);/.test(fOFp) || !/useState<number>\(acotar\(/.test(fOFp)) F("24p · el campo escrito a mano, el − / + o el monto inicial no se acotan al publicado");
      if (!/onCambio\(acotarOferta\(minUF \+ entre/.test(leer("src/components/invierte-v2/BarraRango.tsx"))) F("24p · arrastrar el punto de la barra puede pasar el publicado");
      if (!/if \(!\(monto > 0\) \|\| monto > topeOferta\(of\.publicadoUF\)\) return \{ ok: false, error: "monto" \};/.test(rg24)) F("24p · el servidor firma una oferta sobre lo publicado");
      if (!/if \(monto > topeOferta\(o\.publicadoUF\)\) redirect\(/.test(codigo("src/app/invierte/depto/[avisoId]/oferta/firmar/page.tsx"))) F("24p · la pantalla de firma acepta un monto sobre lo publicado desde la dirección");
      // La barra: va hasta el publicado; la franja siempre se ve (al menos FRANJA_MIN_PCT del ancho), también con un rango angosto.
      const eb = escalaBarra(2905, 2967, 3090, fuerteDesde(2905, 3090)), eb2 = escalaBarra(3080, 3085, 3090, fuerteDesde(3080, 3090));
      if (eb.maxUF !== 3090 || !(eb.minUF < fuerteDesde(2905, 3090)) || ((3085 - 3080) / (eb2.maxUF - eb2.minUF)) * 100 < FRANJA_MIN_PCT - 0.01) F(`24p · la barra no llega al publicado o la franja de un rango angosto no se ve (${JSON.stringify([eb, eb2])})`);
      if (fuerteDesde(2905, 3090) !== 2905 - 154.5) F("24p · la zona rayada no es el piso menos 5 % del publicado");
      // Los textos de una línea y los porcentajes.
      if (pctBajoPublicado(2936, 3090) !== "5 % bajo el precio publicado" || pctBajoPublicado(2850, 3090) !== "7,8 % bajo el precio publicado" || rangoPctPublicado(2905, 2966, 3090) !== "4 % a 6 % bajo el precio publicado") F("24p · los porcentajes bajo el publicado no se dicen como en la lámina");
      const os = OF(2880), osb = OF(3040);
      if (!/<b>Estás UF 25 bajo lo recomendado\.<\/b> Puedes ofertar igual\./.test(os) || !/class="inv-principal" data-inv2="revisar"[^>]*>Revisar y firmar por UF 2\.880</.test(os) || !/data-inv2="volver-recomendada">Volver a la recomendada</.test(os)) F("24p · el aviso suave no es de una línea o sus botones no son los de la lámina");
      if (!/<b>Estás UF 73 sobre lo recomendado\.<\/b> Puedes partir más abajo\./.test(osb) || !/class="inv-principal"[^>]*data-inv2="volver-recomendada">Volver a la recomendada</.test(osb) || !/data-inv2="revisar"[^>]*>Firmar igual por UF 3\.040</.test(osb)) F("24p · sobre lo recomendado, el rojo no es «Volver a la recomendada» con firmar igual como enlace");
      if (!/<b>Estás UF 205 bajo lo recomendado\.<\/b> Es probable que no la acepten\. Puedes ofertar igual\./.test(of)) F("24p · el aviso fuerte no es el de la lámina");
      if (/no puedes ofertar por/i.test(JSON.stringify(OFERTA_COPY))) F("24p · que no se puede ofertar por otro depto sigue en los avisos (va en la firma)");
      if (!/data-dentro="si"/.test(o0) || !/data-dentro="no"/.test(os) || !/>Tú</.test(o0)) F("24p · el punto de la barra no distingue dentro y fuera del rango, o el chip no dice «Tú»"); /* ⚠ ACTA (24-nov-2026, sin redundancia, #11): el monto ya está en el campo; el chip dice «Tú». */
      // 24q · (rediseño del 23-nov-2026, láminas 5.1b) LA FIRMA: lo primero es que firmar no obliga a comprar, con los cuatro pasos; el
      // resumen en tres filas (sin la fila de la condición); que no puede ofertar por otro depto va junto a la vigencia; «¿Qué significa
      // sujeta a visita?» abre una ventana chica de tres o cuatro líneas; en PC, dos columnas y la firma en la tarjeta con sombra.
      const fq = renderToStaticMarkup(createElement(FirmaOfertaForm, { avisoId: "x", montoUF: 2936, publicadoUF: 3090, documento: doc24, urlVolver: "/v", pagas: "Pie de UF 587 y crédito hipotecario", pagasLinea: "Preaprobación de Banco de Chile por UF 2.700" }));
      const iNo = fq.indexOf("Firmar no te obliga a comprar"), iRes = fq.indexOf('data-inv2="resumen-oferta"');
      if (iNo < 0 || iRes < 0 || iNo > iRes || FIRMA_COPY.pasos.join("|") !== "Firmas|Responden|Visitas el depto|Confirmas o la retiras" || (fq.match(/<li><i aria-hidden="true">\d<\/i>/g) ?? []).length !== 4) F("24q · la firma no parte con «Firmar no te obliga a comprar» y sus cuatro pasos");
      const filas = (fq.slice(iRes, fq.indexOf("</dl>", iRes)).match(/<dt>/g) ?? []).length;
      if (filas !== 3 || !/<dt>Vigencia<\/dt><dd><span>5 días desde que Franco la presente<\/span><span class="iv2-fo-dd-s" data-inv2="vigencia-otro">Mientras tanto no puedes ofertar por otro depto</.test(fq) || !/5\s% bajo el precio publicado/.test(fq)) F(`24q · el resumen no son tres filas o la vigencia no dice que no puede ofertar por otro depto (${filas} filas)`);
      if (FIRMA_COPY.sujetaVentana.length < 3 || FIRMA_COPY.sujetaVentana.length > 4 || !/data-inv2="que-significa">¿Qué significa «sujeta a visita»\?</.test(fq) || !/variante="chica"/.test(leer("src/components/invierte-v2/FirmaOfertaForm.tsx"))) F("24q · «¿Qué significa sujeta a visita?» no abre una ventana chica de tres o cuatro líneas");
      if (!/disabled=""[^>]*data-inv2="boton-firmar-oferta">Firmar mi oferta por UF 2\.936</.test(fq)) F("24q · el botón de firmar no está apagado hasta marcar la casilla o no dice el monto");
      const css24 = leer("src/components/invierte-v2/invierte-v2.css");
      if (!/\.iv2-fo \{ display: grid; grid-template-columns: minmax\(0, 1fr\) 450px;/.test(css24) || !/\.iv2-fo-firma \{ border: 1\.5px solid #141414; border-radius: 16px; background: #FFFFFF; box-shadow:/.test(css24) || !/\.iv2-doc\.iv2-doc-chica \{ height: auto;/.test(css24)) F("24q · en PC la firma no va en dos columnas con la tarjeta de sombra, o la ventana chica no es del alto de su contenido");
      // 24k · La página del depto listo: «Haz tu oferta» con el rango y el botón a la oferta; firmada, sin botón.
      const ls24 = loQueSigue("listo", "aprobada", "/p", { estado: "borrador", postura: "negocia_poco", pisoUF: 2905, altoUF: 2967, montoUF: null, publicadoUF: 3090 }, "/invierte/depto/x/oferta");
      if (ls24?.titulo !== "Haz tu oferta" || ls24?.boton?.href !== "/invierte/depto/x/oferta" || JSON.stringify(ls24?.cifras) !== JSON.stringify([{ et: "Publicado", v: "UF 3.090" }, { et: "Franco recomienda", v: "UF 2.905 a 2.967", azul: true }, { et: "Rebaja", v: "4 % a 6 %" }]) || ls24?.barra !== true || loQueSigue("listo", "aprobada", "/p", { estado: "firmada", postura: "asegura", pisoUF: 1, altoUF: 2, montoUF: 2900 }, "/o")?.boton !== null) F("24k · «Lo que sigue» en listo no lleva a la oferta con su rango (o firmada trae botón)");
      // 24r · (rediseño del 23-nov-2026, láminas 4.2) LA PÁGINA DEL DEPTO COMO TABLERO.
      const PQ = (o: Record<string, unknown>) => ({ id: "q", pregunta: "¿?", enviadaAt: null, respuesta: null, fuente: null, respondidaAt: null, ...o });
      const P24 = (etapa: string, o: Record<string, unknown> = {}) => ({ avisoId: "x", etapa, noAvanzaMotivo: null, datos: { comuna: "Santiago", dormitorios: 2, banos: 2, m2: 55, precioUF: 2485, veredicto: "COMPRAR", score: 78, flujoCLP: 33931 }, ficha: { titulo: "Nataniel Cox · Metro Parque Almagro", metro: { estacion: "Parque Almagro", metros: 420 }, comuna: "Santiago", fotos: 0, capRatePct: 5.8, lectura: null, punto: { lat: -33.45, lng: -70.65 }, cifras: { publicadoUF: 2485, arriendoCLP: 487000, capRatePct: 5.8, flujoCLP: 33931, pocosComparables: false } }, tituloConNumero: "Nataniel Cox 185 · Metro Parque Almagro", direccion: "Nataniel Cox 185", ubicacion: { avisoId: "x", direccion: "nataniel cox", numero: "185", lat: -33.45, lng: -70.65, distanciaM: 10, analisis: null, precioComprarUF: null, cargadaAt: "2026-11-22T12:00:00Z" }, cambios: [], cambiosFilas: [], preaprobacion: "aprobada", whatsapp: null, alternativa: null, activos: [], documentos: [],
        preguntas: [PQ({ id: "a", pregunta: "¿Pendiente?", enviadaAt: "2026-11-18T15:00:00Z" }), PQ({ id: "b", pregunta: "¿Respondida?", enviadaAt: "2026-11-18T15:00:00Z", respuesta: "Sí", fuente: "quien_vende", respondidaAt: "2026-11-19T15:00:00Z" })], ...o });
      const OF24 = (estado: string) => ({ id: "of", estado, postura: "negocia_poco", descuentoPct: 5, pisoUF: 2336, recomendadoUF: 2361, altoUF: 2386, techoUF: 2485, comprarUF: null, publicadoUF: 2485, razones: ["Una."], corregida: null, montoUF: estado === "firmada" ? 2361 : null, firmadaAt: estado === "firmada" ? "2026-11-23T15:00:00Z" : null, texto: estado === "firmada" ? "BORRADOR\n\nTexto." : null, textoVersion: null });
      const hb = renderToStaticMarkup(createElement(VistaDepto, { p: P24("listo", { oferta: OF24("borrador") }) as never }));
      const hf = renderToStaticMarkup(createElement(VistaDepto, { p: P24("listo", { oferta: OF24("firmada") }) as never }));
      const hc = renderToStaticMarkup(createElement(VistaDepto, { p: P24("confirmando", { direccion: "Nataniel Cox", ubicacion: null }) as never }));
      // La acción que toca va en la única tarjeta que se levanta, con el chip «Te toca a ti» (con pulso); si la lleva Franco, plana y sin botón.
      if (!/class="iv2-dp-sigue iv2-dp-sigue-tuyo"/.test(hb) || !/class="iv2-chip-tuyo" data-inv2="sigue-chip"><i aria-hidden="true"><\/i>Te toca a ti/.test(hb) || (hb.match(/class="inv-principal"/g) ?? []).length !== 1 || !/data-inv2="barra-rango"/.test(hb)) F("24r · «Haz tu oferta» no se levanta con el chip «Te toca a ti», o no trae la barra y un solo botón rojo");
      if (/iv2-dp-sigue-tuyo/.test(hf) || /class="inv-principal"/.test(hf) || !/class="iv2-chip-franco" data-inv2="sigue-chip">Franco está en eso/.test(hf) || !/Franco va a presentar tu oferta a quien vende/.test(hf) || !/<dt>Tu oferta<\/dt><dd>UF 2\.361<\/dd>/.test(hf) || !/<dt>Firmada<\/dt><dd>23 nov<\/dd>/.test(hf) || !/data-inv2="ver-documento">Ver mi oferta</.test(hf)) F("24r · con la oferta firmada «Lo que sigue» no queda plano, con el chip gris, la oferta, la fecha y «Ver mi oferta» (lámina de estados)");
      // Sale la tarjeta «Oferta · Sin presentar»: la oferta es un paso del camino, marcado en ciruela (tuyo) o en negro (Franco).
      if (/Sin presentar|data-inv2="tarjeta-oferta"/.test(hb + hf)) F("24r · sigue la tarjeta «Oferta · Sin presentar»");
      const cb = caminoDepto("listo", { estado: "borrador" }), cf = caminoDepto("listo", { estado: "firmada" }), cc = caminoDepto("confirmando", null);
      if (cb.actual !== 2 || cb.pasos.map((x) => x.estado).join() !== "hecho,tuyo,pendiente,pendiente,pendiente,pendiente" || cb.pasos.map((x) => x.t).join("|") !== "Depto confirmado|Oferta|Visita|Acuerdo|Promesa|Escritura" || cb.pasos[1].s !== "Te toca a ti: haz tu oferta" || cb.pasos[2].s !== "Después de la respuesta") F(`24r · el camino de un depto listo no marca la oferta como su paso (${JSON.stringify(cb)})`);
      if (cf.pasos[1].estado !== "franco" || cf.pasos[1].s !== "Firmada · Franco la va a presentar" || cc.actual !== 1 || cc.pasos[0].estado !== "franco") F("24r · firmada (o confirmando) el paso actual no queda en negro, de Franco");
      if (!/data-inv2="camino-depto"/.test(hb) || !/Paso 2 de 6/.test(hb) || !/class="iv2-dp-paso iv2-dp-paso-tuyo" data-estado="tuyo" aria-current="step"/.test(hb)) F("24r · la página no dibuja el camino con el paso actual");
      // Lo averiguado: lo respondido primero, con la respuesta; lo pendiente con «Esperando respuesta»; el contador dice cuántas de cuántas.
      const iR = hb.indexOf("¿Respondida?"), iP = hb.indexOf("¿Pendiente?");
      if (iR < 0 || iP < 0 || iR > iP || !/data-inv2="respondidas">1 de 2 respondidas</.test(hb) || !/Respondió quien lo vende · 19 nov/.test(hb) || !/Esperando respuesta/.test(hb)) F("24r · lo averiguado no va con lo respondido primero, su respuesta y el contador");
      // Quién es el depto: la dirección con número solo con la ubicación confirmada; mayúsculas bien puestas; las cifras; el mapa.
      if (!/data-inv2="titulo-depto">Nataniel Cox 185</.test(hb) || !/data-inv2="titulo-depto">Nataniel Cox</.test(hc) || /Nataniel Cox 185/.test(hc.replace(/Nataniel Cox 185 · Metro/g, ""))) F("24r · el título no es la dirección (con número solo si la ubicación está confirmada)");
      if (direccionDepto({ calle: "nataniel cox", numero: "185" }) !== "Nataniel Cox 185" || direccionDepto({ calle: "AVENIDA GRECIA", numero: null }) !== "Avenida Grecia" || direccionDepto({ calle: "avenida de la paz", numero: "12" }) !== "Avenida de la Paz 12") F("24r · la calle no sale con mayúsculas bien puestas (o con número)");
      if (!/const numero = u \? u\.numero : null;/.test(codigo("src/lib/invierte-v2/depto-pagina-servidor.ts"))) F("24r · el número de la calle aparece sin la ubicación confirmada");
      // ⚠ ACTA (23-nov-2026, ficha): la cabeza trae las cuatro cifras de la ficha (§27a), con la cuarta en su etiqueta y el número solo.
      if (!/>Publicado<\/dt><dd class="iv2-4c-v">UF\u00a02\.485<\/dd>/.test(hb) || !/>Arriendo estimado<\/dt><dd class="iv2-4c-v">\$487\.000<\/dd>/.test(hb) || !/>Rinde al año \(bruto\)<\/dt><dd class="iv2-4c-v">5,8\u00a0%<\/dd>/.test(hb) || !/>Te sobran al mes<\/dt><dd class="iv2-4c-v">\$34\.000<\/dd>/.test(hb)) /* acta 15-dic-2026: rótulo y miles */ F("24r · la cabeza no trae las cuatro cifras (publicado, arriendo, cap rate, al mes)");
      if (!/data-inv2="mapa-depto" data-confirmada="si"/.test(hb) || !/data-confirmada="no"/.test(hc) || !/Ubicación aproximada/.test(hc) || /según la publicación/.test(hc) || cuadrasMetro(420) !== "A 4 cuadras del metro" || cuadrasMetro(80) !== "A una cuadra del metro" || cuadrasMetro(1500) !== null) F("24r · el bloque del mapa no dice si la ubicación está confirmada o aproximada, o las cuadras al metro");
      // El mapa chico no gasta el cupo de lecturas del mapa: una imagen estática con el punto guardado, sin leer ninguna ficha.
      const md = leer("src/lib/invierte-v2/mapa-depto.ts"), vd = leer("src/components/invierte-v2/VistaDepto.tsx");
      if (/leerFicha|carril|lecturas_|scraped_properties/.test(md.replace(/^\/\/.*$/gm, "")) || !/maps\.googleapis\.com\/maps\/api\/staticmap/.test(md) || !/const punto = p\.ubicacion \? \{ lat: p\.ubicacion\.lat, lng: p\.ubicacion\.lng \} : p\.ficha\?\.punto \?\? null;/.test(vd) || /leerFicha|carril/.test(vd)) F("24r · el mapa chico lee algo más que el punto guardado (gastaría el cupo de lecturas)");
      if (!urlMapaDepto({ lat: -33.45, lng: -70.65 }, "K", MAPA_DEPTO.chico).includes("markers=color:0x2B558F") || urlMapaDepto({ lat: -33.45, lng: -70.65 }, "K", MAPA_DEPTO.chico, true).includes("0xC8323C")) F("24r · el pin del mapa no va en el color de su clase (nunca rojo)");
      // El color: ciruela solo «Te toca a ti»; el pulso se apaga con menos movimiento; en celular el orden del LEEME; en PC el camino arriba.
      const cssR = leer("src/components/invierte-v2/invierte-v2.css");
      if (!/@media \(prefers-reduced-motion: reduce\) \{ \.iv2-chip-tuyo i \{ animation: none; \} \}/.test(cssR) || !/\.iv2-dp-tablero \.iv2-dp-sigue-tuyo \{ border: 1\.5px solid #141414; box-shadow:/.test(cssR) || !/grid-template-areas: "cab cab" "cam cam" "izq der";/.test(cssR) || !/\.iv2-dp-tablero \.iv2-dp-sigue \{ order: 2; \}/.test(cssR) || !/\.iv2-dp-tablero \.iv2-dp-camino \{ order: 4; \}/.test(cssR) || !/\.iv2-dp-tablero \.iv2-dp-izq > \*, \.iv2-dp-tablero \.iv2-dp-der > \* \{ order: 0; \}/.test(cssR)) F("24r · el pulso no se apaga con menos movimiento, la acción no se levanta, o el orden del celular y la grilla de PC no son los de la lámina");
      const fc = filaCambio({ tipo: "precio_baja", antes: { precioUF: 3170 }, despues: { precioUF: 3090 } }, "2026-11-12");
      if (fc?.t !== "Bajó UF 80" || fc?.s !== "12 nov · de UF 3.170 a UF 3.090" || fc?.icono !== "↓") F(`24r · los cambios no van como filas del tablero (${JSON.stringify(fc)})`);
      // 24s · (rediseño del 23-nov-2026, lámina 3.3) LA TARJETA DE LA BASE: la del depto que espera por la persona se levanta, dice qué le
      // toca y el rango si existe, y va primera; las demás quedan planas; en celular «Lo que ve Franco» sale de la tarjeta.
      const eb24 = estadoEnBase("listo", "aprobada", null, { estado: "borrador", pisoUF: 2905, altoUF: 2966 });
      if (eb24.tono !== "ciruela" || eb24.titulo !== "Haz tu oferta" || eb24.linea !== "Franco recomienda UF 2.905 a 2.966") F(`24s · el depto listo no dice «Haz tu oferta» con el rango (${JSON.stringify(eb24)})`);
      if (estadoEnBase("listo", "aprobada", null, { estado: "firmada", pisoUF: 1, altoUF: 2 }).tono !== "gris" || estadoEnBase("listo", "aprobada", null, { estado: "firmada", pisoUF: 1, altoUF: 2 }).titulo !== "Oferta firmada" || estadoEnBase("listo", "aprobada", null, null).titulo !== "Haz tu oferta") F("24s · con la oferta firmada la tarjeta no queda en «Franco presenta tu oferta» (o sin rango no dice qué le toca)");
      const ord24 = ordenBase([{ k: "a", etapa: "confirmando" as const, noAvanzaMotivo: null, oferta: null }, { k: "b", etapa: "listo" as const, noAvanzaMotivo: null, oferta: { estado: "borrador", pisoUF: 1, altoUF: 2 } }, { k: "c", etapa: "confirmando" as const, noAvanzaMotivo: null, oferta: null }], "aprobada");
      if (ord24.map((x: { k: string }) => x.k).join("") !== "bac") F("24s · el depto que espera por la persona no va primero (o se pierde el orden de los demás)");
      if (!/const ordenados = ordenBase\(elegidos, pre\.estado\);/.test(codigo("src/lib/invierte-v2/base-servidor.ts")) || !/elegidos: ordenados,/.test(codigo("src/lib/invierte-v2/base-servidor.ts"))) F("24s · la base no ordena primero los deptos que esperan por la persona");
      const vbS = leer("src/components/invierte-v2/VistaBase.tsx");
      if (!/className=\{`iv2-depto iv2-depto-tocable\$\{NIVEL_CLASE\[estado\.nivel\]\}`\}/.test(vbS) || !/tuyo: " iv2-depto-tuyo", curso: " iv2-depto-curso", partiendo: ""/.test(vbS)) F("24s · la tarjeta del depto que espera por la persona no se levanta (o los niveles no tienen su clase)");
      const f24s = { titulo: "Nataniel Cox · Metro Parque Almagro", metro: { estacion: "Parque Almagro", metros: 420 }, comuna: "Santiago", fotos: 0, capRatePct: 5.8, lectura: null, calleConfirmada: "nataniel cox", cifras: { publicadoUF: 2485, arriendoCLP: 520000, capRatePct: 5.8, flujoCLP: 33931, pocosComparables: false } };
      const tb24 = renderToStaticMarkup(createElement(TarjetaBase, { avisoId: "x", datos: { comuna: "Santiago", dormitorios: 2, banos: 2, m2: 55, precioUF: 2485, veredicto: "COMPRAR", score: 78, flujoCLP: 33931 }, ficha: f24s, numeroConfirmado: "185", alcanza: true, estado: eb24 }));
      if (!/data-inv2="titulo-depto">Nataniel Cox 185</.test(tb24) || !/class="iv2-chip-tuyo" data-inv2="estado-depto"><i aria-hidden="true"><\/i>Te toca a ti/.test(tb24) || !/data-inv2="estado-titulo">Haz tu oferta</.test(tb24) || !/Franco recomienda UF 2\.905 a 2\.966/.test(tb24)) F("24s · la tarjeta no dice la dirección con su número confirmado, el chip con pulso, qué le toca y el rango");
      const cssS = leer("src/components/invierte-v2/invierte-v2.css");
      if (!/\.iv2-depto-tocable\.iv2-depto-tuyo \{ border: 1\.5px solid #141414; box-shadow:/.test(cssS) || !/@media \(max-width: 1023px\) \{ \.iv2-td \.iv2-td-sintesis \{ display: none; \} \}/.test(cssS)) F("24s · la tarjeta no se levanta con sombra y borde oscuro, o «Lo que ve Franco» sigue en la tarjeta del celular");
      // 25 · (23-nov-2026) LOS REPUBLICADOS: el gemelo con otro id hereda los días y las rebajas del aviso anterior.
      // 25a · La última bajada de la cadena: un cambio de precio de cualquier eslabón o volver más barato; la más reciente gana.
      const b25 = ultimaBajadaCadena([{ fecha: "2026-10-02", precioAntes: 3100, precio: 3050 }], [{ fecha: "2026-11-10", precioViejoUF: 3050, precioNuevoUF: 3000 }]);
      if (b25?.uf !== 50 || b25?.fecha !== "2026-11-10") F(`25a · la republicación más barata no cuenta como la última bajada (${JSON.stringify(b25)})`);
      const b25b = ultimaBajadaCadena([{ fecha: "2026-10-02", precioAntes: 3100, precio: 3050 }], [{ fecha: "2026-11-10", precioViejoUF: 3050, precioNuevoUF: 3130 }]);
      if (b25b?.uf !== 50 || b25b?.fecha !== "2026-10-02") F("25a · la rebaja del aviso anterior no se hereda (o una republicación más cara cuenta como bajada)");
      if (ultimaBajadaCadena([{ fecha: "2026-10-02", precioAntes: 3000, precio: 2990 }], []) !== null) F("25a · una baja de 0,3 % cuenta como bajada (la vara es 0,5 %)");
      if (publicadoDesde([{ vistoDesde: "2026-11-01T00:00:00" }, { vistoDesde: "2026-09-12T00:00:00" }]) !== "2026-09-12T00:00:00" || publicadoDesde([]) !== null) F("25a · los días no cuentan desde el primer eslabón de la cadena");
      // 25b · El criterio aprobado vive en SQL y coincide con el de las constantes: 30 m, mismos dormitorios y baños, m² ±1, precio ±3 %,
      // visto por última vez entre 10 días antes y 1 después; un viejo, un nuevo; plpgsql con plan a medida; el relleno en tramos.
      const sq25 = leer("supabase/migrations/20261201_avisos_gemelos.sql");
      const cuerpo25 = sq25.slice(sq25.indexOf("create or replace function public.registrar_gemelos"), sq25.indexOf("revoke all on function public.registrar_gemelos"));
      if (CRITERIO_GEMELO.radioM !== 30 || CRITERIO_GEMELO.m2 !== 1 || CRITERIO_GEMELO.precioPct !== 3 || CRITERIO_GEMELO.diasAntes !== 10 || CRITERIO_GEMELO.diasDespues !== 1
        || !/st_dwithin\(v\.location::geography, n\.location::geography, 30\)/.test(cuerpo25) || !/v\.dormitorios = n\.dormitorios and abs\(v\.superficie_m2 - n\.superficie_m2\) <= 1/.test(cuerpo25)
        || !/v\.banos is not distinct from n\.banos/.test(cuerpo25) || !/v\.scraped_at between n\.created_at - interval '10 days' and n\.created_at \+ interval '1 day'/.test(cuerpo25)
        || !/\/ n\.precio_uf - 1\) <= 0\.03/.test(cuerpo25) || !/v\.is_active = false/.test(cuerpo25)) F("25b · la función de la noche no aplica el criterio aprobado de los republicados");
      if (!/language plpgsql/.test(cuerpo25) || !/set plan_cache_mode = force_custom_plan/.test(cuerpo25) || !/set search_path = public, pg_temp/.test(cuerpo25) || !/viejo_id\s+uuid not null unique/.test(sq25) || !/select distinct on \(viejo_id\)/.test(cuerpo25)) F("25b · la función no va en plpgsql con plan a medida, o un viejo puede quedar con dos nuevos");
      if (!/registrar_gemelos\('2026-03-01'::timestamp, '2026-06-01'::timestamp\)/.test(sq25) || !/registrar_gemelos\('2026-09-01'::timestamp, null\)/.test(sq25) || /scraped_properties_precios/.test(sq25.replace(/^--.*$/gm, ""))) F("25b · el relleno no va en tramos, o la migración toca scraped_properties_precios");
      // 25c · El cableado: la noche registra los gemelos; las señales del rango leen la cadena entera y guardan sus días.
      const rg25 = codigo("src/lib/invierte-v2/rango-servidor.ts");
      if (!/await admin\.rpc\("registrar_gemelos"\)/.test(codigo("src/lib/invierte-v2/vigilancia-servidor.ts"))) F("25c · la vigilancia de la noche no registra los gemelos");
      if (!/const cadena = await cadenaDe\(admin, avisoId\);/.test(rg25) || !/\.in\("property_id", ids\)\.lt\("delta_pct", -0\.5\)/.test(rg25) || !/const bajada = ultimaBajadaCadena\(/.test(rg25) || !/publicadoDesde: s\.publicadoDesde \?\? null, eslabones: s\.eslabones \?\? 0/.test(rg25)) F("25c · las señales del rango no leen la cadena de republicaciones o no guardan sus días");
      // 26 · (segunda vuelta del rediseño, 23-nov-2026; láminas 3.3, 4.2 y fotos-visor; regla de Fabrizio para los niveles)
      // 26a · LOS TRES NIVELES: botón principal para la persona = «Te toca a ti»; ya avanzó y mueve Franco o quien vende = «En curso»; no
      // pasó nada = «Recién partiendo». Contraoferta y aceptada con visita pendiente son «Te toca a ti»; firmada, presentada, en firme,
      // «En curso».
      const nv = (e: Parameters<typeof estadoEnBase>[0], o: Parameters<typeof estadoEnBase>[3] = null, pre: Parameters<typeof estadoEnBase>[1] = "aprobada") => estadoEnBase(e, pre, null, o).nivel;
      const casos26: [string, string][] = [
        [nv("listo", { estado: "borrador", pisoUF: 1, altoUF: 2 }), "tuyo"], [nv("listo", null), "tuyo"], [nv("sin_preaprobacion", null, "subir"), "tuyo"],
        [nv("listo", { estado: "contraoferta", pisoUF: 1, altoUF: 2, contraofertaUF: 3000 }), "tuyo"], [nv("listo", { estado: "aceptada_sujeta", pisoUF: 1, altoUF: 2, montoUF: 2900 }), "tuyo"],
        [nv("listo", { estado: "firmada", pisoUF: 1, altoUF: 2 }), "curso"], [nv("listo", { estado: "presentada", pisoUF: 1, altoUF: 2 }), "curso"], [nv("listo", { estado: "en_cola", pisoUF: 1, altoUF: 2 }), "curso"],
        [nv("en_firme"), "curso"], [nv("promesa"), "curso"], [nv("escritura"), "curso"],
        [nv("confirmando"), "partiendo"], [nv("no_avanza"), "partiendo"], [nv("sin_preaprobacion", null, "en_revision"), "partiendo"],
      ];
      const malos26 = casos26.map(([a, b], k) => (a === b ? null : `${k}:${a}≠${b}`)).filter(Boolean);
      if (malos26.length) F(`26a · una tarjeta queda en el nivel equivocado (${malos26.join(", ")})`);
      // ⚠ ACTA (23-nov-2026, B4, punto 7 de Fabrizio): sin «día n de 5»: la línea dice cuándo vence (§28a).
      const pres26 = estadoEnBase("listo", "aprobada", null, { estado: "presentada", pisoUF: 1, altoUF: 2, montoUF: 3020, presentadaAt: "2026-11-23T15:00:00Z", vigenteHasta: venceAlTerminar28(new Date("2026-11-23T15:00:00Z")).toISOString() }, new Date("2026-11-24T15:00:00Z"));
      if (pres26.titulo !== "Oferta presentada" || pres26.linea !== "UF 3.020 · vence el sábado 28" || diaVigencia("2026-11-15T12:00:00Z", new Date("2026-11-30T12:00:00Z")) !== 5) F(`26a · la línea de estado en curso no dice el dato que importa (${pres26.linea})`);
      if (estadoEnBase("listo", "aprobada", null, { estado: "aceptada_sujeta", pisoUF: 1, altoUF: 2, montoUF: 2900 }).titulo === "Haz tu oferta") F("26a · una oferta aceptada cae en «Haz tu oferta»");
      // 26b · EL ORDEN: por nivel y, dentro de cada nivel, el más avanzado en el camino primero; a igual paso, en el orden de llegada.
      const o26 = ordenBase([
        { k: "conf", etapa: "confirmando" as const, noAvanzaMotivo: null, oferta: null },
        { k: "pres", etapa: "listo" as const, noAvanzaMotivo: null, oferta: { estado: "presentada", pisoUF: 1, altoUF: 2 } },
        { k: "ofer", etapa: "listo" as const, noAvanzaMotivo: null, oferta: { estado: "borrador", pisoUF: 1, altoUF: 2 } },
        { k: "firme", etapa: "en_firme" as const, noAvanzaMotivo: null, oferta: { estado: "en_firme", pisoUF: 1, altoUF: 2 } },
        { k: "acep", etapa: "listo" as const, noAvanzaMotivo: null, oferta: { estado: "aceptada_sujeta", pisoUF: 1, altoUF: 2 } },
        { k: "firm", etapa: "listo" as const, noAvanzaMotivo: null, oferta: { estado: "firmada", pisoUF: 1, altoUF: 2 } },
      ], "aprobada").map((x) => x.k).join(",");
      if (o26 !== "acep,ofer,firme,pres,firm,conf") F(`26b · el orden de la base no es por nivel y por avance (${o26})`);
      // En pausa y no avanzó van al final de «Recién partiendo» (Fabrizio, 23-nov), aunque hayan llegado antes que el que confirma.
      const o26b = ordenBase([{ k: "noav", etapa: "no_avanza" as const, noAvanzaMotivo: null, oferta: null }, { k: "pausa", etapa: "en_pausa" as const, noAvanzaMotivo: null, oferta: null }, { k: "conf", etapa: "confirmando" as const, noAvanzaMotivo: null, oferta: null }, { k: "ofer", etapa: "listo" as const, noAvanzaMotivo: null, oferta: null }], "aprobada").map((x) => x.k).join(",");
      if (o26b !== "ofer,conf,noav,pausa") F(`26b · en pausa y no avanzó no van al final de «Recién partiendo» (${o26b})`);
      // 26c · EL CAMINO CHICO sale de la misma fuente que el de la página: las dos llaman a caminoDepto con la misma oferta.
      const vb26 = codigo("src/components/invierte-v2/VistaBase.tsx"), vd26 = codigo("src/components/invierte-v2/VistaDepto.tsx");
      if (!/camino=\{caminoDepto\(d\.etapa, d\.oferta, d\.pausaAcuerdo === true\)\}/.test(vb26) || !/const c = caminoDepto\(p\.etapa, p\.oferta \?\? p\.cierre \?\? null, p\.pausaAcuerdo === true\);/.test(vd26) /* ⚠ ACTA (23-nov-2026, B4): la oferta entera, o su cierre (la base ya trae la última ronda) */ || /function caminoChico|const PASOS\b/.test(codigo("src/components/invierte-v2/TarjetaDepto.tsx"))) F("26c · el camino chico de la base no sale de caminoDepto, como el de la página del depto");
      const cam26 = caminoDepto("listo", { estado: "presentada" });
      const cc26 = renderToStaticMarkup(createElement(CaminoChico, { camino: cam26 }));
      if ((cc26.match(/class="iv2-cc-p /g) ?? []).length !== 6 || !/Paso 2 de 6 · Oferta/.test(cc26) || cam26.pasos.map((x) => x.estado).join() !== (cc26.match(/data-estado="(\w+)"/g) ?? []).map((x) => x.slice(13, -1)).join()) F("26c · el camino chico no dibuja los seis puntos del camino de la página con su paso");
      // 26d · La visita que no hubo queda gris hueco; el paso 1 se llama «Confirmar el depto» mientras está en curso; aceptada pasa a la visita.
      const sv26 = caminoDepto("en_firme", { estado: "en_firme", enFirmeComo: "sin_visitar" }), cv26 = caminoDepto("en_firme", { estado: "en_firme", enFirmeComo: "tras_visita" });
      if (sv26.pasos[2].estado !== "omitido" || cv26.pasos[2].estado !== "hecho" || sv26.actual !== 4) F("26d · el camino no distingue la visita que no hubo");
      if (caminoDepto("confirmando", null).pasos[0].t !== "Confirmar el depto" || caminoDepto("listo", null).pasos[0].t !== "Depto confirmado") F("26d · el paso 1 no cambia de nombre cuando ya pasó");
      const ac26 = caminoDepto("listo", { estado: "aceptada_sujeta", montoUF: 2970 });
      if (ac26.actual !== 3 || ac26.pasos[1].estado !== "hecho" || ac26.pasos[2].estado !== "tuyo" || /haz tu oferta/i.test(JSON.stringify(ac26))) F("26d · una oferta aceptada no pasa a la visita (o vuelve a «Haz tu oferta»)");
      // 26e · LO QUE VE FRANCO: la tarjeta sale solo con la lectura guardada; abrir la página no pide una nueva.
      const lec26 = { alerta: { nivel: "ninguna" as const, motivo: null }, larga: [{ etiqueta: "Estado" as const, texto: "Bien." }], corta: ["Uno.", "Dos.", "Tres."] };
      const vf1 = renderToStaticMarkup(createElement(LoQueVeFrancoDepto, { avisoId: "x", lectura: lec26 as never })), vf0 = renderToStaticMarkup(createElement(LoQueVeFrancoDepto, { avisoId: "x", lectura: null }));
      // ⚠ ACTA 15-dic-2026 (paso 6 del recorrido, punto 5): «Ver todo lo que Franco notó» pasa a «Ver todo lo que vimos».
      if (vf0 !== "" || !/<li>Uno\.<\/li><li>Dos\.<\/li><li>Tres\.<\/li>/.test(vf1) || !/data-inv2="ver-todo-franco">Ver todo lo que vimos</.test(vf1)) F("26e · la tarjeta de «Lo que ve Franco» aparece sin lectura, o no trae las tres líneas y «Ver todo»");
      const vfS = codigo("src/components/invierte-v2/LoQueVeFrancoDepto.tsx");
      if (/useLectura|fetch\(|URL_LECTURA/.test(vfS) || !/<LoQueVeFranco avisoId=\{avisoId\} variante="detalles" inicial=\{lectura\} \/>/.test(vfS) || !/<LoQueVeFrancoDepto avisoId=\{p\.avisoId\} lectura=\{p\.ficha\?\.lectura \?\? null\} \/>/.test(vd26)) F("26e · «Lo que ve Franco» en la página puede pedir una lectura nueva, o no usa la guardada");
      if (!/\.iv2-dp-tablero \[data-inv2="lo-que-ve-franco"\] \{ order: 3; \}/.test(leer("src/components/invierte-v2/invierte-v2.css"))) F("26e · en celular «Lo que ve Franco» no va entre la acción y el camino");
      // 26f · LA LUPA: en la base va al lado del enlace de la tarjeta, nunca adentro, y su toque no navega.
      const vbL = leer("src/components/invierte-v2/VistaBase.tsx"), dentroLink = vbL.slice(vbL.indexOf("<Link href={urlDepto(d.avisoId)}"), vbL.indexOf("</Link>", vbL.indexOf("<Link href={urlDepto(d.avisoId)}")));
      if (/LupaFotos|data-inv2="lupa"/.test(dentroLink) || !/<\/Link>\s*\{\/\*[^]*?\*\/\}\s*<LupaFotos avisoId=\{d\.avisoId\}/.test(vbL)) F("26f · la lupa de la base va dentro del enlace (tocarla navegaría al depto)");
      const lupa26 = renderToStaticMarkup(createElement(LupaFotos, { avisoId: "x", n: 3 }));
      if (!/<button type="button" class="iv2-lupa"[^>]*data-inv2="lupa"/.test(lupa26) || renderToStaticMarkup(createElement(LupaFotos, { avisoId: "x", n: 0 })) !== "" || !/onClick=\{\(e\) => \{ e\.preventDefault\(\); e\.stopPropagation\(\); setAbierto\(true\); \}\}/.test(codigo("src/components/invierte-v2/VisorFotos.tsx"))) F("26f · la lupa no es un botón que solo abre el visor (o aparece sin fotos)");
      // 26g · EL VISOR: un solo componente para FotosDepto y FotoPortada; foto completa; las rotas se saltan y no cuentan; una foto, sin flechas.
      if (!/<VisorFotos avisoId=\{avisoId\} n=\{n\} inicio=\{i\}/.test(codigo("src/components/invierte-v2/FotosDepto.tsx")) || !/<LupaFotos avisoId=\{avisoId\} n=\{n\} inicio=\{i\}/.test(codigo("src/components/invierte-v2/TarjetaDepto.tsx"))) F("26g · FotosDepto y FotoPortada no abren el mismo visor");
      if (siguienteSana(0, 1, 4, new Set([1, 2])) !== 3 || siguienteSana(0, -1, 4, new Set([3])) !== 2 || JSON.stringify(cuentaSana(3, 4, new Set([1]))) !== JSON.stringify({ k: 3, total: 3 })) F("26g · el visor no salta las fotos que no cargan o las cuenta");
      if (!/\.iv2-visor-img \{[^}]*object-fit: contain;/.test(leer("src/components/invierte-v2/invierte-v2.css")) || /window\.open|target="_blank"|href=/.test(codigo("src/components/invierte-v2/VisorFotos.tsx"))) F("26g · el visor recorta la foto o saca de la página");
      if (!/\{varias && \(/.test(codigo("src/components/invierte-v2/VisorFotos.tsx"))) F("26g · con una sola foto el visor muestra flechas y miniaturas");
      // ── 27 · LA FICHA Y LAS CUATRO CIFRAS (23-nov-2026; láminas 4.2-ficha-del-depto, 4.2-pagina-del-depto, 3.3-base-tarjetas y 5.1-oferta, y
      // las decisiones de Fabrizio sobre la FASE 0: una sola fuente de números, ninguna cifra se esconde, la marca gris con pocos comparables)
      // 27a · Las cuatro, siempre las mismas y en este orden; la cuarta dice si pone o le sobra y el número va solo, sin partirse.
      const c27: CifrasDepto = { publicadoUF: 3090, arriendoCLP: 540000, capRatePct: 5.13, flujoCLP: -30000, pocosComparables: false };
      if (listaCifras(c27).map((x) => x.clave).join("|") !== "publicado|arriendo|cap-rate|al-mes") F("27a · las cuatro cifras no van en el orden fijo (o falta una)");
      for (const v of ["ficha", "base", "resultado"] as const) {
        const h27 = renderToStaticMarkup(createElement(CuatroCifras, { c: c27, variante: v }));
        const orden = Array.from(h27.matchAll(/data-cifra="([a-z-]+)"/g)).map((m) => m[1]).join("|");
        if (orden !== "publicado|arriendo|cap-rate|al-mes") F(`27a · en ${v} las cifras no son las cuatro en su orden (${orden})`);
        const texto = h27.replace(/<[^>]+>/g, "|");
        if (!texto.includes("UF 3.090") || !texto.includes("$540.000") || !texto.includes("5,1 %") || !texto.includes(CIFRAS_COPY.pones) || !texto.includes("$30.000")) F(`27a · en ${v} falta una cifra o su etiqueta (${texto.replace(/\|+/g, " ")})`);
      }
      if (listaCifras({ ...c27, flujoCLP: 52000 })[3].et !== CIFRAS_COPY.sobran || listaCifras({ ...c27, flujoCLP: 52000 })[3].v !== "$52.000" || listaCifras(c27)[3].v !== "$30.000" || !listaCifras(c27)[3].pones) F("27a · la cuarta cifra no dice «Te sobran al mes» / «Pones al mes» con el número solo");
      if (!/\.iv2-4c-v \{[^}]*white-space: nowrap;/.test(leer("src/components/invierte-v2/invierte-v2.css"))) F("27a · el número de las cifras se puede partir en dos líneas");
      // 27b · UNA SOLA FUENTE: con la ubicación confirmada, las cuatro del motor al publicado (el arriendo también, no el de la noche); sin
      // datos fijos, las del análisis rehecho; sin ubicación, las de la noche. Y las tres pantallas leen esas cifras.
      const conMotor = cifrasDeDepto({ publicadoUF: 3090, arriendoNoche: 400000, flujoNoche: -99999, analisis: { arriendoCLP: 450000, flujoCLP: -88888, motor: MOTOR_MUESTRA }, uf: 40000, comparables: 10 });
      const alPub = cifrasAPrecio(MOTOR_MUESTRA, 3090);
      if (conMotor.arriendoCLP !== MOTOR_MUESTRA.arriendoCLP || conMotor.flujoCLP !== alPub.flujoCLP || conMotor.capRatePct !== alPub.capRatePct) F("27b · con la ubicación confirmada las cuatro cifras no salen todas del motor");
      const sinMotor = cifrasDeDepto({ publicadoUF: 3090, arriendoNoche: 400000, flujoNoche: -99999, analisis: { arriendoCLP: 450000, flujoCLP: -88888 }, uf: 40000, comparables: 10 });
      if (sinMotor.arriendoCLP !== 450000 || sinMotor.flujoCLP !== -88888) F("27b · con la ubicación confirmada el arriendo (o el mes) sale de la noche y no del análisis rehecho");
      const noche = cifrasDeDepto({ publicadoUF: 3090, arriendoNoche: 400000, flujoNoche: -99999, analisis: null, uf: 40000, comparables: 10 });
      if (noche.arriendoCLP !== 400000 || noche.flujoCLP !== -99999 || Math.abs((noche.capRatePct ?? 0) - (400000 * 12) / (3090 * 40000) * 100) > 1e-9) F("27b · sin ubicación confirmada las cifras no son las de la noche");
      if (!/const cifras = cifrasDeDepto\(\{/.test(codigo("src/lib/invierte-v2/ficha-depto-servidor.ts")) || /ficha\.capRatePct = /.test(codigo("src/lib/invierte-v2/depto-pagina-servidor.ts") + codigo("src/lib/invierte-v2/base-servidor.ts"))) F("27b · la ficha no arma las cifras con cifrasDeDepto, o una pantalla le pisa el cap rate con otra fuente");
      if (!/<CuatroCifras c=\{p\.ficha\.cifras\} variante="ficha" \/>/.test(codigo("src/components/invierte-v2/VistaDepto.tsx")) || !/<CuatroCifras c=\{ficha\?\.cifras \?\? sinFicha\(datos\)\} variante="base" \/>/.test(codigo("src/components/invierte-v2/TarjetaDepto.tsx")) || !/<CuatroCifras variante="resultado" c=\{p\.cifrasEntrada/.test(codigo("src/components/invierte-v2/ResultadoOpciones.tsx"))) F("27b · la página, la base o el resultado no dibujan las cuatro cifras con el mismo componente y la misma fuente");
      if (/data-inv2="tres-datos"|data-inv2="cifras-depto"/.test(codigo("src/components/invierte-v2/ResultadoOpciones.tsx") + codigo("src/components/invierte-v2/VistaDepto.tsx"))) F("27b · quedan cifras sueltas fuera del componente único");
      // 27c · EL NÚMERO A OTRO PRECIO ES EL DEL MOTOR: la misma sonda con el precio cambiado; «A este precio» lo dibuja tal cual al monto.
      const p27 = 2936;
      const sonda27 = sondaConPatch(MOTOR_MUESTRA.cuerpo as never, MOTOR_MUESTRA.uf, MOTOR_MUESTRA.mediana as never, new Date(MOTOR_MUESTRA.asOf), { precio: p27 } as never);
      const a27 = cifrasAPrecio(MOTOR_MUESTRA, p27);
      if (a27.flujoCLP !== Math.round(sonda27.metricas?.flujoMensual ?? NaN)) F(`27c · lo que queda al mes a UF ${p27} no es el del motor (${a27.flujoCLP} contra ${sonda27.metricas?.flujoMensual})`);
      if (cifrasAPrecio(MOTOR_MUESTRA, MOTOR_MUESTRA.cuerpo.precio as number).flujoCLP === a27.flujoCLP) F("27c · las cifras no cambian con el precio");
      const of27 = renderToStaticMarkup(createElement(OfertaForm, { avisoId: "x", urlFirmar: "/f", postura: "negocia_poco", pisoUF: 2905, recomendadoUF: 2936, altoUF: 2966, publicadoUF: 3090, razones: [], avisoFuertePct: 10, montoInicial: p27, motor: MOTOR_MUESTRA }));
      const cap27 = of27.match(/data-inv2="cap-a-precio">([^<]+)</)?.[1] ?? "";
      const mes27 = of27.match(/data-inv2="mes-a-precio">([^<]+)</)?.[1] ?? "";
      if (!cap27 || cap27 !== pctCifra(a27.capRatePct) || mes27 !== clpCifra(a27.flujoCLP)) F(`27c · «A este precio» no muestra las cifras del motor al monto (${cap27} · ${mes27})`);
      if (!of27.includes(CIFRAS_COPY.alPublicado(alPub.capRatePct, alPub.flujoCLP))) F("27c · «A este precio» no trae la línea del precio publicado");
      if (/data-inv2="a-este-precio"/.test(renderToStaticMarkup(createElement(OfertaForm, { avisoId: "x", urlFirmar: "/f", postura: "negocia_poco", pisoUF: 2905, recomendadoUF: 2936, altoUF: 2966, publicadoUF: 3090, razones: [], avisoFuertePct: 10, montoInicial: p27 })))) F("27c · sin datos fijos del motor, «A este precio» inventa números");
      // 27d · EL BLOQUE DE LA OFERTA: viva (firmada, en cola, presentada, contraoferta) a su monto; acordada (aceptada, en firme) al acordado.
      const b27 = bloqueOfertaCifras(MOTOR_MUESTRA, { estado: "presentada", montoUF: 2930 }, 3090);
      const b27a = bloqueOfertaCifras(MOTOR_MUESTRA, { estado: "en_firme", montoUF: 2930, precioFinalUF: 2950 }, 3090);
      if (b27?.tipo !== "oferta" || b27.a.precioUF !== 2930 || b27.a.flujoCLP !== cifrasAPrecio(MOTOR_MUESTRA, 2930).flujoCLP || b27.publicado.flujoCLP !== alPub.flujoCLP) F("27d · con una oferta viva el bloque no da las cifras del motor a su monto");
      if (b27a?.tipo !== "acordado" || b27a.a.precioUF !== 2950) F("27d · con precio acordado el bloque no usa ese precio");
      if (bloqueOfertaCifras(MOTOR_MUESTRA, { estado: "borrador", montoUF: null }, 3090) !== null || bloqueOfertaCifras(MOTOR_MUESTRA, { estado: "sin_acuerdo", montoUF: 2930 }, 3090) !== null || bloqueOfertaCifras(null, { estado: "firmada", montoUF: 2930 }, 3090) !== null) F("27d · el bloque aparece sin oferta viva o sin datos fijos del motor");
      if (!/bloqueOferta: bloqueOfertaCifras\(u\?\.analisis\?\.motor \?\? null, oferta,/.test(codigo("src/lib/invierte-v2/depto-pagina-servidor.ts"))) F("27d · la página no arma el bloque de la oferta con el motor del depto");
      // 27e · POCOS ARRIENDOS COMPARABLES: ninguna cifra se esconde (Fabrizio, 23-nov-2026); va la marca gris debajo; el bloque de la oferta igual.
      if (!pocosComparables(5) || pocosComparables(6) || pocosComparables(null)) F("27e · la marca de pocos comparables no corta en 6");
      const h27p = renderToStaticMarkup(createElement(CuatroCifras, { c: { ...c27, pocosComparables: true }, variante: "ficha" }));
      if (!h27p.includes(CIFRAS_COPY.pocos) || !h27p.includes("$540.000") || !h27p.includes("5,1 %") || /Sin dato suficiente/.test(h27p)) F("27e · con pocos comparables se esconde una cifra o falta la marca gris");
      if (renderToStaticMarkup(createElement(CuatroCifras, { c: c27, variante: "ficha" })).includes(CIFRAS_COPY.pocos)) F("27e · la marca gris aparece con suficientes comparables");
      if (!/comparables = m2 \? await arriendosDeSuTamano\(admin, \{ lat: punto\.lat, lng: punto\.lng, radio: fila\.arriendo\.radio \?\? 1000, m2 \}\) : null;/.test(codigo("src/lib/invierte-v2/depto-servidor.ts"))) F("27e · al confirmar la ubicación no se cuentan los arriendos de su tamaño en el punto real");
      // 27f · LOS DATOS FIJOS son la misma cuenta que el precio a Comprar (negociar.ts › cuerpoDeCandidato), guardados al confirmar.
      if (!/const body = cuerpoDeCandidato\(c, piePct, cfg, combo\);/.test(codigo("src/lib/avisos/negociar.ts")) || !/const cuerpo = cuerpoDeCandidato\(candidato, 20, cfg\);/.test(codigo("src/lib/invierte-v2/depto-servidor.ts")) || !/motor, comparables,/.test(codigo("src/lib/invierte-v2/depto-servidor.ts"))) F("27f · los datos fijos del motor no son la misma cuenta que el precio a Comprar, o no se guardan al confirmar");
      if (!/motor=\{esMotorFijo\(p\.ubicacion\?\.analisis\?\.motor\) \? p\.ubicacion\.analisis\.motor : null\}/.test(codigo("src/app/invierte/depto/[avisoId]/oferta/page.tsx"))) F("27f · la pantalla de la oferta no recibe los datos fijos del depto");
      // 27g · LO QUE VE FRANCO v14: no recibe ni repite las cifras de la ficha; cita solo números de la publicación o de nuestros datos.
      const n27 = numerosLectura('{"descripcion":"Gastos comunes $95.000, piso 7, construido en 2012"} {"superficie_m2":58.4,"dormitorios":2,"metro":{"minutos_a_pie":5}}');
      // ⚠ ACTA (30-nov-2026, asesoría e2): la línea «Edificio» nueva subió la versión a 15 (tier ASESORIA §30.4); acá, que no baje de 14.
      if (VERSION_LECTURA15 < 14) F("27g · la versión de la lectura no subió a 14");
      if (reglaDescarte17("Listo para arrendar y te sobran $113.241 al mes.", n27) !== "cifra_ficha" || reglaDescarte17("La cocina pide inversión antes de capturar el 6,4 % bruto.", n27) !== "cifra_ficha" || reglaDescarte17("Cap rate de 5,7 %, con cocina original.", n27) !== "cifra_ficha") F("27g · la red deja pasar una cifra de la ficha");
      if (reglaDescarte17("Según la publicación, los gastos comunes son $95.000.", n27) !== null || reglaDescarte17("Es un piso 7 de 58,4 m², con el metro a 5 minutos a pie.", n27) !== null || reglaDescarte17("Edificio de 2012, según la publicación.", n27) !== null) F("27g · la red bota un número que viene en la publicación o en nuestros datos");
      if (reglaDescarte17("Los gastos comunes son $120.000.", n27) !== "pesos" || reglaDescarte17("Tiene 64 m² útiles.", n27) !== "inventado" || reglaDescarte17("El metro queda a 12 minutos.", n27) !== "inventado") F("27g · la red deja pasar un número inventado");
      const lf27 = codigo("src/lib/invierte-v2/lectura-franco-servidor.ts") + codigo("src/lib/invierte-v2/lectura-franco-ia.ts");
      if (/cap_rate_bruto|capRatePct\(|NÚMEROS DE LA TARJETA|flujo_20 as number/.test(lf27) || !/const numeros = numerosDe\(`\$\{JSON\.stringify\(publicacion\)\} \$\{JSON\.stringify\(datos\)\}`\);/.test(lf27) || !/sanearConRegistro\(JSON\.parse\(txt\), \{ fotosCompletas: completas, numeros: e\.numeros \}\)/.test(lf27)) F("27g · la lectura todavía recibe las cifras de la ficha, o el saneado no recibe los números de la publicación y nuestros datos");
      if (!/No las repitas ni las estimes, y no hables de cap rate, rentabilidad ni de lo que deja al mes\. Los únicos números que puedes citar son los que vienen en la publicación o en nuestros datos \(metros, piso, año, gastos comunes publicados, minutos al metro\)/.test(INSTRUCCION_LECTURA_FRANCO) || !/La primera línea es la SÍNTESIS/.test(INSTRUCCION_LECTURA_FRANCO) || /cap rate bruto, lo que deja o pide al mes y el veredicto\), tal cual/.test(INSTRUCCION_LECTURA_FRANCO)) F("27g · la instrucción no prohíbe las cifras de la ficha o no limita los números a la publicación y nuestros datos");
      // ── 28 · B4, PRESENTAR Y RESPONDER (23-nov-2026; láminas 4.2-estados, 5.2 y 4.2-cuando-no-hay-acuerdo; LEEME y respuesta de Fabrizio)
      // 28a · LA VIGENCIA: días de calendario en Santiago; presentada el lunes 23 (a cualquier hora) vence al terminar el sábado 28; el
      // último día dice «Vence hoy»; la tarea de insistir sale al empezar el tercer día.
      const lun10 = new Date("2026-11-23T13:00:00Z"), lun2359 = new Date("2026-11-24T02:59:00Z"), mar0001 = new Date("2026-11-24T03:01:00Z");
      const fin28 = new Date("2026-11-29T03:00:00Z");
      if (venceAlTerminar28(lun10).getTime() !== fin28.getTime() || venceAlTerminar28(lun2359).getTime() !== fin28.getTime()) F(`28a · presentada el lunes 23 no vence al terminar el sábado 28 (${venceAlTerminar28(lun10).toISOString()})`);
      if (venceAlTerminar28(mar0001).getTime() !== new Date("2026-11-30T03:00:00Z").getTime()) F("28a · presentada el martes 24 a las 00:01 no vence al terminar el domingo 29");
      if (lineaVence(fin28, new Date("2026-11-28T20:00:00Z")).vence !== "Vence hoy" || lineaVence(fin28, new Date("2026-11-27T20:00:00Z")).vence !== "Vence el sábado 28" || lineaVence(fin28, new Date("2026-11-27T20:00:00Z")).quedan !== "queda 1 día" || lineaVence(fin28, new Date("2026-11-24T12:00:00Z")).quedan !== "quedan 4 días" || !lineaVence(fin28, new Date("2026-11-29T03:00:01Z")).vencida) F("28a · la línea de la vigencia no dice «Vence el sábado 28 · quedan n días» o «Vence hoy» el último día");
      if (insistirDesde(lun10).getTime() !== new Date("2026-11-26T03:00:00Z").getTime()) F(`28a · la tarea de insistir no sale al empezar el tercer día (${insistirDesde(lun10).toISOString()})`);
      const base28 = estadoEnBase("listo", "aprobada", null, { estado: "presentada", pisoUF: 1, altoUF: 2, montoUF: 3020, presentadaAt: lun10.toISOString(), vigenteHasta: fin28.toISOString() }, new Date("2026-11-28T15:00:00Z"));
      if (base28.linea !== "UF 3.020 · vence hoy" || /día \d de 5/.test(base28.linea)) F(`28a · la línea de la base no dice cuándo vence (${base28.linea})`);
      // 28b · LO QUE SUGIERE FRANCO: dentro o bajo el borde alto, aceptar; encima, el punto medio con tope en el borde alto (en un Ajusta,
      // el precio a Comprar); nunca menos que la oferta anterior de la persona. El admin lo corrige solo entre la oferta y lo que piden.
      const sg = (o: number, c: number, a: number, comprar: number | null = null) => sugerenciaFranco({ ofertaUF: o, contraofertaUF: c, altoUF: a, comprarUF: comprar });
      if (JSON.stringify(sg(2936, 2960, 2966)) !== JSON.stringify({ montoUF: 2960, accion: "aceptar" }) || JSON.stringify(sg(2936, 2966, 2966)) !== JSON.stringify({ montoUF: 2966, accion: "aceptar" })) F("28b · con la contraoferta dentro del rango, Franco no sugiere aceptar");
      if (JSON.stringify(sg(2936, 3010, 2966)) !== JSON.stringify({ montoUF: 2966, accion: "proponer" }) || JSON.stringify(sg(2936, 2980, 2966)) !== JSON.stringify({ montoUF: 2958, accion: "proponer" })) F(`28b · sobre el rango, Franco no sugiere el punto medio con tope en el borde alto (${JSON.stringify(sg(2936, 3010, 2966))})`);
      if (sg(2980, 3100, 2966).montoUF !== 2980) F(`28b · Franco sugiere menos que la oferta anterior de la persona (${sg(2980, 3100, 2966).montoUF})`);
      if (sg(2936, 3100, 2966, 3000).montoUF !== 3000 || sg(2936, 3010, 2966, 3100).montoUF !== 2973) F("28b · en un Ajusta supuestos el tope no es el precio al que vuelve a Comprar");
      if (!sugerenciaValida(2950, 2936, 3010) || sugerenciaValida(2930, 2936, 3010) || sugerenciaValida(3011, 2936, 3010)) F("28b · la corrección del admin acepta un monto bajo la oferta o sobre lo que piden");
      // ⚠ ACTA (24-nov-2026, la visita antes del precio): «nunca menos que la oferta anterior» pasa a «nunca menos, salvo después de una
      // visita cuyo reporte nombra un arreglo concreto»; entonces el piso es el del rango recalculado (bajarHasta).
      if (JSON.stringify(sugerenciaFranco({ ofertaUF: 2936, contraofertaUF: 3010, altoUF: 2935, bajarHasta: 2874 })) !== JSON.stringify({ montoUF: 2935, accion: "proponer" }) || sugerenciaFranco({ ofertaUF: 2936, contraofertaUF: 3010, altoUF: 2935 }).montoUF !== 2936) F("28b · con una visita con arreglo Franco no puede sugerir bajo la oferta (o sin visita sí puede)");
      if (!sugerenciaValida(2900, 2936, 3010, 2874) || sugerenciaValida(2870, 2936, 3010, 2874) || sugerenciaValida(2900, 2936, 3010)) F("28b · la corrección del admin no respeta el piso de la visita (o baja de la oferta sin visita)");
      if (!/sugerida_uf: sugerida!\.montoUF, sugerida_regla_uf: sugerida!\.montoUF, sugerida_fuente: "regla"/.test(codigo("src/lib/invierte-v2/b4-servidor.ts")) || !/sugerida_fuente: "admin", sugerida_por: quien\.id/.test(codigo("src/lib/invierte-v2/b4-servidor.ts"))) F("28b · la sugerencia no guarda lo que dio la regla, o la corrección no deja quién la hizo");
      // 28c · NINGÚN MONTO NUEVO SE SALTA «REVISA Y FIRMA»: aceptar, proponer, otro monto y reactivar llevan a la firma; firmar exige la casilla.
      const rc28 = codigo("src/components/invierte-v2/ResponderContraoferta.tsx");
      if (!/const firmaSug = urlFirmaRonda\(/.test(rc28) || !/const firmaEllos = urlFirmaRonda\(/.test(rc28) || /fetch\(|accion: "firmar/.test(rc28) || !/\$\{urlOferta\(d\.avisoId\)\}\?desde=/.test(rc28)) F("28c · responder la contraoferta firma sin pasar por «Revisa y firma»");
      const b4s = codigo("src/lib/invierte-v2/b4-servidor.ts");
      if (!/export async function firmarRonda\([^]*?\{\s*if \(pedido\.acepto !== true\) return \{ ok: false, error: "casilla" \};/.test(b4s) || !/texto_sha256: sha256\(texto\), acepto_casilla: true/.test(b4s)) F("28c · una ronda nueva se firma sin la casilla o sin guardar el texto firmado");
      if (!/body: JSON\.stringify\(desdeId \? \{ accion: "firmar_ronda", avisoId, desdeId, montoUF, acepto: true, leyo, retirarOtra, \.\.\.firme \}/.test(codigo("src/components/invierte-v2/FirmaOfertaForm.tsx"))) F("28c · la firma de una ronda no sale de «Revisa y firma»");
      const r28 = { estado: "contraoferta", montoUF: 2936, contraofertaUF: 3010, contraofertaVence: "2026-11-27T03:00:00Z", sinAcuerdoMotivo: null, respuestaTardia: null, respuestaTardiaUF: null, tardiaDecision: null };
      const rd28 = rondaDesde(r28, new Date("2026-11-25T12:00:00Z"));
      if (!rd28 || rd28.minUF !== 2936 || rd28.maxUF !== 3010 || rondaDesde(r28, new Date("2026-11-27T03:00:01Z")) !== null) F("28c · proponer otro monto no va entre la oferta anterior y lo que piden, o deja responder una contraoferta vencida");
      // ⚠ ACTA (24-nov-2026): con una visita cuyo reporte coincide, igual; con un arreglo, el piso baja al del rango recalculado.
      const ahora28c = new Date("2026-11-25T12:00:00Z");
      if (rondaDesde({ ...r28, visita: visitaMuestra("coincide") }, ahora28c)?.minUF !== 2936 || rondaDesde({ ...r28, visita: visitaMuestra("arreglo") }, ahora28c)?.minUF !== 2874 || rondaDesde({ ...r28, visita: visitaMuestra("arreglo", "pedida") }, ahora28c)?.minUF !== 2936) F("28c · bajar de la oferta anterior se permite sin un reporte publicado con un arreglo (o no se permite con él)");
      // 28d · UNA A LA VEZ: firmada, en cola, presentada, contraoferta y aceptada cuentan como vivas; con otra viva, la nueva queda en cola y
      // aceptar exige elegir con cuál se queda.
      if (OFERTAS_VIVAS.join("|") !== "firmada|en_cola|presentada|contraoferta|aceptada_sujeta" || !/const VIVAS: readonly string\[\] = OFERTAS_VIVAS;/.test(codigo("src/lib/invierte-v2/rango-servidor.ts")) || !/const estado = \(viva \?\? \[\]\)\.length \? "en_cola" : "firmada";/.test(codigo("src/lib/invierte-v2/rango-servidor.ts"))) F("28d · dos ofertas pueden quedar vivas a la vez (firmada no cuenta, o la nueva no queda en cola)");
      if (!/if \(\(tipo === "aceptar" \|\| tipo === "reactivar"\) && otrasVivas\.length\) \{\s*if \(pedido\.retirarOtra !== true\) return \{ ok: false, error: "otra_viva" \};/.test(b4s) || !/const quedaEnCola = \(tipo === "proponer" \|\| tipo === "volver" \|\| tipo === "ajustar"\) && otrasVivas\.length > 0/.test(b4s)) F("28d · aceptar con otra oferta viva no pide elegir, o un monto nuevo no queda en cola");
      if (!/in\("estado", \["firmada", "presentada", "contraoferta", "aceptada_sujeta"\]\)\.limit\(1\);\s*if \(\(vivas \?\? \[\]\)\.length\) return null;/.test(b4s)) F("28d · la cola pasa a «por presentar» con otra oferta viva");
      // 28e · RETIRARLA: hasta antes de «Oferta en firme»; desde en firme no hay botón (y la base lo impide).
      if (esRetirable("en_firme") || !RETIRABLES.includes("aceptada_sujeta") || !RETIRABLES.includes("contraoferta") || RETIRABLES.join("|") !== "firmada|en_cola|presentada|contraoferta|aceptada_sujeta") F("28e · se puede retirar una oferta en firme (o no se puede retirar antes)");
      if (!/if \(!esRetirable\(desde\)\) return \{ ok: false, error: "estado" \};/.test(b4s) || !/retirada_desde in \('firmada', 'en_cola', 'presentada', 'contraoferta', 'aceptada_sujeta'\)/.test(leer("supabase/migrations/20261202_invierte_b4.sql"))) F("28e · retirar no exige un estado retirable, o la migración deja retirar desde en firme");
      // 28f · FUERA DE PLAZO: la respuesta se carga, pero la oferta no se reactiva sin la confirmación de la persona (su firma).
      const st28 = stubB4({ id: "of-1", user_id: "u-1", aviso_id: "av-1", estado: "sin_acuerdo", sin_acuerdo_motivo: "vencida", respuesta_tardia: null, monto_uf: 2936, senales: { alto: 2966 }, techo_uf: 3090, es_prueba: true }, "persona@x.cl");
      const rr28 = await registrarRespuesta(st28.sb, { id: "admin-1", email: "admin@x.cl" }, "of-1", { tipo: "aceptada" }, null, new Date("2026-11-30T12:00:00Z"));
      const up28 = st28.escrito.filter((x) => x.t === "inv_ofertas" && x.op === "update");
      if (!rr28.ok || !rr28.fueraDePlazo || up28.length !== 1 || "estado" in up28[0].v || up28[0].v.respuesta_tardia !== "aceptada_sujeta" || "tardia_decision" in up28[0].v) F(`28f · una respuesta fuera de plazo reactiva la oferta sin la confirmación de la persona (${JSON.stringify(up28.map((x) => x.v))})`);
      if (!/if \(desde\.estado === "sin_acuerdo" && desde\.respuesta_tardia\) await admin\.from\(T_OF\)\.update\(\{ tardia_decision: "reactivar"/.test(b4s)) F("28f · reactivar no queda anotado al firmar la ronda nueva");
      // 28g · LOS CORREOS: mientras el modo sea «lista», solo a las cuentas de la lista; un correo nunca sale a una cuenta fuera de ella.
      let enviados28 = 0;
      const deps28 = { correo: async () => { enviados28++; return { ok: true }; }, puedeRecibir: async (e: string) => puedeRecibirCopia("lista", new Set(["lista@x.cl"]), e) };
      const fila28 = { id: "of-2", user_id: "u-2", aviso_id: "av-2", monto_uf: 2936, es_prueba: true };
      await avisarPersona(stubB4(null, "fuera@x.cl").sb, deps28, fila28, "presentada");
      if (enviados28 !== 0) F("28g · un correo de la oferta sale a una cuenta fuera de la lista");
      await avisarPersona(stubB4(null, "lista@x.cl").sb, deps28, fila28, "presentada");
      if (enviados28 !== 1) F("28g · el correo de la oferta no sale a una cuenta de la lista");
      if (!/puedeRecibir: async \(email\) => \{ const \{ modo, lista \} = await estadoInterruptor\(\); return puedeRecibirCopia\(modo, lista, email\); \}/.test(codigo("src/lib/invierte-v2/b4-avisos.ts"))) F("28g · los avisos de B4 no usan el interruptor (modo y lista)");
      // 28h · EL WHATSAPP: solo cuando le toca actuar, como tarea del admin con enlace wa.me (sin enviar nada).
      const stw = stubB4(null, "lista@x.cl");
      await avisarPersona(stw.sb, null, fila28, "contraoferta", { otroUF: 3010 });
      const tw = stw.escrito.filter((x) => x.t === "inv_tareas" && x.op === "insert");
      const stp = stubB4(null, "lista@x.cl");
      await avisarPersona(stp.sb, null, fila28, "presentada");
      if (tw.length !== 1 || tw[0].v.tipo !== "enviar_whatsapp" || stp.escrito.some((x) => x.t === "inv_tareas")) F("28h · el WhatsApp no queda como tarea cuando le toca actuar, o queda cuando no");
      // 28i · LOS ESTADOS DE LA PERSONA: aceptada sin los botones de B5; la contraoferta con «Responder»; los cuatro cierres sin «No seguir».
      const ac28 = loQueSigue("listo", "aprobada", "/p", { estado: "aceptada_sujeta", postura: "negocia_poco", pisoUF: 2905, altoUF: 2966, montoUF: 2966 }, "/o", { avisoId: "x" });
      // ⚠ ACTA (24-nov-2026, la visita antes del precio): la aceptada sin visita trae «Pedir la visita» (rojo) y «Confirmar sin visitar»
      // como enlace con confirmación; antes las prohibía (la visita era de B5).
      if (!ac28 || ac28.boton || ac28.botonAccion?.tipo !== "pedir_visita" || ac28.botonAccion.texto !== "Pedir la visita" || ac28.secundarioAccion?.tipo !== "confirmar_sin_visitar" || ac28.chip !== "Te toca a ti" || ac28.texto !== "Antes de cerrar el acuerdo, mira el depto.") F("28i · la aceptada sin visita no trae «Pedir la visita» en rojo y «Confirmar sin visitar» como enlace");
      const co28 = loQueSigue("listo", "aprobada", "/p", { estado: "contraoferta", postura: "negocia_poco", pisoUF: 2905, altoUF: 2966, montoUF: 2936, contraofertaUF: 3010, sugeridaUF: 2966 }, "/o", { avisoId: "x" });
      // ⚠ ACTA (24-nov-2026): una contraoferta sin visita tiene la visita como botón principal; responder sin visitar queda de segundo.
      if (co28?.boton || co28?.botonAccion?.tipo !== "pedir_visita" || co28.botonAccion.texto !== "Visitar antes de responder" || co28.secundario?.texto !== "Responder sin visitar" || co28.secundario.href !== "/invierte/depto/x/contraoferta?sinVisitar=1" || co28.cifras?.map((c) => c.et).join("|") !== "Tú|Franco sugiere") F("28i · una contraoferta sin visita cuyo botón principal no es la visita (o sin sus cifras y «Responder sin visitar»)");
      // ⚠ ACTA (24-nov-2026, Fabrizio, sin redundancia): con el título «Piden UF X», las cifras son Tú y Franco sugiere; «Ellos» se fue.
      const cierres28 = [{ estado: "sin_acuerdo", sinAcuerdoMotivo: "rechazada" }, { estado: "sin_acuerdo", sinAcuerdoMotivo: "vencida" }, { estado: "sin_acuerdo", sinAcuerdoMotivo: "vencida", respuestaTardia: "aceptada_sujeta" }, { estado: "retirada" }].map((x) => cuandoNoHayAcuerdo({ postura: "negocia_poco", pisoUF: 1, altoUF: 2, montoUF: 2936, id: "c", ...x }, "x", null));
      if (cierres28.some((c) => !c) || /No seguir/.test(JSON.stringify(cierres28)) || cierres28.map((c) => c?.titulo).join("|") !== [B4_COPY.rechazadaT, B4_COPY.vencidaT, B4_COPY.tardiaT("UF 2.936"), B4_COPY.retiradaT].join("|")) F("28i · los cuatro cierres no son los de la lámina, o traen «No seguir»");
      if (cierres28[3]?.boton || cierres28[3]?.chip !== "Sin oferta" || cierres28[0]?.boton?.href !== "/invierte/depto/x/oferta") F("28i · la retirada lleva botón rojo, o «Hacer otra oferta» no abre la oferta");
      if (cierreDe({ estado: "sin_acuerdo", sinAcuerdoMotivo: "vencida", respuestaTardia: "aceptada_sujeta", tardiaDecision: "no_gracias" }) !== "no_gracias") F("28i · «No, gracias» no cierra la respuesta fuera de plazo");
      if (B4_COPY.noAceptar !== "No aceptar la contraoferta" || !/accion=\{d\.fueraDePlazo \? "no_aceptar_tardia" : "no_aceptar"\}/.test(rc28)) F("28i · responder la contraoferta no trae «No aceptar la contraoferta»");
      // 28j · LA NOCHE: vence lo presentado y las contraofertas que pasaron su plazo, deja la tarea de insistir y pasa la cola; corre en el cron.
      if (!/eq\("estado", "presentada"\)\.lte\("vigente_hasta", iso\)/.test(b4s) || !/eq\("estado", "contraoferta"\)\.lte\("contraoferta_vence", iso\)/.test(b4s) || !/insistirDesde\(new Date\(f\.presentada_at as string\)\)\.getTime\(\) > ahora\.getTime\(\)/.test(b4s) || !/await promoverCola\(admin, f\.user_id as string, deps\);/.test(b4s) || !/const ofertas = await nocheB4\(admin, DEPS_AVISO_B4, ahora\)/.test(codigo("src/app/api/cron/invierte-vigilar/route.ts"))) F("28j · la noche no vence, no deja la tarea de insistir, no pasa la cola o no corre en el cron");
      // 28k · LA PASADA A MANO (24-nov-2026, para probar B4 en el preview antes del merge): nunca en producción, solo con ofertas de prueba.
      const filaP = { id: "of-3", user_id: "u-3", aviso_id: "av-3", estado: "presentada", vigente_hasta: "2026-11-20T03:00:00Z", presentada_at: "2026-11-14T12:00:00Z", monto_uf: 2936, es_prueba: true };
      if (pasadaManualPermitida("production") || !pasadaManualPermitida("preview") || !pasadaManualPermitida(undefined)) F("28k · la pasada a mano se permite en producción (o no en el preview)");
      const pr28 = await pasadaDeUnaOferta(stubB4(filaP, "x@x.cl").sb, null, "of-3", "pasada", new Date("2026-11-24T12:00:00Z"), "production");
      const np28 = await pasadaDeUnaOferta(stubB4({ ...filaP, es_prueba: false }, "x@x.cl").sb, null, "of-3", "pasada", new Date("2026-11-24T12:00:00Z"), "preview");
      if (pr28.ok || (!pr28.ok && pr28.error !== "produccion") || np28.ok || (!np28.ok && np28.error !== "no_es_prueba")) F("28k · la pasada a mano corre en producción o sobre una oferta real");
      const stP = stubB4(filaP, "x@x.cl");
      const ok28 = await pasadaDeUnaOferta(stP.sb, null, "of-3", "pasada", new Date("2026-11-24T12:00:00Z"), "preview");
      if (!ok28.ok || ok28.hizo !== "vencida" || !stP.escrito.some((x) => x.t === "inv_ofertas" && x.v.estado === "sin_acuerdo" && x.v.sin_acuerdo_motivo === "vencida")) F("28k · la pasada a mano no vence una presentada que pasó su plazo");
      if (!/pruebas=\{process\.env\.VERCEL_ENV !== "production"\} esPrueba=\{d\.es_prueba === true\}/.test(codigo("src/app/admin/invierte-v2/[userId]/page.tsx")) || !/\{pruebas && esPrueba && \(o\.estado === "presentada" \|\| o\.estado === "contraoferta"\) && \(/.test(codigo("src/app/admin/invierte-v2/controles.tsx")) || !/status: r\.error === "produccion" \? 404/.test(codigo("src/app/api/admin/invierte-v2/route.ts"))) F("28k · los botones de la pasada a mano se ven en producción, o la ruta no la rechaza ahí");
      // 28l · LO QUE VE FRANCO: una versión menor no pisa a una mayor (el trigger de 20261203, para que producción en 13 no pague por rehacer las 14).
      const mig28 = leer("supabase/migrations/20261203_lecturas_franco_sin_bajar_version.sql");
      if (!/if new\.version is not null and old\.version is not null and new\.version < old\.version then\s*raise exception/.test(mig28) || !/before update of version on public\.lecturas_franco/.test(mig28) || !/if \(marca\.error\) return \{ estado: "error" \};/.test(codigo("src/lib/invierte-v2/lectura-franco-servidor.ts"))) F("28l · una lectura de versión menor puede pisar a una mayor (o la marca no corta antes de llamar al modelo)");
      // ── 29 · LO QUE SE TRABÓ EN EL PREVIEW (24-nov-2026, prueba de Fabrizio sobre 715d5df2) ──────────────────────────────────────────
      // 29a · EL CASO EXACTO: contraoferta de UF 2.440, fecha y nota vacías, sobre una oferta presentada (oferta 2.361, piso 2.336,
      // recomendado 2.361, techo 2.485, borde alto 2.386), pedida como la pide el panel. Antes, la ruta la mandaba a la «respuesta» de B2.
      const fp29 = { id: "715d5df2-62a3-4882-86dc-3e443a2bbd4f", user_id: "u-f", aviso_id: "a67843d8-dae1-4844-aa01-326c9141b8b2", estado: "presentada", monto_uf: 2361, piso_uf: 2336, recomendado_uf: 2361, techo_uf: 2485, publicado_uf: 2485.33, senales: { alto: 2386 }, presentada_at: "2026-11-23T20:04:57Z", vigente_hasta: "2026-11-29T03:00:00Z", es_prueba: true };
      const st29 = stubB4(fp29, "fuera@x.cl");
      const cuerpo29 = (codigo("src/app/admin/invierte-v2/controles.tsx").match(/enviar\(\{ accion: "(oferta_respuesta)", tipo, montoUF: Number\(monto\.replace\(\/\\D\/g, ""\)\), nota, vence: vence \|\| null \}\)/) ?? [])[1];
      const r29 = await accionOfertaAdmin(st29.sb, { id: "admin-1", email: "admin@x.cl" }, { accion: cuerpo29 ?? "respuesta", ofertaId: fp29.id, tipo: "contraoferta", montoUF: Number("2440".replace(/\D/g, "")), nota: "", vence: null }, null, new Date("2026-11-23T20:07:00Z"));
      const up29 = st29.escrito.find((x) => x.t === "inv_ofertas" && x.op === "update")?.v ?? {};
      if (!r29.ok || up29.estado !== "contraoferta" || up29.contraoferta_uf !== 2440 || up29.sugerida_uf !== 2386 || up29.contraoferta_nota !== null || up29.contraoferta_vence !== "2026-11-29T03:00:00.000Z") F(`29a · la contraoferta de UF 2.440 con fecha y nota vacías sobre la oferta presentada no se guarda como en el preview (${JSON.stringify(r29)} · ${JSON.stringify(up29)})`);
      // 29b · NINGUNA ACCIÓN DEL PANEL CHOCA con otra de la ruta del admin: todas con «oferta_», todas despachadas por accionOfertaAdmin.
      const rutaAdm = codigo("src/app/api/admin/invierte-v2/route.ts");
      const nombres29 = rutaAdm.split("\n").filter((l) => /^ {2}if \(accion === "/.test(l)) /* solo las de primer nivel: «aprobar» se repite anidada a propósito */.flatMap((l) => Array.from(l.matchAll(/accion === "([a-z_]+)"/g)).map((m) => m[1]));
      const repetidos29 = nombres29.filter((n, i) => nombres29.indexOf(n) !== i);
      const delPanel29 = Array.from(codigo("src/app/admin/invierte-v2/controles.tsx").slice(codigo("src/app/admin/invierte-v2/controles.tsx").indexOf("export function OfertaAdmin")).matchAll(/accion: "([a-z_]+)"/g)).map((m) => m[1]);
      if (repetidos29.length || nombres29.some((n) => (ACCIONES_OFERTA_ADMIN as readonly string[]).includes(n)) || !delPanel29.length || delPanel29.some((n) => !(ACCIONES_OFERTA_ADMIN as readonly string[]).includes(n)) || !/if \(esAccionOfertaAdmin\(accion\) \|\| esAccionVisitaAdmin\(accion\)\) \{/.test(rutaAdm) || nombres29.some((n) => (ACCIONES_VISITA_ADMIN as readonly string[]).includes(n)) || Array.from(codigo("src/app/admin/invierte-v2/visita-admin.tsx").matchAll(/accion: "([a-z_]+)"/g)).some((m) => !(ACCIONES_VISITA_ADMIN as readonly string[]).includes(m[1]))) F(`29b · una acción del panel de la oferta choca con otra de la ruta del admin o no la despacha B4 (${[...repetidos29, ...delPanel29].join(", ")})`);
      // 29c · EL MOTIVO EN UNA LÍNEA: ningún error del panel dice solo «No se guardó»; cada código que devuelve B4 tiene su texto.
      const codigos29 = Array.from(new Set(Array.from(codigo("src/lib/invierte-v2/b4-servidor.ts").matchAll(/error: "([a-z_]+)"/g)).map((m) => m[1]))).concat("excepcion", "red");
      if (codigos29.some((c) => !MOTIVOS_ADMIN_OFERTA[c]) || motivoAdminOferta("raro") === "No se guardó" || !/if \(!x\.ok\) \{ setEstado\(motivoAdminOferta\(x\.error\)\); return; \}/.test(codigo("src/app/admin/invierte-v2/controles.tsx")) || /"No se guardó"/.test(codigo("src/app/admin/invierte-v2/controles.tsx").slice(codigo("src/app/admin/invierte-v2/controles.tsx").indexOf("export function OfertaAdmin")))) F(`29c · un error del panel de la oferta queda sin motivo (${codigos29.filter((c) => !MOTIVOS_ADMIN_OFERTA[c]).join(", ")})`);
      // 29d · SENTRY: cada error de una acción de la oferta en el admin queda reportado, también una excepción.
      if (!/if \(!r\.ok\) \{\s*captureApiError\(new Error\(`admin Invierte \$\{accion\}: \$\{r\.error\}`\)/.test(rutaAdm) || !/\} catch \(e\) \{\s*captureApiError\(e, \{ ruta: "POST \/api\/admin\/invierte-v2"/.test(rutaAdm)) F("29d · un error de una acción del admin de Invierte no queda en Sentry");
      // 29e · UN CORREO QUE NO SALE QUEDA REGISTRADO (con el motivo) y el panel lo muestra.
      const st29e = stubB4(null, "lista@x.cl");
      await avisarPersona(st29e.sb, { correo: async () => ({ ok: false, motivo: "sin-llave" }), puedeRecibir: async () => true }, { id: "of-9", user_id: "u-9", aviso_id: "av-9", monto_uf: 2361, es_prueba: true }, "presentada");
      const bit29 = st29e.escrito.find((x) => x.t === "inv_bitacora" && x.op === "insert")?.v as Record<string, unknown> | undefined;
      const det29 = (bit29?.detalle ?? {}) as Record<string, unknown>;
      if (bit29?.accion !== "aviso_oferta" || det29.correo !== "no_salio" || det29.motivo !== "sin-llave" || det29.evento !== "presentada") F(`29e · un correo de B4 que no sale no queda registrado con su motivo (${JSON.stringify(bit29)})`);
      if (!/data-admin="inv2-avisos-oferta"/.test(codigo("src/app/admin/invierte-v2/controles.tsx")) || !/eq\("accion", "aviso_oferta"\)/.test(codigo("src/app/admin/invierte-v2/[userId]/page.tsx"))) F("29e · el panel de la oferta no muestra los correos que no salieron");
      // 29f · EL VENCIMIENTO EN EL PANEL: «vence al terminar el sábado 28», no la medianoche del domingo.
      if (venceAlTerminarTexto(new Date("2026-11-29T03:00:00Z")) !== "vence al terminar el sábado 28" || !/\$\{venceAlTerminarTexto\(new Date\(o\.vigenteHasta\)\)\}/.test(codigo("src/app/admin/invierte-v2/controles.tsx"))) F(`29f · el panel no dice «vence al terminar el sábado 28» (${venceAlTerminarTexto(new Date("2026-11-29T03:00:00Z"))})`);
      // ── 30 · LOS TÍTULOS EN FRASE COMPLETA Y A QUIEN VENDE NUNCA «VENDEDOR» NI «CORREDOR» (24-nov-2026, LEEME visita antes del precio) ──
      {
        const ah30 = new Date("2026-11-24T15:00:00Z");
        const o30 = (x: Record<string, unknown>) => ({ postura: "asegura" as const, pisoUF: 2800, altoUF: 2950, montoUF: 2936, id: "o30", firmadaAt: "2026-11-23T15:00:00Z", ...x }) as Parameters<typeof cuandoNoHayAcuerdo>[0];
        const s30 = (x: Record<string, unknown>) => loQueSigue("listo", "aprobada", "/pre", o30(x), "/oferta", { avisoId: "a30", ahora: ah30 });
        // 30a · Los títulos del LEEME, tal como están escritos.
        const esperados30: [Record<string, unknown>, string][] = [
          [{ estado: "firmada" }, "Franco va a presentar tu oferta a quien vende"],
          [{ estado: "firmada", tipoRonda: "proponer" }, "Franco va a presentar tu nueva oferta a quien vende"],
          [{ estado: "presentada", presentadaAt: "2026-11-23T15:00:00Z", vigenteHasta: "2026-11-29T03:00:00Z" }, "Franco presentó tu oferta. Esperamos la respuesta"],
          [{ estado: "firmada", tipoRonda: "aceptar" }, "Franco le está avisando a quien vende que aceptaste"],
          [{ estado: "contraoferta", contraofertaUF: 3010, sugeridaUF: 2966 }, "Piden UF 3.010"],
        ];
        for (const [x, t] of esperados30) if (s30(x)?.titulo !== t) F(`30a · «Lo que sigue» en ${JSON.stringify(x)} no dice «${t}» (dice «${s30(x)?.titulo}»)`);
        if (s30({ estado: "firmada" })?.texto !== "Va por escrito. Te avisamos apenas esté presentada.") F("30a · la oferta firmada no dice el texto de la lámina");
        // 30b · El camino: la visita deja de decir «Opcional»; antes de la respuesta, «Después de la respuesta».
        const cam30 = (x: Record<string, unknown> | null, etapa: Parameters<typeof caminoDepto>[0] = "listo") => caminoDepto(etapa, x ? (o30(x) as unknown as Parameters<typeof caminoDepto>[1]) : null);
        if (cam30({ estado: "firmada" }).pasos[1].s !== "Firmada · Franco la va a presentar" || cam30({ estado: "firmada", tipoRonda: "proponer" }).pasos[1].s !== "Nueva oferta · Franco la va a presentar" || cam30({ estado: "contraoferta", contraofertaUF: 3010 }).pasos[1].s !== "Contraoferta · te toca a ti") F("30b · el camino de la oferta no dice el subtítulo de la lámina");
        const pre30 = cam30({ estado: "presentada" }).pasos[2];
        if (pre30.s !== "Después de la respuesta" || pre30.corto !== "Después de la respuesta") F(`30b · antes de la respuesta la visita no dice «Después de la respuesta» (${JSON.stringify(pre30)})`);
        // 30c · Ningún texto que ve la persona le dice «vendedor» ni «corredor» a quien vende: «Lo que sigue», el camino, la tarjeta de la
        // base, los textos de B4, los correos y los WhatsApp de la oferta, en todos los estados.
        const estados30: Record<string, unknown>[] = [
          { estado: "borrador", publicadoUF: 3090 }, ...esperados30.map(([x]) => x), { estado: "en_cola" }, { estado: "aceptada_sujeta" }, { estado: "firmada", tipoRonda: "reactivar" },
          { estado: "sin_acuerdo", sinAcuerdoMotivo: "rechazada", respuestaAt: "2026-11-24T12:00:00Z" }, { estado: "sin_acuerdo", sinAcuerdoMotivo: "vencida", vigenteHasta: "2026-11-24T03:00:00Z" },
          { estado: "sin_acuerdo", sinAcuerdoMotivo: "vencida", respuesta: "contraoferta", contraofertaUF: 3010 }, { estado: "sin_acuerdo", sinAcuerdoMotivo: "vencida", respuestaTardia: "aceptada", respuestaTardiaUF: 2936 },
          { estado: "sin_acuerdo", sinAcuerdoMotivo: "vencida", respuestaTardia: "contraoferta", contraofertaUF: 3010 }, { estado: "sin_acuerdo", sinAcuerdoMotivo: "vencida", respuestaTardia: "aceptada", tardiaDecision: "no_gracias" },
          { estado: "retirada", retiradaAt: "2026-11-24T12:00:00Z" },
          // La visita (24-nov-2026): pedida, quien vende que no espera, visitada (coincide y con arreglo), y el ajuste.
          { estado: "contraoferta", contraofertaUF: 3010, sugeridaUF: 2966, contraofertaVence: "2026-11-27T03:00:00Z", visita: visitaMuestra("coincide", "pedida") },
          { estado: "contraoferta", contraofertaUF: 3010, sugeridaUF: 2966, contraofertaVence: "2026-11-27T03:00:00Z", visita: visitaMuestra("coincide", "pedida"), mantenerRespuesta: "acepta" },
          { estado: "contraoferta", contraofertaUF: 3010, sugeridaUF: 2966, contraofertaVence: "2026-11-27T03:00:00Z", visita: visitaMuestra("coincide", "pedida"), mantenerRespuesta: "no_acepta" },
          { estado: "contraoferta", contraofertaUF: 3010, sugeridaUF: 2966, contraofertaVence: "2026-11-27T03:00:00Z", visita: visitaMuestra("coincide"), mantenerRespuesta: "acepta" },
          { estado: "contraoferta", contraofertaUF: 3010, sugeridaUF: 2935, contraofertaVence: "2026-11-27T03:00:00Z", visita: visitaMuestra("arreglo") },
          { estado: "aceptada_sujeta", visita: visitaMuestra("coincide", "pedida") }, { estado: "aceptada_sujeta", visita: visitaMuestra("coincide") }, { estado: "aceptada_sujeta", visita: visitaMuestra("aceptada") },
          { estado: "firmada", tipoRonda: "ajustar", anteriorMontoUF: 2966, visita: visitaMuestra("arreglo") },
          // Después de la visita, toda oferta es en firme (24-nov-2026).
          { estado: "firmada", sujetaAVisita: false, visita: visitaMuestra("arreglo") }, { estado: "firmada", tipoRonda: "aceptar", sujetaAVisita: false, visita: visitaMuestra("arreglo") },
          { estado: "presentada", sujetaAVisita: false, presentadaAt: "2026-11-23T15:00:00Z", vigenteHasta: "2026-11-29T03:00:00Z", visita: visitaMuestra("arreglo") },
        ];
        const textos30: string[] = [];
        const juntar = (v: unknown) => { if (v != null) textos30.push(typeof v === "string" ? v : JSON.stringify(v)); };
        for (const x of estados30) {
          juntar(s30(x)); juntar(cuandoNoHayAcuerdo(o30(x), "a30", { titulo: "otro depto" }, ah30)); juntar(cam30(x));
          juntar(estadoEnBase("listo", "aprobada", null, o30(x) as unknown as Parameters<typeof estadoEnBase>[3], ah30));
        }
        for (const etapa of ["confirmando", "sin_preaprobacion", "en_firme", "promesa", "escritura", "inscrito", "en_pausa", "no_avanza"] as const) {
          for (const pre of ["aprobada", "en_revision", "por_corregir", "sin_documento"] as const) {
            juntar(loQueSigue(etapa, pre as Parameters<typeof loQueSigue>[1], "/pre", null, "/oferta", { avisoId: "a30", ahora: ah30 }));
            juntar(estadoEnBase(etapa, pre as Parameters<typeof estadoEnBase>[1], null, null, ah30));
          }
          juntar(cam30(null, etapa));
        }
        for (const v of Object.values(B4_COPY)) juntar(typeof v === "function" ? (v as (a: string) => string)("UF 1") : v);
        for (const v of Object.values(VISITA_COPY)) juntar(typeof v === "function" ? (v as (a: string | number) => string)("el jueves 26") : v);
        const d30 = { depto: "Av. Grecia 1250", montoUF: 2936, otroUF: 3010, vence: "Vence el sábado 28" };
        for (const c of Object.values(CORREO_OFERTA)) { juntar(c.asunto); juntar(c.boton); juntar(c.parrafo(d30)); }
        for (const w of Object.values(WHATSAPP_OFERTA)) if (w) juntar(w(d30));
        const malos30 = textos30.filter((t) => /vendedor|corredor/i.test(t));
        if (textos30.length < 60) F(`30c · el censo de textos quedó corto (${textos30.length}): no mide lo que dice`);
        if (malos30.length) F(`30c · un texto que ve la persona dice «vendedor» o «corredor»: ${malos30[0].slice(0, 160)}`);

      // ── 31 · SIN REDUNDANCIA (24-nov-2026, regla permanente de Fabrizio): cada línea de una tarjeta aporta un dato nuevo. Si el título
      // o una cifra ya lo dicen, la línea no va. El guard compara cada frase de la tarjeta contra su título por raíces (5 letras, sin
      // tildes ni palabras vacías): si 60 % o más de sus palabras ya están en el título, o si repite una cifra de la tarjeta, sobra.
      // Medido el 24-nov sobre las 77 tarjetas de todos los estados: 0 marcadas; el caso real de Fabrizio da 0,8.
      {
        const VACIAS31 = new Set("a al de del el la las los lo le les que y o en con por para su sus tu tus un una es se ya te mi no si me nos esta este esto hay muy mas".split(" "));
        const raices31 = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/uf\s?[\d.]+/g, " ").split(/[^a-zñ0-9]+/).filter((w) => w.length >= 3 && !VACIAS31.has(w)).map((w) => w.slice(0, 5));
        const frases31 = (t: string) => t.split(/(?<=[.?!])\s+|\s·\s/).map((x) => x.trim()).filter(Boolean);
        const repite31 = (titulo: string, linea: string) => { const T = new Set(raices31(titulo)); const L = raices31(linea); return L.length ? L.filter((w) => T.has(w)).length / L.length : 0; };
        type Tarjeta31 = { donde: string; titulo: string; lineas: string[]; cifras: string[] };
        const deSigue = (donde: string, l: ReturnType<typeof loQueSigue>): Tarjeta31[] => l ? [{ donde, titulo: l.titulo, lineas: [l.texto, l.nota, l.aviso].filter((t): t is string => !!t).flatMap(frases31), cifras: (l.cifras ?? []).map((c) => c.v) }] : [];
        const sobra31 = (t: Tarjeta31) => t.lineas.filter((ln) => repite31(t.titulo, ln) >= 0.6 || t.cifras.some((c) => ln.includes(c)));
        // 31a · El caso real: «Franco le está avisando a quien vende que aceptaste» no lleva debajo «Le avisamos a quien vende que aceptas
        // su precio»; queda «Sigue sujeta a tu visita.», y la cifra es «Precio aceptado».
        if (repite31("Franco le está avisando a quien vende que aceptaste", "Le avisamos a quien vende que aceptas su precio.") < 0.6) F("31a · el guard no marca el caso real de Fabrizio");
        const ac31 = s30({ estado: "firmada", tipoRonda: "aceptar" });
        if (ac31?.texto !== "Sigue sujeta a tu visita." || JSON.stringify(ac31?.cifras) !== JSON.stringify([{ et: "Precio aceptado", v: "UF 2.936" }])) F(`31a · la tarjeta de «aceptaste» repite el título o no rotula «Precio aceptado» (${JSON.stringify(ac31)})`);
        // 31b · La regla en general: Lo que sigue, los cierres y la tarjeta de la base, en todos los estados.
        const tarjetas31: Tarjeta31[] = [];
        for (const x of estados30) {
          tarjetas31.push(...deSigue(`sigue ${JSON.stringify(x)}`, s30(x)), ...deSigue(`cierre ${JSON.stringify(x)}`, cuandoNoHayAcuerdo(o30(x), "a30", null, ah30)));
          const b = estadoEnBase("listo", "aprobada", null, o30(x) as unknown as Parameters<typeof estadoEnBase>[3], ah30);
          tarjetas31.push({ donde: `base ${JSON.stringify(x)}`, titulo: b.titulo ?? "", lineas: frases31(b.linea), cifras: [] });
        }
        for (const etapa of ["confirmando", "sin_preaprobacion", "en_firme", "promesa", "escritura", "inscrito", "en_pausa", "no_avanza"] as const) {
          for (const pre of ["aprobada", "en_revision", "por_corregir", "sin_documento"] as const) {
            tarjetas31.push(...deSigue(`sigue ${etapa}/${pre}`, loQueSigue(etapa, pre as Parameters<typeof loQueSigue>[1], "/pre", null, "/oferta", { avisoId: "a30", ahora: ah30 })));
            const b = estadoEnBase(etapa, pre as Parameters<typeof estadoEnBase>[1], null, null, ah30);
            tarjetas31.push({ donde: `base ${etapa}/${pre}`, titulo: b.titulo ?? "", lineas: frases31(b.linea), cifras: [] });
          }
        }
        if (tarjetas31.length < 60 || tarjetas31.filter((t) => t.lineas.length).length < 40) F(`31b · el censo de tarjetas quedó corto (${tarjetas31.length}): no mide lo que dice`);
        const malas31 = tarjetas31.flatMap((t) => sobra31(t).map((ln) => `${t.donde}: «${t.titulo}» / «${ln}»`));
        if (malas31.length) F(`31b · una línea repite el título o una cifra de su tarjeta (${malas31.length}): ${malas31[0].slice(0, 220)}`);
        // 31c · El camino chico de la base no repite el título de la tarjeta cuando es el nombre del paso; la pantalla de la contraoferta
        // (cuyo título no dice «fuera de plazo») conserva la frase entera, y «Lo que sigue» (cuyo título sí lo dice) solo lo nuevo.
        const cf31 = renderToStaticMarkup(createElement(CaminoChico, { camino: caminoDepto("en_firme", { estado: "en_firme" }), titulo: "Oferta en firme" }));
        const co31 = renderToStaticMarkup(createElement(CaminoChico, { camino: caminoDepto("listo", { estado: "presentada" }), titulo: "Oferta presentada" }));
        if (/Oferta en firme/.test(cf31) || !/Paso 4 de 6/.test(cf31) || !/Paso 2 de 6 · Oferta/.test(co31) || !/titulo=\{estado\.titulo \?\? null\}/.test(codigo("src/components/invierte-v2/TarjetaDepto.tsx"))) F("31c · el camino chico repite el título de la tarjeta (o pierde el nombre cuando no lo repite)");
        if (B4_COPY.fueraDePlazo !== "Llegó fuera de plazo, tu oferta ya no te obliga." || !/\{B\.fueraDePlazo\}/.test(codigo("src/components/invierte-v2/ResponderContraoferta.tsx")) || cuandoNoHayAcuerdo(o30({ estado: "sin_acuerdo", sinAcuerdoMotivo: "vencida", respuestaTardia: "contraoferta", contraofertaUF: 3010, sugeridaUF: 2966 }), "a30", null, ah30)?.texto !== "Tu oferta ya no te obliga.") F("31c · la frase de fuera de plazo se perdió en la contraoferta o sobra en «Lo que sigue»");

        // ── 32 · LA VISITA ANTES DE CERRAR EL PRECIO (24-nov-2026; paquete «visita antes del precio» y las decisiones de Fabrizio) ──
        const cam32 = (x: Record<string, unknown>) => caminoDepto("listo", o30(x) as unknown as Parameters<typeof caminoDepto>[1]);
        const co32 = { estado: "contraoferta", contraofertaUF: 3010, sugeridaUF: 2966, contraofertaVence: "2026-11-27T03:00:00Z" };
        // 32a · Los títulos del LEEME y los estados de las láminas 4.2-estados y 4.2-la-visita.
        const pedida32 = s30({ ...co32, visita: visitaMuestra("coincide", "pedida"), mantenerRespuesta: "acepta" });
        if (pedida32?.titulo !== "Franco está coordinando tu visita" || pedida32.chip !== "Franco está en eso" || pedida32.botonAccion || pedida32.boton || pedida32.secundario?.texto !== "Responder sin visitar" || pedida32.cifras?.map((c) => c.et).join("|") !== "Piden|Se mantiene hasta") F(`32a · la visita pedida con contraoferta no es la de la lámina (${JSON.stringify(pedida32)})`);
        const noEspera32 = s30({ ...co32, visita: visitaMuestra("coincide", "pedida"), mantenerRespuesta: "no_acepta" });
        if (noEspera32?.titulo !== "Quien vende no puede esperar la visita" || noEspera32.texto !== "La contraoferta vence el jueves 26." || noEspera32.boton?.texto !== "Responder" || noEspera32.chip !== "Te toca a ti") F(`32a · si quien vende no puede esperar, no dice lo que decidió Fabrizio con «Responder» en rojo (${JSON.stringify(noEspera32)})`);
        const visitoCo32 = s30({ ...co32, visita: visitaMuestra("coincide"), mantenerRespuesta: "acepta" });
        if (visitoCo32?.titulo !== "Ya visitaste: piden UF 3.010" || visitoCo32.boton?.texto !== "Responder" || visitoCo32.reporte?.linea !== "El estado coincide con las fotos" || visitoCo32.reporte.arreglo || visitoCo32.reporte.href !== "/invierte/depto/a30/visita" || visitoCo32.nota !== "Se mantiene hasta el jueves 26") F(`32a · visitaste con contraoferta no trae la línea del reporte y «Responder» (${JSON.stringify(visitoCo32)})`);
        // 32b · Aceptada y visitada: tres salidas si el reporte nombra un arreglo; dos si coincide (decisión 2). El aviso de «en firme» siempre.
        const conAj32 = s30({ estado: "aceptada_sujeta", montoUF: 2966, visita: visitaMuestra("aceptada") }), sinAj32 = s30({ estado: "aceptada_sujeta", montoUF: 2966, visita: visitaMuestra("coincide") });
        if (conAj32?.titulo !== "Ya visitaste: ¿confirmas UF 2.966?" || conAj32.botonAccion?.tipo !== "confirmar" || conAj32.botonAccion.texto !== "Confirmar UF 2.966" || conAj32.secundario?.texto !== "Ajustar el precio con lo que viste" || !/\/oferta\?desde=o30&monto=2936$/.test(conAj32.secundario.href) || conAj32.retirarTexto !== "Retirar mi oferta" || conAj32.nota !== "Al confirmar hay acuerdo y ya no se puede retirar.") F(`32b · aceptada y visitada con un arreglo no trae las tres salidas de la lámina (${JSON.stringify(conAj32)})`);
        if (sinAj32?.secundario || sinAj32?.botonAccion?.tipo !== "confirmar" || !sinAj32.acciones?.includes("retirar") || sinAj32.nota !== "Al confirmar hay acuerdo y ya no se puede retirar.") F("32b · si la visita coincide con las fotos aparece «Ajustar el precio» (o faltan Confirmar, Retirar o el aviso)");
        const aj32 = s30({ estado: "firmada", tipoRonda: "ajustar", montoUF: 2900, anteriorMontoUF: 2966 });
        if (aj32?.titulo !== "Franco va a presentar tu nueva oferta a quien vende" || aj32.texto !== "Va con el reporte de la visita como respaldo." || JSON.stringify(aj32.cifras) !== JSON.stringify([{ et: "Nueva oferta", v: "UF 2.900" }, { et: "Antes", v: "UF 2.966" }])) F(`32b · «Ajustaste el precio» no es el de la lámina (${JSON.stringify(aj32)})`);
        // 32c · El camino: la visita deja de decir «Opcional»; recomendada antes de responder, Franco la coordina, hecha con su fecha.
        const v32 = visitaMuestra("coincide"), fecha32 = new Intl.DateTimeFormat("es-CL", { timeZone: "America/Santiago", day: "numeric", month: "short" }).format(new Date(v32.visitadaAt!)).replace(".", "");
        if (cam32(co32).pasos[2].s !== "Recomendada antes de responder" || cam32({ ...co32, visita: visitaMuestra("coincide", "pedida") }).pasos[1].s !== "Contraoferta · espera tu visita" || cam32({ ...co32, visita: visitaMuestra("coincide", "pedida") }).pasos[2].s !== "Franco la está coordinando") F("32c · el camino de la contraoferta no recomienda la visita o no dice que Franco la coordina");
        const hecha32 = cam32({ ...co32, visita: v32 }), ac32 = cam32({ estado: "aceptada_sujeta", montoUF: 2966 }), acv32 = cam32({ estado: "aceptada_sujeta", montoUF: 2966, visita: visitaMuestra("aceptada") });
        if (hecha32.pasos[2].estado !== "hecho" || !/^Hecha el /.test(hecha32.pasos[2].s ?? "") || ac32.pasos[2].s !== "Te toca a ti: pedirla o confirmar sin visitar" || acv32.actual !== 4 || acv32.pasos[3].s !== "Te toca a ti: confirmar, ajustar o retirar" || acv32.pasos[2].estado !== "hecho") F(`32c · el camino de la visita hecha o de la aceptada no es el de la lámina (${JSON.stringify([hecha32.pasos[2], ac32.pasos[2], acv32.pasos[3]])} · ${fecha32})`);
        if (/Opcional/.test(JSON.stringify([co32, { estado: "presentada" }, { estado: "firmada" }].map((x) => cam32(x))))) F("32c · la visita todavía dice «Opcional»");
        // 32d · LA SUGERENCIA CAMBIA cuando el reporte nombra un arreglo que no se veía (decisión 1): suma su punto, el rango baja con la
        // misma regla y lo que sugiere Franco baja; uno que ya se veía en las fotos no suma; coincide, queda igual.
        const pts32 = (enFotos: boolean) => [{ tema: "Baños", texto: "Filtración en el cielo", arreglo: true, enFotos }];
        if (puntosVisita({ estadoFotos: null, arreglosFotos: [], reporte: "arreglos_menores", puntos: pts32(false) }) !== 1 || puntosVisita({ estadoFotos: "arreglos_menores", arreglosFotos: ["piso manchado"], reporte: "arreglos_menores", puntos: pts32(true) }) !== 0 || puntosVisita({ estadoFotos: "arreglos_menores", arreglosFotos: ["piso manchado"], reporte: "arreglos_menores", puntos: pts32(false) }) !== 1 || puntosVisita({ estadoFotos: "arreglos_menores", arreglosFotos: ["x"], reporte: "remodelacion", puntos: pts32(false) }) !== 2 || puntosVisita({ estadoFotos: null, arreglosFotos: [], reporte: "coincide", puntos: [] }) !== 0) F("32d · el punto de la visita no es el de la decisión 1 (nuevo suma uno; el de las fotos no suma; remodelación descuenta lo ya sumado)");
        const r32 = rangoTrasVisita({ publicadoUF: 3090, descuentoPct: 5, comprarUF: null, pisoUF: 2905, altoUF: 2966 }, 1), r32s = rangoTrasVisita({ publicadoUF: 3090, descuentoPct: 5, comprarUF: null, pisoUF: 2905, altoUF: 2966 }, 0);
        const antes32 = sugerenciaFranco({ ofertaUF: 2936, contraofertaUF: 3010, altoUF: 2966 }).montoUF, despues32 = sugerenciaFranco({ ofertaUF: 2936, contraofertaUF: 3010, altoUF: r32.altoUF, bajarHasta: r32.pisoUF }).montoUF;
        if (!(r32.altoUF < 2966 && r32.pisoUF < 2905) || r32s.altoUF !== 2966 || r32s.pisoUF !== 2905 || !(despues32 < antes32) || ajusteSugerido(2966, r32.altoUF) !== Math.min(2965, r32.altoUF)) F(`32d · la sugerencia de Franco no cambia cuando el reporte nombra un arreglo (${antes32} → ${despues32}; ${JSON.stringify(r32)})`);
        const pr32 = codigo("src/lib/invierte-v2/visita-servidor.ts");
        if (!/despues = delta > 0 \? sugerenciaFranco\(\{ ofertaUF: o\.montoUF, contraofertaUF: o\.contraofertaUF, altoUF: rango\.altoUF, comprarUF: o\.comprarUF, bajarHasta: rango\.pisoUF \}\)\.montoUF : antes;/.test(pr32) || !/sugerida_uf: despues, sugerida_regla_uf: despues, sugerida_fuente: "regla", sugerida_regla_version: REGLA_SUGERENCIA, sugerida_visita_id: visitaId/.test(pr32)) F("32d · publicar el reporte no recalcula lo que sugiere Franco con el rango nuevo, o no lo guarda con la visita de respaldo");
        // 32e · UNA OFERTA MENOR QUE LA ANTERIOR SIN UN REPORTE CON UN ARREGLO CONCRETO: no se puede (el código y la base).
        const ac32e = { estado: "aceptada_sujeta", montoUF: 2966, contraofertaUF: null, contraofertaVence: null, sinAcuerdoMotivo: null, respuestaTardia: null, respuestaTardiaUF: null, tardiaDecision: null };
        if (rondaDesde(ac32e) !== null || rondaDesde({ ...ac32e, visita: visitaMuestra("coincide") }) !== null || rondaDesde({ ...ac32e, visita: visitaMuestra("arreglo", "pedida") }) !== null || JSON.stringify(rondaDesde({ ...ac32e, visita: visitaMuestra("aceptada") })) !== JSON.stringify({ tipo: "ajustar", minUF: 2874, maxUF: 2965, aceptaUF: null })) F("32e · el ajuste bajo lo aceptado se permite sin un reporte publicado con un arreglo (o no se permite con él)");
        const b4s32 = codigo("src/lib/invierte-v2/b4-servidor.ts");
        if (!/const vista = \{ \.\.\.ofertaDeFila\(desde\), visita: await visitaParaRonda\(admin, d\.id\) \};\s*const r = rondaDesde\(vista, ahora\);/.test(b4s32) || !/if \(!\(monto >= r\.minUF && monto <= r\.maxUF\)/.test(b4s32) || !/visita_id: vista\.visita && vista\.visita\.estado === "reporte_publicado" \? vista\.visita\.id : null,/.test(b4s32)) F("32e · firmar una ronda no pasa por la regla de la visita o no guarda la visita que la respalda");
        if (!/new\.monto_uf < v_anterior and not exists \(\s*select 1 from public\.inv_visitas v\s*where v\.id = new\.visita_id and v\.depto_id = new\.depto_id and v\.user_id = new\.user_id\s*and v\.estado = 'reporte_publicado' and cardinality\(v\.reporte_arreglos\) > 0\)/.test(codigo("supabase/migrations/20261204_invierte_visita.sql"))) F("32e · la migración perdió el trigger que impide bajar de la oferta anterior sin una visita con un arreglo");
        // 32f · CONFIRMAR EN FIRME SIN LA CONFIRMACIÓN EXPLÍCITA: el servidor lo rechaza antes de tocar la base; la pantalla pasa por la ventana.
        const intocable32 = new Proxy({}, { get: () => { throw new Error("tocó la base"); } }) as never;
        let rf32: unknown;
        try { rf32 = await confirmarEnFirme(intocable32, { id: "u", email: null }, "a", {}, null); } catch (e) { rf32 = { tocada: String(e) }; }
        let rf32b: unknown;
        try { rf32b = await confirmarEnFirme(intocable32, { id: "u", email: null }, "a", { confirmo: "true" }, null); } catch (e) { rf32b = { tocada: String(e) }; }
        if (JSON.stringify(rf32) !== JSON.stringify({ ok: false, error: "confirmacion" }) || JSON.stringify(rf32b) !== JSON.stringify({ ok: false, error: "confirmacion" })) F(`32f · confirmar en firme sin la confirmación explícita no se rechaza antes de tocar la base (${JSON.stringify([rf32, rf32b])})`);
        const av32 = codigo("src/components/invierte-v2/AccionesVisita.tsx");
        if (!/const conConfirmacion = tipo !== "pedir_visita";/.test(av32) || !/onClick=\{\(\) => \(conConfirmacion \? setConfirmar\(true\) : void hacer\(\)\)\}/.test(av32) || !/\{ accion: "confirmar_en_firme", avisoId, confirmo: true \}/.test(av32) || !/confirmarEnFirme\(createServiceClient\(\), u, b\.avisoId, \{ confirmo: b\.confirmo \}/.test(codigo("src/app/api/invierte-v2/oferta/route.ts"))) F("32f · «Confirmar» o «Confirmar sin visitar» envían sin pasar por la ventana de confirmación");
        // 32g · Pedir la visita solo avisa a Franco (decisión 5): ningún texto dice que Franco puede ir por la persona.
        if (/puede ir por ti|va por ti|lo visite por/i.test(textos30.join(" ") + JSON.stringify(VISITA_COPY))) F("32g · un texto dice que Franco puede ir por la persona (depende de quién hace la visita)");
        // ── 33 · LOS TRES DUDOSOS QUE DECIDIÓ FABRIZIO (24-nov-2026, sin redundancia) ──
        // 33a · «Haz tu oferta»: la barra chica sin los rótulos de abajo; la de la pantalla de la oferta, con ellos.
        const barraChica33 = renderToStaticMarkup(createElement(BarraRango, { chica: true, pisoUF: 2905, altoUF: 2966, publicadoUF: 3090, fuerteUF: 2800, montoUF: 2936, etiqueta: "Recomendado UF 2.936" }));
        const barraGrande33 = renderToStaticMarkup(createElement(BarraRango, { pisoUF: 2905, altoUF: 2966, publicadoUF: 3090, fuerteUF: 2800, montoUF: 2936, etiqueta: "Recomendado UF 2.936" }));
        if (/iv2-barra-rotulos/.test(barraChica33) || !/Recomendado UF 2\.936/.test(barraChica33) || !/iv2-barra-rotulos/.test(barraGrande33) || !/Franco recomienda/.test(barraGrande33)) F("33a · la barra chica de «Haz tu oferta» trae los rótulos (o la de la oferta los perdió, o la chica perdió la píldora del recomendado)");
        // 33b · La presentada: la cifra «Vence» y la barra; debajo, solo «Te avisamos apenas respondan».
        const pres33 = s30({ estado: "presentada", presentadaAt: "2026-11-23T15:00:00Z", vigenteHasta: "2026-11-29T03:00:00Z" });
        if (pres33?.texto !== "Te avisamos apenas respondan" || !pres33.cifras?.some((c) => c.et === "Vence") || pres33.vigencia == null || /Quedan|quedan/.test(JSON.stringify(pres33))) F(`33b · la presentada repite el plazo («Quedan n días») o perdió la cifra o la barra (${JSON.stringify(pres33)})`);
        // 33c · La contraoferta: sin «Ellos» en las cifras (el título lo dice); después de la visita, «Ya visitaste: piden UF X».
        const sinEllos33 = [s30(co32), s30({ ...co32, visita: visitaMuestra("coincide") }), cuandoNoHayAcuerdo(o30({ estado: "sin_acuerdo", sinAcuerdoMotivo: "vencida", respuestaTardia: "contraoferta", contraofertaUF: 3010, sugeridaUF: 2966 }), "a30", null, ah30)];
        if (sinEllos33.some((x) => !x || x.cifras?.map((c) => c.et).join("|") !== "Tú|Franco sugiere") || sinEllos33[1]?.titulo !== "Ya visitaste: piden UF 3.010") F(`33c · la contraoferta repite lo que piden en la cifra «Ellos» (o el título de después de la visita no lo dice) (${JSON.stringify(sinEllos33.map((x) => [x?.titulo, x?.cifras]))})`);
        // ── 34 · DESPUÉS DE LA VISITA, TODA OFERTA ES EN FIRME (24-nov-2026; lámina 5.1b y respuestas de Fabrizio) ──
        // 34a · La regla: con el reporte de la visita publicado, nace en firme; antes de visitar (o con la visita solo pedida), sujeta.
        if (naceEnFirme(null) || naceEnFirme(visitaMuestra("coincide", "pedida")) || !naceEnFirme(visitaMuestra("coincide")) || !naceEnFirme(visitaMuestra("arreglo"))) F("34a · nace en firme sin reporte publicado, o sujeta a visita con él");
        // 34b · Las dos firmas usan la regla: cualquier ronda (también volver, reactivar, ajustar) y otra oferta después de retirar. Exigen la
        // segunda casilla y guardan que nació en firme, la visita, la versión propia y la confirmación.
        const rs34 = codigo("src/lib/invierte-v2/rango-servidor.ts"), b4s34 = codigo("src/lib/invierte-v2/b4-servidor.ts");
        for (const [nombre, src, visita] of [["firmarOferta", rs34, "p\\.visita"], ["firmarRonda", b4s34, "vista\\.visita"]] as const) {
          const ok34 = new RegExp(`const enFirme = naceEnFirme\\(${visita}\\) \\? ${visita}! : null;\\s*if \\(enFirme && pedido\\.aceptoFirme !== true\\) return \\{ ok: false, error: "casilla" \\};`).test(src)
            && /sujeta_a_visita: !enFirme,/.test(src) && /texto_version: enFirme \? VERSION_TEXTO_OFERTA_EN_FIRME : VERSION_TEXTO_OFERTA,/.test(src)
            && /en_firme_confirmo: true, en_firme_ip: ctx\?\.ip \?\? null,/.test(src);
          if (!ok34) F(`34b · ${nombre}: una oferta firmada después de un reporte publicado no nace en firme (o sin la segunda casilla, la versión o la confirmación)`);
        }
        if (/sujeta_a_visita: true/.test(rs34 + b4s34)) F("34b · queda una firma que fija «sujeta a visita» sin mirar la regla");
        // 34c · LA ACEPTACIÓN: una oferta en firme aceptada pasa directo a «en firme»; nunca vuelve a «Aceptaron, falta la visita».
        const base34 = { id: "of34", user_id: "u34", depto_id: "d34", aviso_id: "a34", estado: "presentada", monto_uf: 2900, piso_uf: 2850, recomendado_uf: 2900, techo_uf: 3090, publicado_uf: 3090, senales: { alto: 2950 }, vigente_hasta: "2026-11-29T03:00:00Z", es_prueba: true };
        const stF = stubB4({ ...base34, sujeta_a_visita: false }, "fuera@x.cl"), stS = stubB4({ ...base34, sujeta_a_visita: true }, "fuera@x.cl");
        const rF = await registrarRespuesta(stF.sb, { id: "adm", email: "a@x" }, "of34", { tipo: "aceptada" }, null, new Date("2026-11-25T12:00:00Z"));
        const rS = await registrarRespuesta(stS.sb, { id: "adm", email: "a@x" }, "of34", { tipo: "aceptada" }, null, new Date("2026-11-25T12:00:00Z"));
        const upF = stF.escrito.find((x) => x.t === "inv_ofertas" && x.op === "update")?.v ?? {}, upS = stS.escrito.find((x) => x.t === "inv_ofertas" && x.op === "update")?.v ?? {};
        const deptoF = stF.escrito.find((x) => x.t === "inv_deptos" && x.op === "update")?.v ?? {};
        if (!rF.ok || upF.estado !== "en_firme" || upF.en_firme_como !== "tras_visita" || !upF.en_firme_at || upF.precio_final_uf !== 2900 || deptoF.etapa !== "en_firme" || !rS.ok || upS.estado !== "aceptada_sujeta") F(`34c · una oferta en firme aceptada vuelve a «Aceptaron, falta la visita» (o la sujeta no) (${JSON.stringify([upF.estado, deptoF.etapa, upS.estado])})`);
        const stC = stubB4({ ...base34, estado: "firmada", sujeta_a_visita: false, senales: { alto: 2950, b4: { tipo: "aceptar" } } }, "fuera@x.cl");
        const rC = await marcarComunicada(stC.sb, { id: "adm", email: "a@x" }, "of34");
        const upC = stC.escrito.find((x) => x.t === "inv_ofertas" && x.op === "update")?.v ?? {};
        if (!rC.ok || upC.estado !== "en_firme" || upC.en_firme_como !== "tras_visita") F(`34c · aceptar su precio en firme no queda en firme al comunicarlo (${JSON.stringify(upC)})`);
        // 34d · FIRMAR EN FIRME CON UNA SOLA CASILLA: el botón se activa solo con las dos; el servidor rechaza sin la segunda.
        const ff34 = codigo("src/components/invierte-v2/FirmaOfertaForm.tsx");
        if (!/const listo = acepto && \(!enFirme \|\| aceptoFirme\);/.test(ff34) || !/disabled=\{!listo \|\| enviando\}/.test(ff34) || !/if \(!listo \|\| enviando\) return;/.test(ff34) || !/const firme = enFirme \? \{ aceptoFirme: true \} : \{\};/.test(ff34) || !/<span>\{F\.casillaFirme\}<\/span>/.test(ff34)) F("34d · se puede firmar en firme con una sola casilla marcada");
        // 34e · RETIRAR UNA OFERTA EN FIRME YA ACEPTADA: no se puede (solo mientras no respondan).
        if (esRetirable("en_firme") || !esRetirable("firmada") || !esRetirable("presentada")) F("34e · una oferta en firme ya aceptada se puede retirar (o una en firme sin respuesta ya no)");
        const ef34 = s30({ estado: "presentada", sujetaAVisita: false, presentadaAt: "2026-11-23T15:00:00Z", vigenteHasta: "2026-11-29T03:00:00Z" });
        const ac34 = loQueSigue("en_firme", "aprobada", "/pre", o30({ estado: "en_firme", montoUF: 2900, enFirmeAt: "2026-11-27T15:00:00Z" }) as never, "/oferta", { avisoId: "a30", ahora: ah30 });
        if (ef34?.acciones?.includes("retirar") || s30({ estado: "firmada", sujetaAVisita: false })?.acciones?.includes("retirar") || ac34?.acciones?.length || ac34?.boton || ac34?.secundario || !s30({ estado: "presentada", presentadaAt: "2026-11-23T15:00:00Z", vigenteHasta: "2026-11-29T03:00:00Z" })?.acciones?.includes("retirar")) F("34e · Lo que sigue deja retirar una oferta a firme (firmada, presentada o aceptada), o le quita el «Retirarla» a una sujeta a visita"); /* ⚠ ACTA (24-nov-2026, Fabrizio, «a firme»): a firme, sin retiro mientras está vigente, el paso 4 «Acuerdo» y frases con tiempo. */
        if (!/const firme = otrasVivas\.find\(\(o\) => !sePuedeRetirar\(\{ estado: o\.estado, sujetaAVisita: o\.sujeta_a_visita !== false \}\)\);\s*if \(firme\) return \{ ok: false, error: "otra_firme"/.test(codigo("src/lib/invierte-v2/b4-servidor.ts"))) F("34e · aceptar en otro depto retira una oferta a firme vigente (o deja dos vivas cuando el retiro falla)");
        if (sePuedeRetirar({ estado: "firmada", sujetaAVisita: false }) || sePuedeRetirar({ estado: "presentada", sujetaAVisita: false }) || !sePuedeRetirar({ estado: "presentada", sujetaAVisita: true }) || !sePuedeRetirar({ estado: "firmada", sujetaAVisita: true }) || !/if \(!sePuedeRetirar\(\{ estado: desde, sujetaAVisita: f\.sujeta_a_visita !== false \}\)\) return \{ ok: false, error: "estado" \};/.test(codigo("src/lib/invierte-v2/b4-servidor.ts"))) F("34e · el servidor deja retirar una oferta a firme firmada o presentada (o no deja retirar una sujeta)");
        // 34f · Los estados de la lámina 5.1b y las respuestas de Fabrizio, sin redundancia.
        const fi34 = s30({ estado: "firmada", sujetaAVisita: false });
        if (fi34?.titulo !== "Franco va a presentar tu oferta a firme a quien vende" || fi34.texto !== "No se puede retirar mientras esté vigente." || fi34.cifras?.map((c) => c.et).join("|") !== "Tu oferta|Firmada" || fi34.acciones?.includes("retirar")) F(`34f · la firmada en firme no es la de la lámina (${JSON.stringify(fi34)})`);
        if (ef34?.titulo !== "Franco presentó tu oferta a firme. Esperamos la respuesta" || ef34.texto !== "No se puede retirar mientras esté vigente." || !ef34.cifras?.some((c) => c.et === "Vence") || ef34.vigencia == null) F(`34f · la presentada en firme no es la que decidió Fabrizio (${JSON.stringify(ef34)})`);
        if (ac34?.titulo !== "Hay acuerdo por UF 2.900" || ac34.texto !== "Franco está preparando la promesa." || JSON.stringify(ac34.cifras) !== JSON.stringify([{ et: "Aceptada", v: "27 nov" }, { et: "Lo que viene", v: "Promesa" }])) F(`34f · la aceptada en firme no es la de la lámina (${JSON.stringify(ac34)})`);
        const camF34 = caminoDepto("listo", o30({ estado: "firmada", sujetaAVisita: false }) as unknown as Parameters<typeof caminoDepto>[1]), camA34 = caminoDepto("en_firme", o30({ estado: "en_firme", montoUF: 2900 }) as unknown as Parameters<typeof caminoDepto>[1]);
        if (camF34.pasos[1].s !== "A firme · Franco la va a presentar" || camA34.actual !== 4 || camA34.pasos[3].t !== "Acuerdo" || camA34.pasos[3].s !== "Franco está en eso" || camA34.pasos[1].s !== "Aceptada en UF 2.900") F("34f · el camino de la oferta en firme no es el de la lámina");
        // 34g · El documento: la versión en firme, con su propia versión, marcada BORRADOR; las dos casillas; sin la garantía (es solo un aviso).
        const doc34 = textoOferta34({ nombre: "N", rut: "1-9", depto: "D", montoUF: 2900, publicadoUF: 3090, pagas: "P", sujetaAVisita: false, vigenciaDias: 5, enFirme: { visitaFecha: "25 de noviembre", respaldo: "Baño con filtración en el cielo" } }).join("\n");
        if ((VERSION_TEXTO_OFERTA_EN_FIRME as string) === VERSION_TEXTO_OFERTA || !/^BORRADOR/.test(doc34) || !/Esta oferta es a firme: vale 5 días desde que Franco la presente por escrito a quien vende, y en ese plazo no puedo retirarla\./.test(doc34) || !/Entiendo que no puedo retirarla mientras esté vigente/.test(doc34) || /puedo retirarla\.\s*$|Mientras quien vende no responda, puedo retirarla/m.test(doc34) || !/«Firmar a firme por UF 2\.900»/.test(doc34) || !/Respaldo: reporte de la visita del 25 de noviembre: baño con filtración en el cielo\./.test(doc34) || /sujeta a la visita/.test(doc34) || /[Gg]arant/.test(doc34)) F("34g · el documento en firme no tiene su versión, su marca de borrador, las dos casillas o el respaldo (o lleva la garantía)");
        // 34h · La firma 5.1b: Respaldo cuando baja, Garantía solo en firme, y el admin ve que es en firme.
        if (!/\{enFirme\?\.respaldo && <div data-inv2="fila-respaldo">/.test(ff34) || !/\{enFirme && <div data-inv2="fila-garantia">/.test(ff34) || FIRMA_COPY.garantiaS !== "Por lo general, un cheque por el 10 % del precio. Te avisamos si la pide." || FIRMA_COPY.firmarFirme(2900) !== "Firmar a firme por UF 2.900" || FIRMA_COPY.enFirmeRetiro !== "Vale 5 días desde que Franco la presente. En ese plazo no puedes retirarla." || FIRMA_COPY.casillaFirme !== "Entiendo que no puedo retirarla mientras esté vigente" || FIRMA_COPY.enFirmePasos[2] !== "Si la aceptan, hay acuerdo" || FIRMA_COPY.enFirmeVentana.length > 3) F("34h · la firma en firme no lleva Respaldo, Garantía o el botón de la lámina");
        const ctl34 = codigo("src/app/admin/invierte-v2/controles.tsx");
        if (!/data-admin="inv2-en-firme"> · A FIRME \(tras la visita\)/.test(ctl34) || !/"Presentada hoy a quien vende \(oferta a firme\)"/.test(ctl34) || !/"Aceptada \(hay acuerdo\)"/.test(ctl34)) F("34h · el admin no muestra que es una oferta en firme al presentarla o al registrar la respuesta");
        // 34i · El alto (revisión visual del 24-nov): a 1.210 × 615 el botón de la firma en firme se ve sin bajar porque queda fijo abajo de su tarjeta.
        if (!/\.iv2-fo\.iv2-fo-firme \.iv2-acciones \{ position: sticky; bottom: 0;/.test(leer("src/components/invierte-v2/invierte-v2.css")) || !/className=\{`iv2-fo\$\{enFirme \? " iv2-fo-firme" : ""\}`\}/.test(ff34)) F("34i · el botón de la firma en firme queda bajo el borde en un notebook (perdió su lugar fijo abajo)");
        // ── 35 · LOS DOCE TEXTOS DUDOSOS QUE APROBÓ FABRIZIO (24-nov-2026, sin redundancia; 10, 12c, 14d, 24p y 9 fijan el resto) ──
        if (B4_COPY.rechazadaTxt !== "No hicieron contraoferta." || B4_COPY.retiradaTxt !== "Franco le va a avisar a quien vende." || B4_COPY.tardiaTxt !== "No te obliga. ¿Sigues interesado?") F("35 · vuelven las frases que repetían el botón o el título (1, 2 y 3)");
        const tard35 = cuandoNoHayAcuerdo(o30({ estado: "sin_acuerdo", sinAcuerdoMotivo: "vencida", vigenteHasta: "2026-11-24T03:00:00Z", respuestaTardia: "aceptada_sujeta", respuestaTardiaUF: 2936 }), "a30", null, ah30);
        if (tard35?.cifras?.map((c) => c.et).join("|") !== "Venció") F(`35 · «Aceptaron fuera de plazo» repite el monto del título en la cifra «Tu oferta» (4) (${JSON.stringify(tard35?.cifras)})`);
        if (caminoDepto("confirmando", null).pasos[0].s !== "Franco lo está coordinando con quien lo vende" || caminoDepto("en_firme", { estado: "en_firme", enFirmeComo: "sin_visitar" }).pasos[2].s !== "No hubo") F("35 · el camino repite el nombre del paso (6 y 7)");
        const of35 = codigo("src/components/invierte-v2/OfertaForm.tsx");
        if (!/<span className="iv2-sr" id="iv2-of-rec">\{O\.rotulo\}<\/span>/.test(of35) || !/etiqueta=\{O\.tuChip\}/.test(of35)) F("35 · la oferta vuelve a mostrar «Franco recomienda» bajo el título, o el chip de la barra repite el monto (9 y 11)");
        if (!/: pre\.estado === "en_revision" \? "En revisión"/.test(codigo("src/app/invierte/documentos/page.tsx"))) F("35 · Mis documentos vuelve a «Recibimos tu preaprobación» junto a la fila (14)");
        // ── 36 · LAS FOTOS DE LA VISITA (24-nov-2026, decisión de Fabrizio): hasta 12, de hasta 10 MB, JPEG, PNG o WEBP; cada una con su
        // copia liviana (la misma foto completa, achicada, sin recortar ni filtrar); solo la persona dueña de la visita las ve.
        if (MAX_FOTOS_VISITA !== 12 || !validarFotoVisita({ mime: "image/jpeg", bytes: 10 * 1024 * 1024 }).ok || validarFotoVisita({ mime: "image/jpeg", bytes: 10 * 1024 * 1024 + 1 }).ok || validarFotoVisita({ mime: "image/heic", bytes: 100 }).ok || !validarFotoVisita({ mime: "image/webp", bytes: 100 }).ok || !validarFotoVisita({ mime: "image/png", bytes: 100 }).ok) F("36a · los límites de las fotos no son los decididos (12, 10 MB, JPEG/PNG/WEBP)");
        const c36 = carpetaFotosVisita("u36", "v36");
        const f36 = limpiarFotos([{ path: `${c36}a.jpg`, mini: `${c36}a-mini.jpg` }], "u36", "v36");
        if (f36?.length !== 1 || limpiarFotos([{ path: "visitas/otra/a.jpg", mini: `${c36}a-mini.jpg` }], "u36", "v36") !== null || limpiarFotos([{ path: `${c36}../x.jpg`, mini: `${c36}m.jpg` }], "u36", "v36") !== null || limpiarFotos(Array.from({ length: 13 }, (_, i) => ({ path: `${c36}${i}.jpg`, mini: `${c36}${i}m.jpg` })), "u36", "v36") !== null) F("36b · el reporte acepta fotos que no son de la carpeta de esa visita, con «..» o más de 12");
        const vs36 = codigo("src/lib/invierte-v2/visita-servidor.ts");
        if (!/const fotos = limpiarFotos\(b\.fotos, vf\.user_id as string, visitaId\);\s*if \(fotos == null\) return \{ ok: false, error: "datos" \};/.test(vs36) || !/reporte: \{ puntos, fotos, delta,/.test(vs36)) F("36b · publicar el reporte no guarda las fotos validadas");
        const ruta36 = codigo("src/app/api/invierte-v2/foto-visita/route.ts");
        { // 36c · Qué foto entrega la ruta, sobre la función que usa (rutaFotoVisita): la dueña con el reporte publicado y una ruta de su carpeta,
          // sí (la original, o la copia liviana con mini); otra persona, sin publicar, fuera de la carpeta o fuera de rango, nada (404).
          const U36 = "u-36", V36 = "v-36", c36 = carpetaFotosVisita(U36, V36);
          const fila36 = (estado: string, path = `${c36}a.jpg`) => ({ user_id: U36, estado, reporte: { fotos: [{ path, mini: `${c36}a-mini.jpg` }] } });
          const ok36 = rutaFotoVisita(fila36("reporte_publicado"), U36, V36, 0, false) === `${c36}a.jpg` && rutaFotoVisita(fila36("reporte_publicado"), U36, V36, 0, true) === `${c36}a-mini.jpg`;
          const no36 = [rutaFotoVisita(fila36("reporte_publicado"), "otra", V36, 0, false), rutaFotoVisita(fila36("reporte_publicado", `${carpetaFotosVisita("otra", V36)}a.jpg`), "otra", V36, 0, false), rutaFotoVisita(fila36("visitada"), U36, V36, 0, false), rutaFotoVisita(fila36("reporte_publicado", "visitas/otra/x.jpg"), U36, V36, 0, false), rutaFotoVisita(fila36("reporte_publicado"), U36, V36, 1, false), rutaFotoVisita(fila36("reporte_publicado"), U36, V36, -1, false), rutaFotoVisita(null, U36, V36, 0, false)];
          if (!ok36 || no36.some((x) => x !== null) || !/createSignedUrl\(ruta, 60\)/.test(ruta36)) F("36c · la ruta de las fotos se las entrega a alguien que no es la dueña de la visita, o sin el reporte publicado");
        }
        const va36 = codigo("src/app/admin/invierte-v2/visita-admin.tsx");
        if (!/const k = Math\.min\(1, LADO_MINI_VISITA \/ Math\.max\(img\.width, img\.height\)\);/.test(va36) || !/drawImage\(img, 0, 0, c\.width, c\.height\)/.test(va36) || !/uploadToSignedUrl\(u\.path, u\.token, f, \{ contentType: f\.type \}\)/.test(va36)) F("36d · la copia liviana recorta o no conserva la foto completa, o la original no se sube tal cual");
        if (!/\.iv2-rv-mini img \{ width: 100%; height: 100%; object-fit: contain;/.test(leer("src/components/invierte-v2/invierte-v2.css")) || !/src=\{\(k\) => url\(k\)\} mini=\{\(k\) => url\(k, true\)\}/.test(codigo("src/components/invierte-v2/FotosVisita.tsx"))) F("36e · las miniaturas recortan, o el visor no abre la foto original");
        if (!/await borrarFotosVisitas\(admin, user\.id\);/.test(codigo("src/app/api/account/request-deletion/route.ts"))) F("36f · al pedir la eliminación de la cuenta las fotos de las visitas quedan en el bucket");
        // ── 37 · «A FIRME» Y NINGUNA FRASE CORTADA (24-nov-2026, Fabrizio). Se leen los textos que ve la persona en Invierte —las cadenas de
        // los módulos de copy, de las pantallas, del admin de Invierte y de los correos de Invierte, sin comentarios—, más el censo de estados
        // de §30 (Lo que sigue, el camino, la base, B4, la visita, correos y WhatsApp) y el documento a firme.
        const visibles37 = ["src/lib/invierte-v2/depto-flujo.ts", "src/lib/invierte-v2/b4.ts", "src/lib/invierte-v2/b4-correo.ts", "src/lib/invierte-v2/visita.ts", "src/lib/invierte-v2/rango.ts",
          "src/lib/invierte-v2/oferta-documento.ts", "src/lib/invierte-v2/base.ts", "src/lib/invierte-v2/flujo.ts", "src/lib/invierte-v2/cambios.ts", "src/lib/invierte-v2/preaprobacion.ts",
          "src/lib/invierte-v2/alternativas.ts", "src/lib/invierte-v2/detalles-modo.ts", "src/lib/invierte-v2/preguntas.ts", "src/lib/invierte-v2/cifras.ts", "src/lib/invierte-v2/perfil.ts",
          "src/components/invierte-v2/VistaDepto.tsx", "src/components/invierte-v2/FirmaOfertaForm.tsx", "src/components/invierte-v2/ResponderContraoferta.tsx", "src/components/invierte-v2/ReporteVisita.tsx",
          "src/components/invierte-v2/AccionesVisita.tsx", "src/components/invierte-v2/AccionesOferta.tsx", "src/components/invierte-v2/OfertaForm.tsx", "src/components/invierte-v2/TarjetaDepto.tsx",
          "src/app/admin/invierte-v2/controles.tsx", "src/app/admin/invierte-v2/visita-admin.tsx"];
        const cadenas37 = visibles37.flatMap((f) => Array.from(codigo(f).matchAll(/(["`])((?:(?!\1)[^\n\\])*)\1/g)).map((m) => ({ f, t: m[2] })));
        const doc37 = textoOferta34({ nombre: "N", rut: "1-9", depto: "D", montoUF: 2900, publicadoUF: 3090, pagas: "P", sujetaAVisita: false, vigenciaDias: 5, enFirme: { visitaFecha: "25 de noviembre", respaldo: null } }).join("\n");
        const todos37 = [...cadenas37.map((c) => `${c.f}: ${c.t}`), ...textos30.map((t) => `censo: ${t}`), `documento: ${doc37}`];
        if (cadenas37.length < 400 || textos30.length < 60) F(`37 · el censo de textos visibles quedó corto (${cadenas37.length} cadenas, ${textos30.length} estados): no mide lo que dice`);
        // 37a · Ningún texto visible dice «en firme» (los nombres internos de la base, como en_firme, no cuentan).
        const enFirme37 = todos37.filter((t) => /\ben firme\b/i.test(t));
        if (enFirme37.length) F(`37a · un texto visible dice «en firme» (${enFirme37.length}): ${enFirme37[0].slice(0, 200)}`);
        // 37b · NINGUNA FRASE CORTADA: «Franco» seguido de un verbo en presente simple. Toda frase dice quién hace qué y en qué tiempo: está
        // haciendo, va a hacer o hizo. Los verbos que aparecieron en la pasada del 24-nov, y los que podrían aparecer.
        const VERBOS37 = ["presenta", "prepara", "coordina", "comunica", "avisa", "revisa", "escribe", "confirma", "gestiona", "empieza", "acompaña", "usa", "llama", "busca", "pide", "envía", "manda", "entrega", "carga", "sube", "negocia", "contacta", "informa", "visita", "agenda", "publica"];
        const cortada37 = new RegExp(`\\bFranco (?:(?:te|le|la|lo|se|les|los|las|me|nos) )*(${VERBOS37.join("|")})\\b`, "i");
        // La ÚNICA excepción (Fabrizio, 24-nov-2026): «Franco te acompaña en todo el proceso» se queda como está. Las otras tres dudosas se
        // reescribieron («Franco la va a presentar», «desde que Franco la presente», «Autorizo a Franco a presentar…»). /* ⚠ ACTA (24-nov-2026, Fabrizio): «desde que Franco la presente», «Franco la va a presentar» y «Autorizo a Franco a presentar…». */
        const dudosas37 = [/Franco te acompaña en todo el proceso/];
        const cortadas37 = todos37.filter((t) => cortada37.test(t) && !dudosas37.some((d) => d.test(t)));
        if (cortadas37.length) F(`37b · una frase visible dice «Franco» con un verbo en presente simple (${cortadas37.length}): ${cortadas37.slice(0, 3).map((t) => t.slice(0, 150)).join(" | ")}`);
        // ── 38 · LAS RESPUESTAS DEL 24-NOV (Fabrizio): las tres dudosas reescritas, la oferta a firme en espera y otra_firme.
        // 38a · El paso 2 del dibujo, la vigencia (bloque principal, fila del resumen —también en la sujeta— y ventana) y el documento.
        const docSuj38 = textoOferta34({ nombre: "N", rut: "1-9", depto: "D", montoUF: 2900, publicadoUF: 3090, pagas: "P", sujetaAVisita: true, vigenciaDias: 5, enFirme: null }).join("\n");
        if (FIRMA_COPY.enFirmePasos[1] !== "Franco la va a presentar" || FIRMA_COPY.vigenciaTexto !== "5 días desde que Franco la presente" || FIRMA_COPY.enFirmeRetiro !== "Vale 5 días desde que Franco la presente. En ese plazo no puedes retirarla." || !/desde que Franco la presente/.test(FIRMA_COPY.enFirmeVentana[0]))
          F("38a · la firma no dice «Franco la va a presentar» o «desde que Franco la presente»");
        for (const [nom, doc] of [["sujeta", docSuj38], ["a firme", doc37]] as const) {
          if (!/Autorizo a Franco a presentar esta oferta en mi nombre/.test(doc) || /Franco presenta esta oferta|desde que Franco la presenta\b/.test(doc) || !/^BORRADOR/.test(doc) || !/desde que Franco la presente por escrito/.test(doc)) F(`38a · el documento (${nom}) no dice «Autorizo a Franco a presentar…» o «desde que Franco la presente», o perdió la marca BORRADOR`);
        }
        if (VERSION_TEXTO_OFERTA !== "borrador-20261124" || VERSION_TEXTO_OFERTA_EN_FIRME !== "borrador-a-firme-20261124b") F("38a · el texto del documento cambió y la versión no");
        // 38b · La oferta a firme en espera se retira y lo dice en una línea; al presentarse, ya no. La sujeta en espera sigue como antes.
        const cola38 = s30({ estado: "en_cola", sujetaAVisita: false }), colaS38 = s30({ estado: "en_cola" });
        if (cola38?.texto !== "Puedes retirarla mientras esté en espera." || !cola38.acciones?.includes("retirar") || colaS38?.texto != null || /Nunca se presenta sola/.test(JSON.stringify(B4_COPY)) || /* ⚠ ACTA (25-nov-2026, Fabrizio): sin «Nunca se presenta sola.», el título ya lo explica. */ !sePuedeRetirar({ estado: "en_cola", sujetaAVisita: false }))
          F(`38b · la oferta a firme en espera no dice que se puede retirar (o no se retira): ${JSON.stringify(cola38)}`);
        // 38c · otra_firme: el texto con la fecha real (presentada el lunes 23, vence al terminar el sábado 28) y, sin presentar, sin fecha.
        const vence38 = "2026-11-29T03:00:00Z";
        if (textoOtraFirme(vence38, new Date("2026-11-24T15:00:00Z")) !== "Tienes una oferta a firme vigente por otro depto. Vence el sábado 28; hasta entonces no puedes ofertar por este." || textoOtraFirme(null) !== "Franco va a presentar tu oferta a firme por otro depto. Hasta que la respondan o venza, no puedes ofertar por este.")
          F(`38c · el texto de otra_firme no es el que decidió Fabrizio: ${textoOtraFirme(vence38, new Date("2026-11-24T15:00:00Z"))} | sin fecha: ${textoOtraFirme(null)}`); /* ⚠ ACTA (24-nov-2026, Fabrizio): sin presentar, «Franco va a presentar tu oferta a firme por otro depto…» (el anterior se leía como si Franco presentara el depto). */
        // 38d · Fuera de plazo con la otra a firme: el texto y SIN el botón que la retira (reactivar). Con una otra que se retira, como antes.
        const tardO38 = o30({ estado: "sin_acuerdo", sinAcuerdoMotivo: "vencida", vigenteHasta: "2026-11-24T03:00:00Z", respuestaTardia: "aceptada_sujeta", respuestaTardiaUF: 2936 });
        const tardF38 = cuandoNoHayAcuerdo(tardO38, "a30", { titulo: "otro", firme: { venceAt: vence38 } }, new Date("2026-11-24T15:00:00Z"));
        const tardV38 = cuandoNoHayAcuerdo(tardO38, "a30", { titulo: "otro", firme: null }, new Date("2026-11-24T15:00:00Z"));
        if (tardF38?.boton || !/^Tienes una oferta a firme vigente por otro depto\. Vence el sábado 28/.test(tardF38?.aviso ?? "") || !tardV38?.boton || tardV38.aviso !== B4_COPY.tardiaOtra("otro"))
          F(`38d · fuera de plazo con la otra a firme deja reactivar (o perdió el texto), o le quitó el botón a la otra que se retira: ${JSON.stringify({ tardF38, tardV38 })}`);
        // 38e · La contraoferta fuera de plazo con la otra a firme: el texto y ningún botón que firme (aceptar, proponer ni otro monto).
        const rc38 = codigo("src/components/invierte-v2/ResponderContraoferta.tsx");
        if (!/\{d\.otraViva\.firme \? textoOtraFirme\(d\.otraViva\.firme\.venceAt\) : B\.tardiaOtra\(d\.otraViva\.titulo\)\}/.test(rc38) || !/\) : d\.otraViva\?\.firme \|\| d\.pausaAcuerdo \? null : \(\s*<>\s*<Link href=\{proponer \? firmaSug : firmaEllos\}/.test(rc38) || !/\{!d\.otraViva\?\.firme && !d\.pausaAcuerdo && <p className="iv2-co-nota">\{B\.firmaNota\}<\/p>\}/.test(rc38))
          F("38e · la contraoferta con la otra a firme muestra botones para firmar (o perdió el texto)");
        // 38f · El servidor: firmarRonda devuelve la fecha de la que bloquea; la ruta la pasa; la firma muestra el texto propio; la página del
        // depto prefiere la a firme entre las otras vivas.
        const b4s38 = codigo("src/lib/invierte-v2/b4-servidor.ts"), ruta38 = codigo("src/app/api/invierte-v2/oferta/route.ts"), fof38 = codigo("src/components/invierte-v2/FirmaOfertaForm.tsx"), pag38 = codigo("src/lib/invierte-v2/depto-pagina-servidor.ts");
        if (!/if \(firme\) return \{ ok: false, error: "otra_firme", venceAt: firme\.vigente_hasta \};\s*for \(const o of otrasVivas\) await retirarOferta/.test(b4s38) || !/select\("id, aviso_id, estado, sujeta_a_visita, vigente_hasta"\)/.test(b4s38))
          F("38f · firmarRonda no rechaza con la fecha de la oferta a firme que bloquea");
        if (!/error: r\.error, \.\.\.\(r\.venceAt !== undefined \? \{ venceAt: r\.venceAt \} : \{\}\)/.test(ruta38) || !/setError\(d\?\.error === "otra_firme" \? textoOtraFirme\(d\.venceAt \?\? null\) : d\?\.error === "acuerdo" \? B4_COPY\.pausaDeptoT : F\.error\)/.test(fof38) || !/<div className="iv2-acciones iv2-fo-acciones">\s*\{error && <p className="inv-error" role="alert" data-inv2="firma-error">\{error\}<\/p>\}/.test(fof38))
          F("38f · la firma no muestra el texto propio de otra_firme con su fecha");
        if (!/const otra = otraFirme \?\? filasOtras\[0\] \?\? null;/.test(pag38) || !/firme: otraFirme \? \{ venceAt: otraFirme\.vigente_hasta \} : null/.test(pag38) || /\.limit\(1\)\.maybeSingle\(\) : \{ data: null \}/.test(pag38))
          F("38f · la página del depto no prefiere la oferta a firme entre las otras vivas");
        // 38g · El gate B4 prueba el visor con las MISMAS funciones que usan el visor y la ruta: si una de las dos vuelve a su copia propia
        // de la regla, el recorrido prueba otra cosa.
        const vis38 = codigo("src/components/invierte-v2/VisorFotos.tsx"), rfv38 = codigo("src/app/api/invierte-v2/foto-visita/route.ts");
        if ((vis38.match(/onLoad=\{\(e\) => \{ if \(!fotoSana\(e\.currentTarget\.naturalWidth\)\) romper\([ik]\); \}\}/g) ?? []).length !== 2 || /naturalWidth <= 1/.test(vis38)
          || !/const ruta = rutaFotoVisita\(v, user\.id, visitaId, i, q\.get\("mini"\) === "1"\);\s*if \(!ruta\) return NO_EXISTE\(\);/.test(rfv38) || /\.fotos \?\? \[\]\)\[i\]/.test(rfv38))
          F("38g · el visor o la ruta de las fotos de la visita no usan fotoSana / rutaFotoVisita (el gate B4 probaría una copia)");
        // ── 39 · CON UN ACUERDO EN OTRO DEPTO, LOS DEMÁS QUEDAN EN PAUSA (25-nov-2026, Fabrizio). La regla de la promesa adelantada al acuerdo.
        // 39a · Lo que sigue: la oferta en espera en pausa (los textos de Fabrizio, sin botón, con «Retirarla»); el depto sin oferta en curso
        // (borrador, sin oferta o cerrado, también fuera de plazo) en pausa y sin botón para firmar; con una oferta en curso, como antes.
        const cola39 = loQueSigue("listo", "aprobada", "/pre", o30({ estado: "en_cola" }), "/oferta", { avisoId: "a39", ahora: ah30, pausaAcuerdo: true });
        if (cola39?.titulo !== "Tienes un acuerdo por otro depto. Esta oferta queda en pausa." || cola39.texto !== "Si ese negocio no sigue, Franco te va a preguntar antes de presentarla." || cola39.boton || !cola39.acciones?.includes("retirar"))
          F(`39a · la oferta en espera con un acuerdo en otro depto no dice que queda en pausa: ${JSON.stringify(cola39)}`);
        const sinPausa39 = loQueSigue("listo", "aprobada", "/pre", o30({ estado: "en_cola" }), "/oferta", { avisoId: "a39", ahora: ah30 });
        if (sinPausa39?.titulo !== B4_COPY.enColaT) F("39a · sin acuerdo, la oferta en espera perdió su texto de siempre");
        const tard39 = o30({ estado: "sin_acuerdo", sinAcuerdoMotivo: "vencida", vigenteHasta: "2026-11-24T03:00:00Z", respuestaTardia: "aceptada_sujeta", respuestaTardiaUF: 2936 });
        const casos39 = [
          ["borrador", loQueSigue("listo", "aprobada", "/pre", o30({ estado: "borrador", pisoUF: 2850, altoUF: 2950, publicadoUF: 3090 }), "/oferta", { avisoId: "a39", ahora: ah30, pausaAcuerdo: true })],
          ["fuera de plazo", loQueSigue("listo", "aprobada", "/pre", null, "/oferta", { avisoId: "a39", ahora: ah30, cierre: tard39, pausaAcuerdo: true })],
          ["vencida", loQueSigue("listo", "aprobada", "/pre", null, "/oferta", { avisoId: "a39", ahora: ah30, cierre: o30({ estado: "sin_acuerdo", sinAcuerdoMotivo: "vencida", vigenteHasta: "2026-11-24T03:00:00Z" }), pausaAcuerdo: true })],
          ["sin rango", loQueSigue("listo", "aprobada", "/pre", null, "/oferta", { avisoId: "a39", ahora: ah30, pausaAcuerdo: true })],
        ] as const;
        for (const [nom, x] of casos39) if (x?.titulo !== B4_COPY.pausaDeptoT || x.boton || x.secundario || x.acciones?.length) F(`39a · con un acuerdo en otro depto, el depto (${nom}) no queda en pausa o deja firmar: ${JSON.stringify(x)}`);
        const curso39 = loQueSigue("listo", "aprobada", "/pre", o30({ estado: "presentada", presentadaAt: "2026-11-23T15:00:00Z", vigenteHasta: "2026-11-29T03:00:00Z" }), "/oferta", { avisoId: "a39", ahora: ah30, pausaAcuerdo: true });
        if (curso39?.titulo === B4_COPY.pausaDeptoT || curso39?.titulo === B4_COPY.pausaT) F("39a · una oferta en curso quedó «en pausa»");
        // 39b · La tarjeta de la base y el camino chico dicen lo mismo; el depto con el acuerdo, no.
        const bCola39 = estadoEnBase("listo", "aprobada", null, { estado: "en_cola", pisoUF: 2850, altoUF: 2950, montoUF: 2900 }, ah30, true);
        const bDepto39 = estadoEnBase("listo", "aprobada", null, { estado: "borrador", pisoUF: 2850, altoUF: 2950 }, ah30, true);
        const cam39 = caminoDepto("listo", { estado: "en_cola", montoUF: 2900, enFirmeComo: null }, true), camB39 = caminoDepto("listo", null, true);
        if (bCola39.titulo !== "Tienes un acuerdo por otro depto" || bCola39.linea !== "Esta oferta queda en pausa" || bDepto39.linea !== "Este depto queda en pausa" || bCola39.chip !== "En pausa"
          || cam39.pasos[1].s !== "En pausa · tienes un acuerdo por otro depto" || camB39.pasos[1].s !== "En pausa · tienes un acuerdo por otro depto" || estadoEnBase("en_firme", "aprobada", null, { estado: "en_firme", pisoUF: 1, altoUF: 1, montoUF: 2900 }, ah30, true).titulo !== "Hay acuerdo por UF 2.900")
          F(`39b · la base o el camino chico no dicen que queda en pausa: ${JSON.stringify({ bCola39, bDepto39, c: cam39.pasos[1], cb: camB39.pasos[1] })}`);
        const bs39 = codigo("src/lib/invierte-v2/base-servidor.ts"), pag39 = codigo("src/lib/invierte-v2/depto-pagina-servidor.ts"), vd39 = codigo("src/components/invierte-v2/VistaDepto.tsx");
        if (!/const conAcuerdo = elegidos\.filter\(\(d\) => \(ETAPAS_CON_ACUERDO as readonly string\[\]\)\.includes\(d\.etapa\)\);\s*for \(const d of elegidos\) d\.pausaAcuerdo = conAcuerdo\.some\(\(x\) => x\.avisoId !== d\.avisoId\);/.test(bs39)
          || !/etapa === "listo" \|\| etapa === "confirmando" \? deptoConAcuerdo\(admin, userId, f\.id as string\) : Promise\.resolve\(null\)/.test(pag39) || !/pausaAcuerdo: !!conAcuerdo/.test(pag39) || !/pausaAcuerdo: p\.pausaAcuerdo === true \}\);/.test(vd39))
          F("39b · la base o la página del depto no saben que hay un acuerdo en otro depto");
        // 39c · La contraoferta fuera de plazo en pausa: el texto y ningún botón para firmar ni la nota.
        const rc39 = codigo("src/components/invierte-v2/ResponderContraoferta.tsx"), cop39 = codigo("src/app/invierte/depto/[avisoId]/contraoferta/page.tsx");
        if (!/\{d\.pausaAcuerdo && <p className="iv2-dp-sigue-aviso" data-inv2="co-pausa">\{B\.pausaDeptoT\} \{B\.pausaDeptoTxt\}<\/p>\}/.test(rc39) || !/pausaAcuerdo: p\.pausaAcuerdo === true,/.test(cop39))
          F("39c · la contraoferta con un acuerdo en otro depto no queda en pausa");
        // 39d · EL SERVIDOR: firmar (la primera y las rondas, también aceptar fuera de plazo) se rechaza con «acuerdo»; presentar una firmada,
        // también; y la cola no avanza sola. deptoConAcuerdo mira las etapas con acuerdo de los otros deptos elegidos.
        const b4s39 = codigo("src/lib/invierte-v2/b4-servidor.ts"), rs39 = codigo("src/lib/invierte-v2/rango-servidor.ts"), ac39 = codigo("src/lib/invierte-v2/acuerdo-servidor.ts");
        const guarda39 = /if \(p\.etapa !== "listo"\) return \{ ok: false, error: "etapa" \};\s*if \(p\.pausaAcuerdo\) return \{ ok: false, error: "acuerdo" \};/;
        if (!guarda39.test(rs39)) F("39d · firmar la primera oferta con un acuerdo en otro depto no se rechaza");
        if (!guarda39.test(b4s39)) F("39d · firmar una ronda (aceptar, proponer, reactivar fuera de plazo) con un acuerdo en otro depto no se rechaza");
        if (!/export async function promoverCola\(admin: SupabaseClient, userId: string, deps: DepsAviso \| null = null\): Promise<string \| null> \{\s*if \(await deptoConAcuerdo\(admin, userId, null\)\) return null;/.test(b4s39)) F("39d · la oferta en espera avanza sola con un acuerdo vigente");
        if (!/return \{ ok: false, error: "estado" \};\s*if \(await deptoConAcuerdo\(admin, f\.user_id as string, f\.depto_id as string\)\) return \{ ok: false, error: "acuerdo" \};\s*const venceAt = venceAlTerminar\(ahora\);/.test(b4s39)) F("39d · el admin puede presentar una oferta con un acuerdo en otro depto");
        if (!/\.eq\("estado", "elegido"\)\.in\("etapa", ETAPAS_CON_ACUERDO as unknown as string\[\]\)/.test(ac39) || !/if \(exceptoDeptoId\) q = q\.neq\("id", exceptoDeptoId\);/.test(ac39) || ETAPAS_CON_ACUERDO.join("|") !== "en_firme|promesa|escritura|inscrito")
          F("39d · deptoConAcuerdo no mira las etapas con acuerdo de los otros deptos");
        {
          // La cola, ejercida: con un acuerdo, promoverCola no escribe nada.
          const stCola39 = stubB4({ id: "c39", aviso_id: "a39", monto_uf: 2900, es_prueba: true }, "x@x"); const sbCola39 = stCola39.sb as unknown as { from: (t: string) => unknown };
          const fromOrig39 = sbCola39.from;
          (stCola39.sb as unknown as { from: (t: string) => unknown }).from = (t: string) => t === "inv_deptos" ? { select: () => { const c: unknown = new Proxy({}, { get(_o, k) { if (k === "then") return (ok: (x: unknown) => void) => ok({ data: [{ id: "d-acuerdo" }], error: null }); return () => c; } }); return c; } } : fromOrig39(t);
          const prom39 = await promoverCola(stCola39.sb, "u39");
          if (prom39 !== null || stCola39.escrito.length) F(`39d · con un acuerdo, la cola avanzó sola (${JSON.stringify(stCola39.escrito)})`);
        }
        // 39e · El paso a «acuerdo» deja la fecha de la etapa y la línea de la bitácora, en los tres caminos (aceptada por quien vende,
        // aceptar su precio comunicada y confirmar después de visitar): los tres pasan por pasarAAcuerdo.
        const deptoF39 = stF.escrito.find((x) => x.t === "inv_deptos" && x.op === "update")?.v ?? {}, bit39 = stF.escrito.find((x) => x.t === "inv_bitacora" && x.op === "insert" && (x.v as { accion?: string }).accion === "depto_etapa")?.v as { detalle?: Record<string, unknown> } | undefined;
        if (deptoF39.etapa !== "en_firme" || !deptoF39.etapa_at || bit39?.detalle?.de !== "listo" || bit39?.detalle?.a !== "en_firme")
          F(`39e · aceptar no deja la fecha de la etapa o la línea de la bitácora: ${JSON.stringify({ deptoF39, bit39 })}`);
        const vs39 = codigo("src/lib/invierte-v2/visita-servidor.ts");
        if ((b4s39.match(/await pasarAAcuerdo\(admin, f\.depto_id as string, \{ tipo: "admin", email: quien\.email \}, iso\);/g) ?? []).length !== 2 || !/await pasarAAcuerdo\(admin, x\.depto\.id, \{ tipo: "persona", email: user\.email \}, iso\);/.test(vs39)
          || /from\("inv_deptos"\)\.update\(\{ etapa: "en_firme"/.test(b4s39 + vs39) || !/update\(\{ etapa: "en_firme", etapa_at: iso, updated_at: iso \}\)/.test(ac39) || !/accion: "depto_etapa", detalle: \{ aviso_id: d\.aviso_id, de: d\.etapa, a: "en_firme", motivo: "oferta_aceptada" \}/.test(ac39))
          F("39e · algún camino pasa a «acuerdo» sin la fecha de la etapa o sin la bitácora");
        // 39f · El admin muestra el texto que ve la persona, no los códigos internos.
        const ctl39 = codigo("src/app/admin/invierte-v2/controles.tsx");
        if (TEXTO_ESTADO_OFERTA.en_firme !== "Acuerdo" || TEXTO_ETAPA.en_firme !== "Acuerdo" || !/<b>Etapa:<\/b> \{enPausa \? "En pausa \(acuerdo en otro depto\)" : textoAdmin\(TEXTO_ETAPA, etapa\)\}/.test(ctl39) || !/ · ronda \{o\.ronda \?\? 1\} · \{enPausa && o\.estado === "en_cola" \? "En pausa" : textoAdmin\(TEXTO_ESTADO_OFERTA, o\.estado\)\}/.test(ctl39)
          || !/respuesta: \$\{textoAdmin\(TEXTO_ESTADO_OFERTA, o\.respuesta\)\.toLowerCase\(\)\}/.test(ctl39) || !/Correo «\{\(CORREO_OFERTA as Record<string, \{ asunto: string \}>\)\[a\.evento\]\?\.asunto \?\? a\.evento\}»/.test(ctl39) || /\{o\.estado\}|\{etapa\}|Correo «\{a\.evento\}»/.test(ctl39))
          F("39f · el admin muestra códigos internos (en_firme, aceptada_en_firme) en vez del texto que ve la persona");
        // ── 40 · LA PAUSA, SEGUNDA VUELTA (25-nov-2026, Fabrizio, con su cuenta en el preview).
        // 40a · El camino en pausa dice «En pausa» también en la línea de PC (el corto del paso actual), no «Franco está en eso».
        const camC40 = caminoDepto("listo", { estado: "en_cola", montoUF: 2900, enFirmeComo: null }, true), camF40 = caminoDepto("confirmando", null, true);
        if (camC40.pasos[1].corto !== "En pausa" || camF40.pasos[0].corto !== "En pausa" || camF40.pasos[0].s !== "En pausa · tienes un acuerdo por otro depto" || caminoDepto("listo", { estado: "en_cola", montoUF: 2900, enFirmeComo: null }).pasos[1].corto !== "Franco está en eso")
          F(`40a · el camino en pausa no dice «En pausa» en la línea de PC: ${JSON.stringify({ c: camC40.pasos[1], f: camF40.pasos[0] })}`);
        // 40b · Confirmando también se pausa: Lo que sigue con el texto del depto sin oferta (con la segunda línea ajustada), la base y la
        // página (el acuerdo se mira también en confirmando). Sin acuerdo, como antes.
        const conf40 = loQueSigue("confirmando", "aprobada", "/pre", null, "", { avisoId: "a40", ahora: ah30, pausaAcuerdo: true });
        const bConf40 = estadoEnBase("confirmando", "aprobada", null, null, ah30, true);
        if (conf40?.titulo !== "Tienes un acuerdo por otro depto. Este depto queda en pausa." || conf40.texto !== "Si ese negocio no sigue, Franco te va a preguntar cómo quieres seguir." || conf40.chip !== "En pausa"
          || bConf40.chip !== "En pausa" || bConf40.linea !== "Este depto queda en pausa" || loQueSigue("confirmando", "aprobada", "/pre", null, "", { avisoId: "a40", ahora: ah30 })?.titulo !== "Franco está confirmando este depto con quien lo vende"
          || !/etapa === "listo" \|\| etapa === "confirmando" \? deptoConAcuerdo\(admin, userId, f\.id as string\) : Promise\.resolve\(null\)/.test(codigo("src/lib/invierte-v2/depto-pagina-servidor.ts")))
          F(`40b · un depto en confirmando no queda en pausa con un acuerdo: ${JSON.stringify({ conf40, bConf40 })}`);
        // 40c · «Gestionar al corredor» queda en pausa con su depto: no es pendiente mientras haya acuerdo; sin acuerdo, vuelve. Lo mismo en el
        // conteo de la lista del admin.
        const ep40 = avisosEnPausa([{ avisoId: "A", etapa: "en_firme", estadoOferta: "en_firme" }, { avisoId: "B", etapa: "confirmando", estadoOferta: null }, { avisoId: "C", etapa: "listo", estadoOferta: "en_cola" }, { avisoId: "D", etapa: "listo", estadoOferta: "presentada" }]);
        const sinAc40 = avisosEnPausa([{ avisoId: "B", etapa: "confirmando", estadoOferta: null }, { avisoId: "C", etapa: "listo", estadoOferta: "en_cola" }]);
        if (ep40.has("A") || !ep40.has("B") || !ep40.has("C") || ep40.has("D") || sinAc40.size || !tareaEnPausa({ tipo: "gestionar_corredor", aviso_id: "B" }, ep40) || tareaEnPausa({ tipo: "gestionar_corredor", aviso_id: "B" }, sinAc40) || tareaEnPausa({ tipo: "presentar_oferta", aviso_id: "B" }, ep40))
          F(`40c · los deptos o la tarea en pausa no son los que dijo Fabrizio: ${JSON.stringify({ ep40: Array.from(ep40), sinAc40: Array.from(sinAc40) })}`);
        const fichaAdm40 = codigo("src/app/admin/invierte-v2/[userId]/page.tsx"), listaAdm40 = codigo("src/app/admin/invierte-v2/page.tsx");
        if (!/const pendientes = \(tareas \?\? \[\]\)\.filter\(\(t\) => t\.estado === "pendiente" && !tareaEnPausa\(/.test(fichaAdm40) || !/<GestionDepto userId=\{userId\} avisoId=\{id\} enPausa=\{enPausa\.has\(id\)\}/.test(fichaAdm40)
          || !/if \(t\.user_id && !tareaEnPausa\(\{ tipo: t\.tipo as string, aviso_id: \(t\.aviso_id as string \| null\) \?\? null \}, enPausaDe\.get\(t\.user_id as string\) \?\? new Set\(\)\)\)/.test(listaAdm40))
          F("40c · el admin sigue mostrando «Gestionar al corredor» como pendiente en un depto en pausa");
        // 40d · El admin dice «En pausa»: en la etapa del depto y en la oferta en espera de un depto en pausa.
        const ctl40 = codigo("src/app/admin/invierte-v2/controles.tsx");
        if (!/<b>Etapa:<\/b> \{enPausa \? "En pausa \(acuerdo en otro depto\)" : textoAdmin\(TEXTO_ETAPA, etapa\)\}/.test(ctl40) || !/\{enPausa && o\.estado === "en_cola" \? "En pausa" : textoAdmin\(TEXTO_ESTADO_OFERTA, o\.estado\)\}/.test(ctl40) || !/<OfertaAdmin o=\{oferta\} pruebas=\{pruebas\} esPrueba=\{esPrueba\} avisos=\{avisos\} enPausa=\{enPausa\} \/>/.test(ctl40))
          F("40d · el admin no dice «En pausa» en el depto o en su oferta en espera");
        // 40e · La oferta en espera sin acuerdo: sin «Nunca se presenta sola.»; al pasar sola a «por presentar», el correo (con su depto para
        // verla o retirarla; la a firme dice que ya no se retira), por avisarPersona (solo a la lista). Ejercido con la cola.
        if (CORREO_OFERTA.cola_por_presentar.asunto !== "Franco va a presentar tu oferta" || !EVENTOS_CON_ACCION.includes("cola_por_presentar") || !EVENTOS_CON_ACCION.includes("cola_por_presentar_firme") || urlCorreoOferta("cola_por_presentar", "a40") !== urlDepto("a40")
          || !/puedes retirarla/.test(CORREO_OFERTA.cola_por_presentar.parrafo({ depto: "D", montoUF: 2900, otroUF: null, vence: null })) || /puedes retirarla/.test(CORREO_OFERTA.cola_por_presentar_firme.parrafo({ depto: "D", montoUF: 2900, otroUF: null, vence: null })))
          F("40e · el correo de la oferta que pasa a «por presentar» no es el que pidió Fabrizio");
        {
          const enviados40: string[] = [];
          const deps40 = { correo: async (x: { evento: string }) => { enviados40.push(x.evento); return { ok: true }; }, puedeRecibir: async () => true } as unknown as Parameters<typeof promoverCola>[2];
          const stP40 = stubB4({ id: "c40", user_id: "u40", aviso_id: "a40", depto_id: "d40", estado: "firmada", monto_uf: 2900, es_prueba: true, sujeta_a_visita: true }, "lista@x.cl");
          await promoverCola(stP40.sb, "u40", deps40);
          const stF40 = stubB4({ id: "c41", user_id: "u40", aviso_id: "a40", depto_id: "d40", estado: "firmada", monto_uf: 2900, es_prueba: true, sujeta_a_visita: false }, "lista@x.cl");
          await promoverCola(stF40.sb, "u40", deps40);
          const sinDeps40 = stubB4({ id: "c42", user_id: "u40", aviso_id: "a40", depto_id: "d40", estado: "firmada", monto_uf: 2900, es_prueba: true }, "lista@x.cl");
          await promoverCola(sinDeps40.sb, "u40");
          if (enviados40.join("|") !== "cola_por_presentar|cola_por_presentar_firme" || !stP40.escrito.some((x) => x.t === "inv_ofertas" && (x.v as { estado?: string }).estado === "firmada"))
            F(`40e · la oferta en espera que pasa a «por presentar» no le avisa a la persona (o avisa sin la lista): ${JSON.stringify(enviados40)}`);
        }
        const b4s40 = codigo("src/lib/invierte-v2/b4-servidor.ts");
        if ((b4s40.match(/await promoverCola\(admin, (f\.user_id as string|user\.id), deps\);/g) ?? []).length !== 3 || !/retirarOferta\(createServiceClient\(\), u, b\.avisoId, contextoDe\(request\), new Date\(\), DEPS_AVISO_B4\)/.test(codigo("src/app/api/invierte-v2/oferta/route.ts")))
          F("40e · algún camino que hace avanzar la cola (rechazada, vencida o retirada por la persona) no manda el aviso");
        // 40f · La contraoferta fuera de plazo en pausa: el chip «En pausa», sin «Te toca a ti» ni «Franco sugiere».
        const rc40 = codigo("src/components/invierte-v2/ResponderContraoferta.tsx");
        if (!/\{d\.pausaAcuerdo \? <span className="iv2-chip-franco" data-inv2="co-chip">\{B\.pausaChip\}<\/span> : <span className="iv2-chip-tuyo"/.test(rc40) || !/\{!d\.pausaAcuerdo && <section className="iv2-co-sugiere"/.test(rc40))
          F("40f · la contraoferta en pausa sigue con «Te toca a ti» o con «Franco sugiere»");
        // 40g · La contraoferta en pausa, sin «Franco sugiere» en la barra ni en la tabla (ni columna destacada): no hay nada que decidir
        // mientras dure (Fabrizio, 25-nov-2026). Sin pausa, la sugerencia sigue. Se dibuja el componente con y sin pausa.
        {
          const datos40 = { avisoId: "a40", ofertaId: "o40", tuUF: 2936, ellosUF: 3010, sugeridaUF: 2966, accion: "proponer", topeEsComprar: false, pisoUF: 2874, altoUF: 2966, publicadoUF: 3090, venceAt: null, fueraDePlazo: true, otraViva: null, cifras: { tu: null, sugerida: null, ellos: null }, visita: null } as unknown as Parameters<typeof ResponderContraoferta>[0]["d"];
          const conPausa40 = renderToStaticMarkup(createElement(ResponderContraoferta, { d: { ...datos40, pausaAcuerdo: true }, volverA: "/x" }));
          const sinPausa40 = renderToStaticMarkup(createElement(ResponderContraoferta, { d: datos40, volverA: "/x" }));
          if (/Franco sugiere|punto-sugerida|co-precio-sugerida|data-destacada|iv2-co-franja/.test(conPausa40) || !/punto-sugerida/.test(sinPausa40) || !/co-precio-sugerida/.test(sinPausa40) || !/data-destacada/.test(sinPausa40) || !/iv2-co-franja/.test(sinPausa40)) /* ⚠ ACTA (25-nov-2026, Fabrizio): la franja del rango, tampoco. */
            F(`40g · la contraoferta en pausa sigue mostrando «Franco sugiere» en la barra o la tabla (o la perdió sin pausa): ${(conPausa40.match(/.{0,60}(Franco sugiere|punto-sugerida|co-precio-sugerida|data-destacada|iv2-co-franja).{0,40}/) ?? [""])[0]}`);
        }
        // 32h · El reporte del admin: los puntos se limpian; la línea por defecto es el primer arreglo nuevo o «coincide».
        const lp32 = limpiarPuntos([{ tema: " Baños ", texto: "Filtración en el cielo: hay que repararla.", arreglo: true, enFotos: false }, { tema: "", texto: "x" }, { tema: "Ruido", texto: "Silencioso", arreglo: false, enFotos: true }]);
        if (!lp32 || lp32.length !== 2 || lp32[0].tema !== "Baños" || lp32[1].enFotos || lineaPorDefecto(lp32, "arreglos_menores") !== "Filtración en el cielo" || lineaPorDefecto(lp32, "coincide") !== "El estado coincide con las fotos" || limpiarPuntos([]) !== null) F("32h · los puntos del reporte o su línea por defecto no se arman bien");
        if (!conArreglo(visitaMuestra("arreglo")) || conArreglo(visitaMuestra("coincide")) || conArreglo(visitaMuestra("arreglo", "pedida"))) F("32h · conArreglo no distingue el reporte publicado con un arreglo");
      }
      }
      // 24l · Los arreglos de la lectura: solo concretos; sin «no se ve» ni «falta información»; en el esquema y la versión.
      if (limpiarArreglos(["la cocina tiene muebles dañados", "no se ve el baño", "falta información del estado", "piso manchado"]).join("|") !== "la cocina tiene muebles dañados|piso manchado" || !(ESQUEMA_LECTURA_FRANCO as unknown as { required: string[] }).required.includes("arreglos") || VERSION_LECTURA15 < 13) F("24l · la lectura no deja solo arreglos concretos (o falta en el esquema o la versión no subió)");
      // 24m · La fecha de publicación: se captura de la ficha que ya se lee, y se guarda aparte (sin romper el guardado si falta la columna).
      const html24 = `<html><body><span>Publicado hace 3 días</span><script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ props: { pageProps: { initialState: { property: { property: { data: { multimedia: { images: [] }, description: "x", address: { street: "Serrano 1" }, publishedAt: "2026-10-01T10:00:00Z", stats: { daysPublished: 52 } } } } } } } })}</script></body></html>`;
      const d24 = parsearDetalleFicha(html24);
      if (d24?.publicado?.campos?.publishedAt !== "2026-10-01T10:00:00Z" || d24?.publicado?.campos?.["stats.daysPublished"] !== 52 || d24?.publicado?.texto !== "Publicado hace 3 días") F(`24m · la fecha de publicación no se captura de la ficha (${JSON.stringify(d24?.publicado)})`);
      if (!/if \(!error\) await admin\.from\("publicacion_detalle"\)\.update\(\{ publicado_info: detalle\.publicado \?\? null \}\)\.eq\("aviso_id", avisoId\)\.then\(\(\) => undefined, \(\) => undefined\);/.test(codigo("src/lib/guia/ficha-servidor.ts"))) F("24m · la fecha de publicación no se guarda aparte (podría romper el guardado del detalle)");
    }

    // ── 18 · LECTURAS QUE FALLAN Y LA CORTA DE UNA FRASE (20-nov-2026, Fabrizio, tercera ronda) ──────────────────────────────────
    {
      // 18a · La causa de las dos lecturas en error (b20a316f y b4302934): la API rechazaba la lectura entera con «Unable to download
      // the file» (400, logs del preview) porque fotos de la publicación ya no existen en la fuente (404; en b20a316f las 19). Franco
      // baja las fotos y las pasa como imagen; las que no bajan se saltan, y entonces no son «todas».
      const ia18 = codigo("src/lib/invierte-v2/lectura-franco-ia.ts");
      if (!/source: \{ type: "base64", media_type: f\.media_type, data: f\.data \}/.test(ia18) || /source: \{ type: "url"/.test(ia18)) F("18a · las fotos van a la API por URL (una borrada en la fuente tumba la lectura entera)");
      {
        const resp = (ok: boolean, tipo: string, bytes = 10) => ({ ok, headers: { get: () => tipo }, arrayBuffer: async () => new Uint8Array(bytes).buffer }) as unknown as Response;
        const urls = ["https://x/0.jpg", "https://x/1.jpg", "https://x/2.jpg", "https://x/3.jpg"];
        const pedir = (async (u: string) => (u.endsWith("1.jpg") ? resp(false, "application/xml") : u.endsWith("2.jpg") ? resp(true, "text/html") : resp(true, "image/jpeg"))) as unknown as typeof fetch;
        const b = await bajarFotos18(urls, pedir);
        if (b.map((x) => (x ? x.media_type : "-")).join("|") !== "image/jpeg|-|-|image/jpeg") F("18a · las fotos que no bajan (404, o que no son imagen) no se saltan, o se pierde el orden");
      }

      // 18b · Se guarda siempre el error real (qué fue y su detalle, con el intento), nunca la palabra «error» sola; y un límite de
      // pedidos, una API sobrecargada o un corte se reintentan ahí mismo con espera creciente.
      const c429 = clasificarError18({ status: 429, error: { error: { type: "rate_limit_error", message: "Too many" } } });
      const c400 = clasificarError18({ status: 400, error: { error: { type: "invalid_request_error", message: "Unable to download the file." } } });
      const cTiempo = clasificarError18({ name: "APIConnectionTimeoutError", message: "Request timed out." });
      if (c429.motivo !== "limite" || !c429.reintentar || c400.motivo !== "solicitud" || c400.reintentar || !/400 invalid_request_error: Unable to download the file\./.test(c400.detalle) || cTiempo.motivo !== "corte" || !cTiempo.reintentar) F("18b · el error no se clasifica (límite, corte, solicitud) o se pierde su detalle");
      if (textoError18(2, "limite", "429 rate_limit_error: Too many") !== "[intento 2] limite: 429 rate_limit_error: Too many" || intentosDe18("[intento 3] corte: x") !== 3 || intentosDe18("error") !== 1 || intentosDe18(null) !== 0) F("18b · el error guardado no lleva su intento y su detalle");
      const sv18 = codigo("src/lib/invierte-v2/lectura-franco-servidor.ts");
      if (!/error: textoError\(intento, r\.motivo, r\.detalle\)/.test(sv18) || /error: r\.motivo\b/.test(sv18)) F("18b · la lectura en error guarda la palabra y no el error real");
      if (INTENTOS_LLAMADA18 < 2 || !/if \(!c\.reintentar\) break;/.test(ia18) || !/await esperar\(ESPERAS_MS\[/.test(ia18) || !(ESPERAS_MS18[1] > ESPERAS_MS18[0])) F("18b · un límite de pedidos o un corte no se reintenta con espera creciente");

      // 18c · La corta: exactamente tres líneas, cada una UNA frase de 110 caracteres como máximo; en la instrucción, en el esquema
      // (maxLength; la API no acepta minItems 3, medido) y en el código, que la rehace si no cumple (no la corta a la mitad).
      const ok3 = { alerta: { nivel: "ninguna" as const, motivo: null }, larga: [], corta: ["Cocina renovada y lista para arrendar.", "Dos dormitorios con clóset.", "Metro a pie."] };
      if (problemaCorta18(ok3) !== null) F("18c · una corta válida no pasa");
      // ⚠ ACTA (20-nov-2026, revisión de Fabrizio, pasos 1 a 5): el tope de la corta es 120 (los ejemplos de síntesis de Fabrizio llegan a 113; la instrucción pide unos 110).
      if (problemaCorta18({ ...ok3, corta: ok3.corta.slice(0, 2) }) === null || problemaCorta18({ ...ok3, corta: [...ok3.corta.slice(0, 2), "x".repeat(120) + "."] }) === null || problemaCorta18({ ...ok3, corta: [...ok3.corta.slice(0, 2), "x".repeat(119) + "."] }) !== null || problemaCorta18({ ...ok3, corta: [...ok3.corta.slice(0, 2), "La cocina está bien. El baño no."] }) === null) F("18c · pasa una corta de menos líneas, más larga de 120 o de dos frases");
      if (problemaCorta18({ ...ok3, alerta: { nivel: "revisar", motivo: "y".repeat(130) } }) === null) F("18c · el motivo de la alerta pasa de 120 caracteres");
      if (!/EXACTAMENTE tres líneas para la tarjeta del resultado, sin etiqueta\. Cada línea es UNA sola frase de unos 110 caracteres \(nunca más de 120/.test(INSTRUCCION_LECTURA_FRANCO) || ESQUEMA_LECTURA_FRANCO.properties.corta.items.properties.texto.maxLength !== 200 || ESQUEMA_LECTURA_FRANCO.properties.corta.minItems !== 1) F("18c · la regla de la corta no está en la instrucción o en el esquema");
      if (!/const problema = problemaCorta\(lectura\);\s*if \(problema\) \{ ultima = \{ motivo: "corta", detalle: problema \};[^\n]*?continue; \}/.test(ia18)) F("18c · una corta que no cumple no se rehace");
      if (VERSION_LECTURA15 < 6) F("18c · la versión no subió: las lecturas con la corta larga no se rehacen");
      if (!/if \(c != null\) gastado = \(gastado \?\? 0\) \+ c;/.test(ia18) || !/costoUsd: gastado,/.test(ia18)) F("18c · el costo guardado no suma los intentos (una corta que se rehace también se paga)");

      // 18d · Una lectura en error: la tarjeta muestra sus fotos (no dependen de la lectura) y no muestra el recuadro; y se reintenta
      // cuando alguien vuelve a ver el depto, con espera creciente y un tope de intentos.
      const lq18 = codigo("src/components/invierte-v2/LoQueVeFranco.tsx");
      if (!/if \(typeof d\?\.fotos === "number" && d\.fotos !== fotos\) \{ fotos = d\.fotos; avisarFotos\(avisoId, fotos\); \}/.test(lq18) || !/else if \(r\.status !== 202\) return \{ lectura: null, fotos \};/.test(lq18) || !/if \(!l\) return null;/.test(lq18)) F("18d · con la lectura en error, la tarjeta no muestra las fotos o muestra el recuadro");
      const fd18 = codigo("src/components/invierte-v2/FotosDepto.tsx");
      if (!/const romper = \(\) => \{ const nueva = new Set\(rotas\); nueva\.add\(i\); setRotas\(nueva\); const k = siguiente\(i, nueva\); if \(k != null\) setI\(k\); \};/.test(fd18)) F("18d · una foto rota (también la primera) no se salta");
      const ruta18 = codigo("src/app/api/invierte-v2/foto/route.ts");
      if (!/if \(!r\.ok \|\| !respuestaFotoValida\(tipo, largo\)\) return ROTA\(\);/.test(ruta18) || !/if \(!user\) return NO_EXISTE\(\);/.test(ruta18) || !/onLoad=\{\(e\) => \{ if \(e\.currentTarget\.naturalWidth <= 1\) romper\(\);/.test(fd18)) F("18d · una foto que la fuente borró llena la consola de 404 (o la tarjeta no la reconoce como rota)");
      if (!/data-buscando=\{rotas\.size > 0 && !buena \? "1" : undefined\}/.test(fd18) || !/else setBuena\(true\);/.test(fd18) || !/\.iv2-fotos\[data-buscando\] \{ display: none; \}/.test(leer("src/components/invierte-v2/invierte-v2.css"))) F("18d · mientras busca una foto que cargue, la tarjeta muestra un recuadro vacío con flechas");
      const ahora = new Date("2026-11-20T17:00:00Z");
      const hace = (min: number) => new Date(ahora.getTime() - min * 60_000).toISOString();
      if (!reintentable18({ estado: "error", error: "[intento 1] solicitud: 400", updated_at: hace(3) }, ahora)) F("18d · una lectura en error no se reintenta a los pocos minutos");
      if (reintentable18({ estado: "error", error: "[intento 1] solicitud: 400", updated_at: hace(1) }, ahora) || reintentable18({ estado: "error", error: "[intento 2] corte: x", updated_at: hace(3) }, ahora)) F("18d · el reintento no espera, o la espera no crece con los intentos");
      if (reintentable18({ estado: "error", error: `[intento ${TOPE_INTENTOS18}] corte: x`, updated_at: hace(600) }, ahora) || reintentable18({ estado: "lista", error: null, updated_at: hace(600) }, ahora)) F("18d · el reintento no tiene tope (o reintenta una lectura lista)");
      if (!/if \(errorVigente && !reintentable\(f, ahora\)\) return \{ estado: "error" \};\s*const intento = errorVigente \? intentosDe\(f\.error\) \+ 1 : 1;/.test(sv18)) F("18d · lecturaDe no reintenta la lectura en error");

      // 18e · Como mucho dos lecturas a la vez desde la página, con espera creciente ante un límite de pedidos o un corte.
      // 18f · ⚠ ACTA (20-nov-2026, Fabrizio): si no se puede bajar NINGUNA foto (la publicación no trae, o todas ya no existen en la
      // fuente, como b20a316f), cuenta como sin ninguna foto del interior: alerta grave que pone el código, primera línea de la corta,
      // y no se recomienda como alternativa (igual que el 7022b35a).
      const base18 = { alerta: { nivel: "ninguna" as const, motivo: null }, larga: [], corta: ["A.", "B.", "C."] };
      const sf = conAlertaSinFotos18(base18);
      if (sf.alerta.nivel !== "grave" || sf.alerta.motivo !== MOTIVO_SIN_FOTOS18 || sf.corta.join("|") !== `${MOTIVO_SIN_FOTOS18}|A.|B.` || recomendable(sf) || problemaCorta18(sf) !== null) F("18f · sin fotos que se puedan ver no queda grave, primera en la corta y fuera de las recomendadas");
      if (!/const lectura = saneada\.lectura && !fotos\.length \? conAlertaSinFotos\(saneada\.lectura\) : saneada\.lectura;/.test(ia18)) F("18f · la lectura sin ninguna foto que se pueda ver no lleva la alerta grave");

      if (LECTURAS_EN_PARALELO18 !== 2 || !/const r = await conTurno\(\(\) => fetch\(URL_LECTURA,/.test(lq18) || !/if \(r\.status === 429 \|\| r\.status >= 500\) espera = esperaReintento\(cortes\+\+\);/.test(lq18) || !(esperaReintento18(1) > esperaReintento18(0))) F("18e · las lecturas se piden todas a la vez, o sin espera creciente ante un límite o un corte");
    }

    // ── 17 · LA RED DEL SANEADO Y SU REGISTRO; EL CHIP DE LA ENTRADA (20-nov-2026, Fabrizio) ───────────────────────────────────
    {
      // 17a · La red borra SOLO líneas que citan plata (precio, arriendo, flujo, gastos comunes: en UF o en pesos) o comparan el
      // precio (en palabras o con un porcentaje). Años, pisos, dormitorios, m² y distancias se quedan: la regla de antes se llevaba
      // frases válidas como «a 300 m del metro» o «un 30 % más grande».
      const borra: [string, string][] = [["Precio de UF 2.700.", "precio_uf"], ["Cuesta 2.700 UF.", "precio_uf"], ["Gastos comunes de $80.000.", "pesos"], ["Se arrienda en 450 mil.", "pesos"], ["Deja 2 millones al año.", "pesos"], ["Sale a 60 UF por m².", "precio_uf"], ["El precio por m² es alto.", "precio_m2"], ["Está bajo su zona.", "comparacion"], ["Más barato que sus parecidos.", "comparacion"], ["Un 34 % bajo su zona.", "comparacion"], ["Subió un 20 % desde marzo.", "porcentaje"], ["Cuesta un 15 % menos.", "porcentaje"]];
      for (const [t, r] of borra) if (reglaDescarte17(t) !== r) F(`17a · «${t}» debía caer por ${r} (cae por ${reglaDescarte17(t) ?? "nada"})`);
      for (const t of ["Según la publicación, el edificio es de 2010.", "Es un piso 7 con vista despejada.", "Cuatro dormitorios y 2 baños.", "Tiene 96 m² útiles.", "El tercer dormitorio mide 6,6 m².", "A 5 minutos a pie del metro.", "A 300 m del metro Santa Ana.", "A 1,2 km del metro.", "El living es un 30 % más grande que el dormitorio.", "La publicación no explica su precio: pregúntalo."]) if (reglaDescarte17(t) !== null) F(`17a · «${t}» se borra (por ${reglaDescarte17(t)}) y es una frase válida`);

      // 17b · Cada línea que el saneado borra queda registrada: el campo, el texto y la regla.
      const reg = sanearConRegistro17({ alerta: { nivel: "revisar", motivo: "Cuesta un 30 % menos que su zona." }, larga: [{ etiqueta: "Estado", texto: "Bien.", fuente: "fotos" }, { etiqueta: "Ubicación", texto: "A 300 m del metro.", fuente: "datos" }, { etiqueta: "Ojo", texto: "Gastos comunes de $90.000.", fuente: "publicacion" }], corta: [{ texto: "Precio de UF 2.700.", fuente: "datos" }, { texto: "Piso 7.", fuente: "publicacion" }] }, { fotosCompletas: false });
      const vistos = reg.descartes.map((d) => `${d.campo}:${d.regla}`).sort().join("|");
      if (vistos !== "alerta:comparacion|corta:precio_uf|larga:pesos" || !reg.lectura || reg.lectura.larga.length !== 2 || reg.lectura.corta.join("|") !== "Piso 7.") F(`17b · el registro de lo borrado no dice campo y regla de cada línea (${vistos})`);
      const conFaltan = sanearConRegistro17({ alerta: { nivel: "ninguna", motivo: null }, larga: [{ etiqueta: "Ojo", texto: "Pide fotos del baño.", fuente: "fotos" }, { etiqueta: "Estado", texto: "Bien.", fuente: "fotos" }], corta: [] }, { fotosCompletas: false });
      if (conFaltan.descartes.map((d) => d.regla).join("|") !== "faltan_fotos") F("17b · el registro no anota la línea de fotos que faltan cuando la lectura no las recibió todas");

      // 17c · El registro se guarda (columna `descartes`, SQL para Claude) aparte de la lectura —si la columna falta, la lectura no se
      // pierde— y queda en el log.
      const ia17 = codigo("src/lib/invierte-v2/lectura-franco-ia.ts");
      const sv17 = codigo("src/lib/invierte-v2/lectura-franco-servidor.ts");
      if (!/for \(const d of descartes\) console\.warn\(`\[inv2\] lectura de Franco: el saneado borró una línea \(\$\{d\.campo\}, regla \$\{d\.regla\}\): \$\{d\.texto\}`\);/.test(ia17) || !/return \{ ok: true, lectura, descartes,/.test(ia17)) F("17c · lo que borra el saneado no queda en el log o no vuelve a quien guarda");
      const iGuarda = sv17.indexOf('estado: "lista", version: VERSION_LECTURA, lectura: r.lectura'), iDesc = sv17.indexOf("await admin.from(T).update({ descartes: r.descartes }).eq(\"aviso_id\", avisoId).then(() => undefined, () => undefined);");
      if (iGuarda < 0 || iDesc < 0 || iDesc < iGuarda) F("17c · el registro no se guarda aparte, después de la lectura");
      if (!/alter table public\.lecturas_franco add column if not exists descartes jsonb;/.test(leer("supabase/migrations/20261126_lecturas_franco_descartes.sql"))) F("17c · falta el SQL de la columna del registro");

      // 17d · Los detalles de su depto de entrada, antes de elegirlo, dicen «El que elegiste», como el resultado.
      if (DETALLES_COPY.chipEntrada !== "El que elegiste" || DETALLES_COPY.chipSuyo !== "Uno de tus deptos") F("17d · el chip de la entrada no dice «El que elegiste» (o cambió «Uno de tus deptos»)");
    }

    // ── 16 · LA PRUEBA DEL RESULTADO DE FABRIZIO, SEGUNDA RONDA (20-nov-2026) ─────────────────────────────────────────────────
    {
      // 16a · Su depto de entrada, abierto desde el resultado antes de elegir, va en modo Invierte aunque tenga alerta grave o no
      // tenga fotos. El 7022b35a (sin fotos, grave) se abría como el informe común: caía en la rama de los recomendados, donde
      // «grave» devuelve null. La entrada se decide ANTES de esa rama, por su fila en la base.
      const md = codigo("src/lib/invierte-v2/detalles-modo-servidor.ts");
      const iEnt = md.search(/if \(fila\?\.estado === "opcion" && fila\.origen === "entrada"\) return \{ cabeza, relacion: "entrada", avisoId, alcanza: !!v\.alcanza,/);
      const iGrave = md.indexOf("if (!recomendable(cabeza.lectura)) return null;");
      if (iEnt < 0 || iGrave < 0 || iEnt > iGrave || !/if \(v\.estado === "listo"\) \{\s*const \{ data: fila \} = await admin\.from\("inv_deptos"\)\.select\("estado, origen"\)\.eq\("user_id", userId\)\.eq\("aviso_id", avisoId\)\.maybeSingle\(\);/.test(md)) F("16a · su depto de entrada no va en modo Invierte con alerta grave (la entrada no se decide antes de la rama de los recomendados)");
      if (/if \([^)]*fotos[^)]*\)\s*return null/.test(md) || /cabeza\.fotos\s*(?:===|<|>|&&)/.test(md)) F("16a · el modo Invierte depende de que haya fotos");

      // 16b · En los detalles: el chip «Uno de tus deptos» y la acción de la entrada («Es el depto que elegiste…» y «Seguir con
      // este» si le alcanza). Sin fotos, el bloque de fotos no se dibuja y «Lo que ve Franco» sí.
      const di = codigo("src/components/invierte-v2/DetallesInvierte.tsx");
      if (!/\{modo\.relacion === "entrada"\s*\? <span className="iv2-det-chip iv2-det-chip-suyo" data-inv2="chip-entrada">\{D\.chipEntrada\}<\/span>/.test(di) || !/modo\.relacion === "entrada" \? \(\s*<>\s*<p className="iv2-det-accion-t" data-inv2="estado-entrada">\{modo\.alcanza \? D\.estadoEntrada : D\.fueraDeAlcance\}<\/p>\s*\{modo\.alcanza && \(\s*<SumarDepto avisoId=\{modo\.avisoId\}/.test(di)) F("16b · los detalles de su depto de entrada no llevan el chip o la acción");
      if (DETALLES_COPY.estadoEntrada !== "Es el depto que elegiste. Decide en tu resultado si sigues con él.") F("16b · el texto de la acción de la entrada cambió");
      const dc = codigo("src/components/invierte-v2/DetallesCabezaCliente.tsx");
      if (!/<FotosDepto avisoId=\{avisoId\} n=\{fotos\} clase="iv2-det-fotos" \/>\s*\{children\}\s*(?:\{\}\s*)?<LoQueVeFranco avisoId=\{avisoId\} variante="detalles"/.test(dc)) F("16b · «Lo que ve Franco» de los detalles depende de las fotos");

      // 16c · ⚠ ACTA (20-nov-2026, tercera ronda): el respaldo que llenaba la corta con la larga se RETIRÓ —en el elegido 2639896e las
      // tres líneas eran las de la larga (178, 145 y 115 caracteres) y la tarjeta crecía—. Una corta que no cumple se rehace (§18c).
      const sinCorta = sanearLectura({ alerta: { nivel: "ninguna", motivo: null }, larga: [{ etiqueta: "Estado", texto: "Parquet gastado.", fuente: "fotos" }], corta: [] });
      if (!sinCorta || sinCorta.corta.length !== 0 || problemaCorta18(sinCorta) === null) F("16c · una corta vacía se llena con la larga (o pasa como válida) en vez de rehacerse");

      // 16d · Con alerta grave en el elegido, el título lo dice; la casilla sigue marcada y la persona decide.
      const r16 = codigo("src/components/invierte-v2/ResultadoOpciones.tsx");
      if (A12.tituloGrave !== "Tu depto te alcanza, pero revisa esto antes de seguir.") F("16d · el título con alerta grave no es el de Fabrizio");
      if (!/const titulo = p\.caso === "alcanza" && entrada \? \(graves\.has\(entrada\.avisoId\) \? A\.tituloGrave : A\.titulo\(/.test(r16) || !/<LoQueVeFranco avisoId=\{entrada\.avisoId\} variante="elegido" inicial=\{p\.lecturas\[entrada\.avisoId\] \?\? null\} alLlegar=\{siEsGrave\(entrada\.avisoId\)\}/.test(r16)) F("16d · el título no cambia cuando el elegido tiene alerta grave (también cuando la lectura llega después)");
      const ini16 = r16.slice(r16.indexOf("const [marcados, setMarcados]"), r16.indexOf("\n", r16.indexOf("const [marcados, setMarcados]")));
      if (!ini16 || /graves|recomendable/.test(ini16)) F("16d · la alerta grave desmarca su casilla (la persona decide)");
    }

    // ── 15 · LA PRUEBA DEL RESULTADO DE FABRIZIO (20-nov-2026, preview) ─────────────────────────────────────────────────────────
    {
      // 15a · La lectura recibe TODAS las fotos de la publicación, hasta 24 (antes 8: decía que faltaban fotos que sí estaban), y la
      // persona ve las mismas en las flechas. La versión sube para que las de antes se rehagan.
      if (MAX_FOTOS_LECTURA15 !== 24 || VERSION_LECTURA15 < 5 || MAX_FOTOS_VISTA !== MAX_FOTOS_LECTURA15) F("15a · la lectura no recibe hasta 24 fotos, la versión no subió o la persona no ve las mismas fotos que lee Franco");
      const n = (k: number) => Array.from({ length: k }, (_, i) => `https://x/${i}.jpg`);
      if (!fotosCompletas15(n(24)) || fotosCompletas15(n(25)) || !fotosCompletas15(n(1))) F("15a · «recibió todas las fotos» no es «la publicación tiene 24 o menos»");
      const ia15 = codigo("src/lib/invierte-v2/lectura-franco-ia.ts");
      // ⚠ ACTA (20-nov-2026, Fabrizio, tercera ronda): «todas» exige además que bajaran todas (§18a).
      if (!/const completas = fotosCompletas\(e\.fotos\) && fotos\.length === urls\.length;/.test(ia15) || !/son TODAS sus fotos/.test(ia15) || !/así que no digas que falta una foto de algo ni pidas fotos/.test(ia15) || !/No se pudo ver ninguna foto de la publicación: Franco ya marca eso aparte, así que no hables de las fotos/.test(ia15)) F("15a · el mensaje al modelo no le dice si recibió todas las fotos");

      // 15b · Solo puede decir que no hay fotos de algo si las recibió todas: si no, el saneado saca esas líneas y la alerta por eso.
      for (const t of ["Pide fotos del baño antes de ofertar.", "No hay fotos del baño ni de la cocina.", "Faltan fotos del living.", "Las fotos no muestran los baños: pídelas antes de ofertar."]) if (!afirmaFaltanFotos15(t)) F(`15b · no reconoce que «${t}» dice que faltan fotos`);
      for (const t of ["En las fotos se ve la cocina renovada.", "Dos dormitorios y un baño, con metro a pie.", "La publicación dice estudio, pero nuestros datos lo cuentan como de un dormitorio."]) if (afirmaFaltanFotos15(t)) F(`15b · toma «${t}» como si dijera que faltan fotos`);
      const crudo = { alerta: { nivel: "revisar", motivo: "No hay fotos del baño." }, larga: [{ etiqueta: "Ojo", texto: "Pide fotos del baño antes de ofertar.", fuente: "fotos" }, { etiqueta: "Estado", texto: "Cocina renovada.", fuente: "fotos" }], corta: [{ texto: "No hay fotos del baño.", fuente: "fotos" }, { texto: "Cocina renovada.", fuente: "fotos" }] };
      const sinTodas = sanearLectura(crudo, { fotosCompletas: false });
      const conTodas = sanearLectura(crudo, { fotosCompletas: true });
      if (!sinTodas || sinTodas.alerta.nivel !== "ninguna" || sinTodas.larga.some((x) => x.etiqueta === "Ojo") || sinTodas.corta.join("|") !== "Cocina renovada.") F("15b · sin todas las fotos, la lectura igual dice que faltan fotos (o lo deja como alerta)");
      if (!conTodas || !conTodas.larga.some((x) => x.texto === "Pide fotos del baño antes de ofertar.")) F("15b · con todas las fotos, el pedido de fotos no pasa");

      // 15c · Que falten fotos deja de ser alerta: va como línea normal, en forma de pedido. «Revisar», solo datos que se contradicen.
      if (!/Que falten fotos de algo \(el baño, la cocina, un dormitorio\) NUNCA es alerta/.test(I15) || !/«Pide fotos del baño antes de ofertar\.»/.test(I15) || !/Solo puedes decir que no hay fotos de algo, o pedir fotos, si recibiste todas las fotos de la publicación/.test(I15)) F("15c · la instrucción no dice que faltar fotos no es alerta, que va como pedido, o que solo se afirma con todas las fotos");

      // 15d · Una lectura guardada se relee entera: la corta se guarda como texto y el saneado la perdía (el resultado mostraba solo
      // la alerta). Sanear dos veces da lo mismo.
      const una = sanearLectura({ alerta: { nivel: "ninguna", motivo: null }, larga: [{ etiqueta: "Estado", texto: "Bien.", fuente: "fotos" }], corta: [{ texto: "A.", fuente: "fotos" }, { texto: "B.", fuente: "datos" }, { texto: "C.", fuente: "datos" }] });
      if (!una || JSON.stringify(sanearLectura(una)) !== JSON.stringify(una)) F("15d · al releer una lectura guardada se pierde la versión corta");

      // 15e · El elegido: UN bloque «Lo que ve Franco» con tres líneas; si hay alerta, es la primera, con su chip. Una alternativa: una
      // sola línea, la alerta si existe; si no, la primera de la corta.
      const conAlerta = { alerta: { nivel: "revisar" as const, motivo: "La publicación dice estudio." }, larga: [], corta: ["La publicación dice estudio.", "B.", "C.", "D."] };
      const sinAlerta = { alerta: { nivel: "ninguna" as const, motivo: null }, larga: [], corta: ["A.", "B.", "C."] };
      if (lineasElegido(conAlerta).join("|") !== "La publicación dice estudio.|B.|C." || lineasElegido(sinAlerta).join("|") !== "A.|B.|C.") F("15e · el elegido no muestra tres líneas con la alerta primero");
      if (lineaAlternativa(conAlerta) !== "La publicación dice estudio." || lineaAlternativa(sinAlerta) !== "A.") F("15e · la línea de una alternativa no es la alerta o la primera de la corta");
      const lq15 = codigo("src/components/invierte-v2/LoQueVeFranco.tsx");
      if (!/if \(variante === "elegido"\) return <Caja l=\{l\} variante="elegido" lineas=\{lineasElegido\(l\)\} \/>;/.test(lq15) || !/if \(variante === "linea"\) \{ const t = lineaAlternativa\(l\); return t \? <Caja l=\{l\} variante="linea" lineas=\{\[t\]\} \/> : null; \}/.test(lq15)) F("15e · el elegido o las alternativas no usan sus líneas");
      if (!/<span className="iv2-lectura-rotulo">\{L\.rotulo\}<\/span>\s*\{alerta && <span className="iv2-lectura-chip" data-inv2="lectura-chip">\{L\.alertaNivel\[alerta\]\}<\/span>\}/.test(lq15) || !/data-alerta=\{alerta \?\? undefined\}/.test(lq15)) F("15e · el recuadro no lleva la etiqueta y, con alerta, su chip y su color");
      if (LECTURA_COPY.alertaNivel.revisar !== "Revisar" || LECTURA_COPY.alertaNivel.grave !== "Grave") F("15e · el chip no dice «Revisar» o «Grave»");

      // 15f · El recuadro: el MISMO azul claro en todos, con o sin alerta (Fabrizio, 20-nov-2026: la alerta, solo por su chip en
      // ciruela), nunca rojo; el texto oscuro; en una alternativa, dos renglones como máximo.
      const css15 = leer("src/components/invierte-v2/invierte-v2.css");
      const reglas = css15.split("\n").filter((x) => /iv2-lectura-(caja|linea|chip|cab|lineas|rotulo)/.test(x)).join("\n");
      if (!/\[data-theme="light"\] \.iv2-lectura-caja \{ background: #EEF2F8; \}/.test(css15) || /\.iv2-lectura-caja\[data-alerta\][^{]*\{[^}]*background/.test(css15) || !/\[data-theme="light"\] \.iv2-lectura-chip \{ background: #F1E4EC; color: #6E4560; \}/.test(css15) || /#C8323C|#E05A63|signal-red/i.test(reglas)) F("15f · el recuadro no tiene el mismo azul claro en todos, el chip no es ciruela, o usa rojo");
      if (!/\.iv2-lectura-linea \.iv2-lectura-lineas \{ display: -webkit-box; -webkit-line-clamp: 2;/.test(css15) || !/\.iv2-lectura-lineas \{[^}]*color: var\(--franco-text\);/.test(css15) || /\.iv2-lectura-linea \{[^}]*color:/.test(css15)) F("15f · la línea de una alternativa no va en color oscuro o pasa de dos renglones");

      // 15g · Las fotos de las alternativas: recortadas para llenar el recuadro sin deformarse, con flechas, contador y puntos.
      const fd15 = codigo("src/components/invierte-v2/FotosDepto.tsx");
      if (!/\.iv2-fotos img \{ display: block; width: 100%; height: 100%; object-fit: cover; \}/.test(css15) || /!chica && n > 1/.test(fd15) || !/\{n > 1 && \(/.test(fd15) || !/\.iv2-fotos-chica \.iv2-foto-flecha \{/.test(css15)) F("15g · la foto de una alternativa se deforma o no lleva flechas, contador y puntos");

      // 15h · El resultado cabe en un notebook bajo: en las pantallas de 820 px o menos de alto se aprietan los espacios y la foto de
      // las alternativas baja. ⚠ ACTA (20-nov-2026, decisión de Fabrizio): a 1.210 × 615 se acepta que la página pase ~85 px, sin
      // sacar las fotos ni las líneas de «Lo que ve Franco», mientras el botón rojo siga a la vista en la columna izquierda (que lo
      // sostiene, abajo) y con la pantalla entera de 1366 × 768 quepa completo (CLAUDE.md › Revisión visual fija).
      const bajo = css15.slice(css15.indexOf("@media (min-width: 1024px) and (max-height: 820px)"));
      if (!/\.iv2-res-nuevo \.iv2-fotos-chica \{ height: 64px; \}/.test(bajo) || !/\.iv2-res-nuevo \.iv2-res-elegido \.iv2-fotos \{ height: auto; min-height: 170px; align-self: stretch; \}/.test(bajo) || !/\.iv2-resultado-eleccion\.iv2-res-nuevo \{ padding-top: 14px; \}/.test(bajo)) F("15h · en un notebook bajo el resultado no aprieta los espacios ni baja la foto de las alternativas");
      if (!/\.iv2-res-nuevo \.iv2-res-izq \{ position: sticky; top: 80px; \}/.test(css15) || /\.iv2-fotos-chica[^{]*\{[^}]*display: none/.test(bajo) || /iv2-lectura-lineas[^{]*\{[^}]*-webkit-line-clamp: 1/.test(bajo) || /iv2-lectura-lineas > span:nth-child/.test(css15)) F("15h · en un notebook el botón rojo no queda fijo a la vista, o se esconden las fotos de las alternativas o líneas de «Lo que ve Franco»");
    }

    // ── 13 · LÁMINAS DEL 19-nov-2026, ENTREGA 4: «Lo que ve Franco» (textos aprobados por Fabrizio el 19-nov-2026) y «Lo que el
    //        puntaje no considera»; una alternativa grave no se recomienda; «El tuyo es el mejor…» ──
    {
      // 13a · La lectura no cita ni juzga el precio: la instrucción lo prohíbe y el saneado saca la línea que se salga.
      const I13 = INSTRUCCION_LECTURA_FRANCO;
      // ⚠ ACTA (20-nov-2026, revisión de Fabrizio, pasos 1 a 5): la lectura puede citar SOLO las cifras de la tarjeta (cap rate, al mes, veredicto), tal cual (§19d).
      if (!/Nunca cites ni juzgues el precio/.test(I13) || !/Ninguna cifra de la ficha \(precio publicado, arriendo estimado, cap rate, lo que pone o le sobra al mes\)/.test(I13) /* ⚠ ACTA (23-nov-2026, Fabrizio): ninguna cifra de la ficha (§27g) */ || /precio_m2_vs_zona|−25 %|-25 %/.test(I13)) F("13a · la instrucción permite citar o juzgar el precio, o le pasa el porcentaje contra la zona");
      // ⚠ ACTA (20-nov-2026, prueba de Fabrizio del resultado): «revisar» queda SOLO para datos que se contradicen; que falten fotos ya no es alerta (va como pedido, §15c).
      if (!/nivel «grave»: la publicación o las fotos muestran que es para remodelar o está sin terminar, que es un remate, que se venden derechos o acciones, o —solo si recibiste todas las fotos— no hay ninguna foto del interior/.test(I13) || !/nivel «revisar»: SOLO cuando los datos se contradicen: las fotos o el texto contradicen un dato con que se calculó el informe —los dormitorios, los baños, la superficie o el piso/.test(I13) || /faltan fotos de partes clave/.test(I13) || !/Se decide SOLO con lo que muestran las fotos o dice el texto de la publicación, nunca por el precio/.test(I13)) F("13a · la alerta no es la de Fabrizio (grave, revisar y ninguna, solo con evidencia)");
      if (!/La publicación no explica su precio: pregúntalo/.test(I13)) F("13a · «Ojo» no tiene la pregunta sin número del precio");
      // ⚠ ACTA (20-nov-2026, Fabrizio): la red borra solo plata y comparación de precio: las distancias se quedan (§17a).
      for (const malo of ["Cuesta cerca de la mitad que su zona.", "Está un 34 % bajo su zona.", "Precio de UF 2.700, conveniente.", "Gastos comunes de $80.000.", "Más barato que sus parecidos.", "Tiene un buen precio para la comuna.", "Subió un 20 % desde marzo."]) if (lineaPermitida(malo)) F(`13a · el saneado deja pasar «${malo}»`);
      for (const bueno of ["La publicación no explica su precio: pregúntalo.", "El tercer dormitorio mide 6,6 m², más de escritorio que de dormitorio.", "Según la publicación, el edificio es de 2012.", "Tiene metro cerca, a pie.", "A 300 m del metro."]) if (!lineaPermitida(bueno)) F(`13a · el saneado saca «${bueno}», que está permitido`);
      const s13 = sanearLectura({ alerta: { nivel: "grave", motivo: "Según la publicación, es para remodelar y no hay fotos del interior." }, larga: [{ etiqueta: "Ojo", texto: "Pide fotos del interior." }, { etiqueta: "Estado", texto: "Según la publicación, es para remodelar." }, { etiqueta: "Estado", texto: "Repetida." }, { etiqueta: "Precio", texto: "Inventada." }, { etiqueta: "Ubicación", texto: "Está 40 % bajo su zona." }], corta: [{ texto: "Es para remodelar." }, { texto: "Cuesta la mitad que su zona." }, { texto: "Pide fotos." }, { texto: "Cuarta." }] });
      if (!s13 || s13.alerta.nivel !== "grave" || s13.larga.map((l) => l.etiqueta).join("|") !== "Estado|Ojo" || s13.corta.join("|") !== "Es para remodelar.|Pide fotos.|Cuarta.") F("13a · el saneado no ordena, no deduplica o deja pasar etiquetas inventadas o líneas con el precio");
      if (sanearLectura({ alerta: { nivel: "ninguna", motivo: "algo" }, larga: [{ etiqueta: "Estado", texto: "Bien." }], corta: [] })?.alerta.motivo !== null) F("13a · con alerta «ninguna» queda un motivo");
      if (sanearLectura({ alerta: { nivel: "revisar", motivo: "Cuesta 30 % menos que su zona." }, larga: [{ etiqueta: "Estado", texto: "Bien." }], corta: [] })?.alerta.motivo !== null) F("13a · una alerta que se sostiene en el precio se muestra");
      // ⚠ ACTA (20-nov-2026, Fabrizio, tercera ronda): el motivo lleva su largo máximo (maxLength, aceptado por la API; medido).
      if (!/^\{"anyOf":\[\{"type":"string","maxLength":200,"description":"[^"]+"\},\{"type":"null"\}\]\}$/.test(JSON.stringify(ESQUEMA_LECTURA_FRANCO.properties.alerta.properties.motivo))) F("13a · el motivo de la alerta no va con anyOf (la API rechaza `type: [x, \"null\"]` con enum)");
      const ia13 = codigo("src/lib/invierte-v2/lectura-franco-ia.ts");
      // ⚠ ACTA (20-nov-2026, prueba de Fabrizio del resultado): el saneado sabe si la lectura recibió todas las fotos (§15b).
      if (!/model: CLAUDE_MODEL_LECTURA,/.test(ia13) || !/system: INSTRUCCION_LECTURA_FRANCO,/.test(ia13) || !/const saneada = sanearConRegistro\(JSON\.parse\(txt\), \{ fotosCompletas: completas, numeros: e\.numeros \}\);/.test(ia13) /* ⚠ ACTA (23-nov-2026): el saneado recibe los números de la publicación y nuestros datos (§27g) */ || /precio_uf|precioUF|precio:|arriendoCLP/.test(ia13.slice(ia13.indexOf("export interface EntradaLectura"), ia13.indexOf("export type ResultadoLecturaFranco")))) F("13a · la llamada no usa el modelo elegido, la instrucción o el saneado, o le pasa el precio al modelo");
      if (CLAUDE_MODEL_LECTURA !== "claude-opus-5-5") F("13a · el modelo de la lectura no es el que eligió Fabrizio (Opus 5.5)");

      // 13b · Una por depto, guardada; se pide aparte, solo quien firmó y de un depto de su base; con tope por hora y marca.
      const srv13 = codigo("src/lib/invierte-v2/lectura-franco-servidor.ts");
      if (!/if \(count == null \|\| count >= TOPE_LECTURAS_POR_HORA\) return \{ estado: "tope" \};/.test(srv13) || !/if \(f\?\.estado === "generando" && ahora\.getTime\(\) - new Date\(f\.updated_at\)\.getTime\(\) < GENERANDO_VENCE_MS\) return \{ estado: "generando" \};/.test(srv13)) F("13b · la lectura se genera sin tope por hora o dos pantallas la piden dos veces");
      if (!/f\.version === VERSION_LECTURA && \(!det\?\.leido_at \|\| !f\.detalle_leido_at \|\| f\.detalle_leido_at >= \(det\.leido_at as string\)\)/.test(srv13)) F("13b · una lectura de otra versión o de una publicación releída se sigue mostrando");
      if (!/const informada = ae\?\.antiguedad_origen === "ficha"/.test(srv13) || !/antiguedad: anio \? \{ anio \} : \("no informada" as const\)/.test(srv13)) F("13b · la antigüedad supuesta llega al modelo como dato");
      const rl13 = codigo("src/app/api/invierte-v2/lectura/route.ts");
      if (rl13.indexOf("sinEnlaceAlPortal(admin, user.id)") < 0 || !/from\("inv_deptos"\)\.select\("aviso_id"\)\.eq\("user_id", user\.id\)\.eq\("aviso_id", avisoId\)\.in\("estado", \["opcion", "elegido"\]\)/.test(rl13) || !/if \(!suyo\) return NO_EXISTE\(\);/.test(rl13) || rl13.indexOf('from("inv_deptos")') > rl13.indexOf("lecturaDe(")) F("13b · la ruta genera lecturas sin orden firmada o de deptos que no están en la base de la persona");
      const lq13 = codigo("src/components/invierte-v2/LoQueVeFranco.tsx");
      if (!/let p = enCurso\.get\(avisoId\);\s*if \(!p\) \{ p = pedirLectura\(avisoId\); enCurso\.set\(avisoId, p\); \}/.test(lq13) || !/if \(!l\) return null;/.test(lq13)) F("13b · la tarjeta espera la lectura (o la pide dos veces) en vez de completarse sola");

      // 13c · En pantalla: «Lo que el puntaje no considera» primero en el elegido y en los detalles; la corta, la larga y la línea.
      // ⚠ ACTA 15-dic-2026 (paso 6 del recorrido, punto 5, decisión de Fabrizio): sin lenguaje interno, «Lo que vimos en sus fotos».
      if (LECTURA_COPY.rotulo !== "Lo que vimos en sus fotos" || LECTURA_COPY.alertaRotulo !== "Lo que el puntaje no considera") F("13c · los rótulos no son los aprobados");
      // ⚠ ACTA (20-nov-2026, prueba de Fabrizio del resultado): «Lo que el puntaje no considera» queda solo en los detalles, arriba de la versión larga; el resultado ya no la pone sola (§15e).
      if (!/const lineas = l\.larga\.map[\s\S]*?<Alerta l=\{l\} \/>\s*\{lineas\.length > 0 && \(/.test(lq13) || /variante === "alerta"/.test(lq13)) F("13c · la alerta no va primero en los detalles (o el resultado la pone sola)");
      const res13 = codigo("src/components/invierte-v2/ResultadoOpciones.tsx");
      const id = res13.indexOf('<CuatroCifras variante="resultado"') /* ⚠ ACTA (23-nov-2026): los datos del elegido son las cuatro cifras (§27b) */, ic = res13.indexOf('<LoQueVeFranco avisoId={entrada.avisoId} variante="elegido"');
      // ⚠ ACTA (20-nov-2026, prueba de Fabrizio del resultado): en el elegido va UN bloque «Lo que ve Franco» después de los tres datos (con la alerta como primera línea, §15e).
      if (id < 0 || ic < 0 || !(id < ic) || /variante="alerta"/.test(res13)) F("13c · en el elegido «Lo que ve Franco» no va después de los tres datos, o la alerta va aparte");
      if (!/<LoQueVeFranco avisoId=\{o\.avisoId\} variante="linea" inicial=\{p\.lecturas\[o\.avisoId\] \?\? null\} alLlegar=\{siEsGrave\(o\.avisoId\)\} alFotos=\{conFotos\(o\.avisoId\)\} \/>/.test(res13)) F("13c · las alternativas no llevan su línea de Franco");
      if (!/<LoQueVeFranco avisoId=\{avisoId\} variante="detalles" inicial=\{lectura\} alFotos=/.test(codigo("src/components/invierte-v2/DetallesCabezaCliente.tsx"))) F("13c · los detalles no llevan la versión larga");
      if (JSON.stringify(cortaSinRepetirAlerta({ alerta: { nivel: "revisar", motivo: "Faltan fotos del baño." }, larga: [], corta: ["Faltan fotos del baño.", "B", "C"] })) !== '["B","C"]' || JSON.stringify(cortaSinRepetirAlerta({ alerta: { nivel: "ninguna", motivo: null }, larga: [], corta: ["A", "B", "C"] })) !== '["A","B","C"]') F("13c · la corta del elegido repite la alerta que ya va arriba (o pierde líneas sin alerta)");

      // 13d · Una alternativa con alerta grave no se recomienda: ni del servidor, ni cuando la lectura llega en la pantalla.
      if (recomendable({ alerta: { nivel: "grave", motivo: "x" } }) || !recomendable({ alerta: { nivel: "revisar", motivo: "x" } }) || !recomendable(null)) F("13d · «grave» no deja fuera la recomendación (o «revisar» la deja fuera)");
      const ps13 = codigo("src/lib/invierte-v2/perfil-servidor.ts");
      if (!/&& recomendable\(lecturasPrev\[x\.f\.aviso_id\]\);/.test(ps13) || !/pedidas\.filas\.filter\(\(r\) => recomendable\(lecturasNuevas\[r\.avisoId\]\)\)\.slice\(0, cuantas\)/.test(ps13)) F("13d · el servidor recomienda una alternativa con alerta grave");
      if (!/!graves\.has\(o\.avisoId\)\);/.test(res13) || !/if \(!recomendable\(l\)\) setGraves/.test(res13)) F("13d · una alternativa cuya lectura llega grave sigue en la pantalla");
      if (!/if \(!recomendable\(cabeza\.lectura\)\) return null;/.test(codigo("src/lib/invierte-v2/detalles-modo-servidor.ts"))) F("13d · los detalles de un depto grave dicen «Te lo recomendamos»");

      // 13e · Ninguna alternativa supera al suyo en nada: el subtítulo lo dice; cada una, su dato más fuerte sin comparar.
      if (A12.tuyoMejor("cerca", "Ñuñoa") !== "El tuyo es el mejor de los parecidos que hay cerca. Estos te sirven de respaldo si no se da." || A12.tuyoMejor("perfil", null) !== "El tuyo es el que más conviene entre los parecidos. Estos te sirven de respaldo si no se da." || A12.tuyoMejor("comuna", "Ñuñoa") !== "El tuyo es el mejor de los parecidos que hay en Ñuñoa. Estos te sirven de respaldo si no se da.") F("13e · el subtítulo de «el tuyo es el mejor» no es el de Fabrizio (cerca, comuna y «Donde más convenga»)");
      if (indicadorAlternativa({ avisoId: "x", precioUF: 3300, flujoCLP: 20000, score: 70 }, { precioUF: 3250, flujoCLP: 90000, score: 80 }, [], per({}))?.supera !== false || indicadorAlternativa({ avisoId: "a", precioUF: 3180, flujoCLP: -45000, score: 77 }, ele12, grupo12, per({}))?.supera !== true) F("13e · el indicador no distingue si supera al suyo");
      if (!/const ningunaSupera = !!entrada && alternativas\.length > 0 && alternativas\.every\(\(o\) => !indicadorAlternativa\(o, entrada, grupo,[^)]*\}\)\.supera\);/.test(res13) || !/\{ningunaSupera \? A\.tuyoMejor\(/.test(res13)) F("13e · cuando ninguna supera al suyo, el subtítulo no lo dice");
    }

    }

    // ── 7 · REINICIAR PRUEBA LIMPIA LA ETAPA 2 DE ESA PERSONA, Y SOLO DE ELLA ──
    {
      const OTRA = "0381a589-0000-4000-8000-00000000beef";
      const db = falso({
        test_accounts: [{ user_id: USER.id }, { user_id: OTRA }],
        inv_personas: [{ user_id: USER.id }, { user_id: OTRA }],
        inv_ordenes: [{ id: "o-a", user_id: USER.id, es_prueba: true, pdf_path: null }, { id: "o-b", user_id: OTRA, es_prueba: true, pdf_path: null }],
        inv_bitacora: [],
        inv_perfiles: [{ user_id: USER.id, tope_supuestos: { reemplazoPrecioMax: true, precioMaxAnterior: { valor: 4200 }, comunasAnterior: { valor: ["Macul"] } } }, { user_id: OTRA, tope_supuestos: { reemplazoPrecioMax: true, precioMaxAnterior: { valor: 9000 }, comunasAnterior: { valor: ["Ñuñoa"] } } }],
        inv_deptos: [{ user_id: USER.id, aviso_id: "x1" }, { user_id: USER.id, aviso_id: "x2" }, { user_id: OTRA, aviso_id: "x1" }],
        inv_documentos: [{ id: "d1", user_id: USER.id, path: "preaprobaciones/a/d1.pdf" }, { id: "d2", user_id: OTRA, path: "preaprobaciones/b/d2.pdf" }],
        inv_tareas: [{ user_id: USER.id, tipo: "avisar_alcance" }, { user_id: OTRA, tipo: "avisar_alcance" }],
        perfil_busqueda: [{ user_id: USER.id, precio_max_uf: 3000, comunas: ["La Cisterna"] }, { user_id: OTRA, precio_max_uf: 2500, comunas: ["San Miguel"] }],
      });
      const r = await reiniciarPrueba(db.sb, USER.id, "admin@x");
      const de = (t: string, u: string) => (db.datos[t] ?? []).filter((f) => f.user_id === u).length;
      if (!r.ok) F("7 · «Reiniciar prueba» falla con la etapa 2");
      for (const t of ["inv_perfiles", "inv_deptos", "inv_documentos", "inv_tareas"]) {
        if (de(t, USER.id)) F(`7 · «Reiniciar prueba» deja ${t} de la persona`);
        if (!de(t, OTRA)) F(`7 · «Reiniciar prueba» borra ${t} de otra persona`);
      }
      if (db.bucket.borrados.join("|") !== "preaprobaciones/a/d1.pdf") F("7 · «Reiniciar prueba» no borra el archivo de la persona, o borra el de otra");
      const pb = (u: string) => db.datos.perfil_busqueda.find((f) => f.user_id === u)?.precio_max_uf;
      if (pb(USER.id) !== 4200 || pb(OTRA) !== 2500) F("7 · «Reiniciar prueba» no devuelve el precio máximo de antes (o toca el de otra)");
      const cm = (u: string) => JSON.stringify(db.datos.perfil_busqueda.find((f) => f.user_id === u)?.comunas);
      if (cm(USER.id) !== '["Macul"]' || cm(OTRA) !== '["San Miguel"]') F("7 · «Reiniciar prueba» no devuelve las comunas de antes (o toca las de otra)");
      const sinReemplazo = falso({ test_accounts: [{ user_id: USER.id }], inv_ordenes: [], inv_bitacora: [], inv_personas: [], inv_perfiles: [{ user_id: USER.id, tope_supuestos: { reemplazoPrecioMax: false, precioMaxAnterior: { valor: 4200 } } }], perfil_busqueda: [{ user_id: USER.id, precio_max_uf: 3000, comunas: ["La Cisterna"] }] });
      await reiniciarPrueba(sinReemplazo.sb, USER.id, "admin@x");
      if (sinReemplazo.datos.perfil_busqueda[0].precio_max_uf !== 3000) F("7 · «Reiniciar prueba» cambia el precio máximo que el tope nunca reemplazó");
      if (JSON.stringify(sinReemplazo.datos.perfil_busqueda[0].comunas) !== '["La Cisterna"]') F("7 · «Reiniciar prueba» inventa comunas de antes cuando el perfil no las guardó");
      const real = falso({ test_accounts: [{ user_id: USER.id }], inv_ordenes: [{ id: "o-r", user_id: USER.id, es_prueba: false, pdf_path: null }], inv_perfiles: [{ user_id: USER.id }], inv_deptos: [{ user_id: USER.id }] });
      await reiniciarPrueba(real.sb, USER.id, "admin@x");
      if (real.datos.inv_perfiles.length !== 1 || real.datos.inv_deptos.length !== 1) F("7 · «Reiniciar prueba» borra la etapa 2 de una cuenta con orden real");
    }

    // ── 40 · UNA LECTURA QUE FALLA NO ES UNA OFERTA QUE NO EXISTE (01-dic-2026, el gate B4 que falló una vez en el paso 18) ──
    {
      // Un cliente que falla las primeras `fallas` lecturas de la oferta y después la devuelve. Con un tipo inválido, registrarRespuesta
      // responde «estado» si leyó la oferta y «oferta» si no la encontró: así se ve si un error pasajero se tomó como «no existe».
      const conFallas = (fallas: number) => {
        let n = 0;
        const cadena = { select: () => cadena, eq: () => cadena, maybeSingle: async () => (++n <= fallas ? { data: null, error: { message: "fetch failed" } } : { data: { id: "of-1", estado: "presentada", monto_uf: 2000 }, error: null }) };
        return { sb: { from: () => cadena } as unknown as Parameters<typeof registrarRespuesta>[0], lecturas: () => n };
      };
      const errorConsola = console.error; console.error = () => {};
      try {
        const una = conFallas(1);
        const r1 = await registrarRespuesta(una.sb, { id: "a", email: "a@x" }, "of-1", { tipo: "otro" }, null);
        if (r1.ok || r1.error !== "estado" || una.lecturas() !== 2) F(`40 · una lectura que falla una vez se toma como «la oferta no existe» (${JSON.stringify(r1)}, ${una.lecturas()} lecturas)`);
        const siempre = conFallas(9);
        const r2 = await registrarRespuesta(siempre.sb, { id: "a", email: "a@x" }, "of-1", { tipo: "otro" }, null);
        if (r2.ok || r2.error !== "oferta" || siempre.lecturas() !== 2) F(`40 · con la base caída reintenta sin fin o no se detiene (${siempre.lecturas()} lecturas)`);
      } finally { console.error = errorConsola; }
    }
  } catch (e) {
    F(`no corrió: ${e instanceof Error ? e.message : String(e)}`);
  }
  for (const f of fallas) console.log(`  ✗ ${f}`);
  console.log(fallas.length ? `  ${fallas.length} falla(s)` : "  ✓ INVIERTE-V2-E2 verde");
  return { hard: fallas.length };
}

if (require.main === module) {
  runInvierteV2E2().then((r) => process.exit(r.hard ? 1 : 0));
}
