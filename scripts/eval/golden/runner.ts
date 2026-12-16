// ============================================================================
// GOLDEN SET — runner (CLI orquestador)
// ============================================================================
// Fase 2.0 del sistema. Corre el eval de regresión y reporta matriz pasa/falla.
//
//   node --env-file=.env.local --import tsx scripts/eval/golden/runner.ts [flags]
//     --quick        (default) solo recompute determinístico LTR (0 tokens)
//     --str          agrega el tier STR (GS-STR, BS1-BS8, 0 tokens)
//     --ambas        agrega el tier AMBAS (GS-AMBAS veredicto comparativo D1+D2, 0 tokens)
//     --all          LTR quick + STR + AMBAS (0 tokens)
//     --seed=ID[,ID] acota los tiers POR SEED (quick, STR) a esas claves. NO altera QUÉ
//                    tiers corren: los catch-tests siguen corriendo siempre (cuestan 0).
//                    Claves válidas: las 10 GS-* + 3 BE-* de LTR (seeds.ts) y las
//                    GE-* + BE-*-str de STR (str-seeds.ts).
//
// ⚠ ACTA (25-sep-2026) · RETIRO DE LA IA, PARTE 2: se fueron los tiers que generaban prosa y
// la juzgaban (--full, --no-semantic, --ambas-semantic, --str-semantic, --k, --dump, --from,
// --ltr-only, --str-only). La IA salió del informe; el golden es todo de 0 tokens.
//     --catch-test   auto-test: rompe invariantes en memoria y verifica que FALLA
//
// Exit code 0 solo si no hay fallas duras. Drift de cifra clase (a) → warning
// (candidato a re-baseline, no bloquea).
//
// ⚠ ACTA (17-nov-2026, decisión de Fabrizio: «de análisis a créditos») · el copy visible pasó de «análisis» a «crédito»
// (lo que se gasta), de «Analizar este» a «Ver este depto», de «el informe» a «los detalles» (lo que se recibe) y el botón
// «Explorar» a «Mapa». Los tiers se reescribieron al texto nuevo. Las CITAS de textos dentro de actas anteriores también
// se actualizaron a la palabra nueva, para que el grep las encuentre: la fecha de cada acta sigue diciendo cuándo se
// decidió la regla, no con qué palabra. Excepciones que se quedan: el flujo propio («Nuevo análisis», el wizard), el
// informe mismo, los prompts, lo legal, el SEO y lo interno.
// ============================================================================

/* eslint-disable @typescript-eslint/no-explicit-any */
// Primero: el AsyncLocalStorage de Next, antes de que algún tier cargue `next/headers` (AGENTE-SERVIDOR).
import "./als-de-next";
import { createClient } from "@supabase/supabase-js";
import { runRecomputeTier, type SeedReport } from "./recompute";
import { GOLDEN_SEEDS, BORDE_SEEDS } from "./seeds";
import { STR_GE_SEEDS } from "./str-seeds";
import { runCatchTest } from "./catch-test";
import { runStrTier } from "./str-recompute";
import { runEtiquetaTier } from "./etiqueta-veredicto-catch-test";
import { runInstrumentosTier } from "./instrumentos-catch-test";
import { runMesVacioTier } from "./mes-vacio-catch-test";
import { runRegulacionNoPesaTier } from "./regulacion-no-pesa-catch-test";
import { runScoreRetornoTier } from "./score-retorno-catch-test";
import { runGestionSinVeredictoTier } from "./gestion-sin-veredicto-catch-test";
import { runFlujoDiezAniosTier } from "./flujo-diez-anios-catch-test";
import { runFusionGestionFlujoTier } from "./fusion-gestion-flujo-catch-test";
import { runCierreSinBarraRojaTier } from "./cierre-sin-barra-roja-catch-test";
import { runPatchQueEmpeoraTier } from "./patch-que-empeora-catch-test";
import { runPlusvaliaGlosaTier } from "./plusvalia-glosa-catch-test";
import { runRespaldoArriendoTier } from "./respaldo-arriendo-catch-test";
import { runDistanciaComprarTier } from "./distancia-comprar-catch-test";
import { runDistanciaComprarStrTier } from "./distancia-comprar-str-catch-test";
import { runRepartoIngresoTier } from "./reparto-ingreso-catch-test";
import { runMixPalancasTier } from "./mix-palancas-catch-test";
import { runMixScoreTier } from "./mix-score-catch-test";
import { runGrillaPopupTier } from "./grilla-popup-catch-test";
import { runPopupAjustesTier } from "./popup-ajustes-catch-test";
import { runChipVeredictoTier } from "./chip-veredicto-catch-test";
import { runTitularMotorTier } from "./titular-motor-catch-test";
import { runRetiroIaTier } from "./retiro-ia-catch-test";
import { runSelectorModalidadTier } from "./selector-modalidad-catch-test";
import { runCopySinIaTier } from "./copy-sin-ia-catch-test";
import { runCifraComparablesTier } from "./cifra-comparables-catch-test";
import { runLecturaPaginadaTier } from "./lectura-paginada-catch-test";
import { runActivoAvisosTier } from "./activo-avisos-catch-test";
import { runPieCeroTier } from "./pie-cero-catch-test";
import { runMatrizExtremosTier } from "./matriz-extremos-catch-test";
import { runDemoPublicoTier } from "./demo-publico-catch-test";
import { runColasChicasTier } from "./colas-chicas-catch-test";
import { runWizardDatosTier } from "./wizard-datos-catch-test";
import { runWizardEntradaTier } from "./wizard-entrada-catch-test";
import { runHeaderUnicoTier } from "./header-unico-catch-test";
import { runMetodologiaTier } from "./metodologia-catch-test";
import { runLandingV14Tier } from "./landing-v14-catch-test";
import { runLandingRendimientoTier } from "./landing-rendimiento-catch-test";
import { runGlobalErrorTier } from "./global-error-catch-test";
import { runMedicionTier } from "./medicion-catch-test";
import { runAffordanceTier } from "./affordance-catch-test";
import { runLoQueSigueTier } from "./lo-que-sigue-catch-test";
import { runOfertaTicketTier } from "./oferta-ticket-catch-test";
import { runUfTiempoTier } from "./uf-tiempo-catch-test";
import { runChipComparablesTier } from "./chip-comparables-catch-test";
import { runEntradaCodigoTier } from "./entrada-codigo-catch-test";
import { runCorreosTier } from "./correos-catch-test";
import { runDashboardVacioTier } from "./dashboard-vacio-catch-test";
import { runObraNuevaTier } from "./obra-nueva-catch-test";
import { runCasaTier } from "./casa-catch-test";
import { runSemanalTier } from "./semanal-catch-test";
import { runPrechequeoPresupuestoTier } from "./prechequeo-presupuesto-catch-test";
import { runUnidadesPresupuestoTier } from "./unidades-presupuesto-catch-test";
import { runTareasLargasTier } from "./tareas-largas-catch-test";
import { runTicketRegresoTier } from "./ticket-regreso-catch-test";
import { runTicketIosTier } from "./ticket-ios-catch-test";
import { runConfigPublicaTier } from "./config-publica-catch-test";
import { runMetaAdsSinCampanaTier } from "./meta-ads-sin-campana-catch-test";
import { runGastoTopeTier } from "./gasto-tope-catch-test";
import { runEstudiosTier } from "./estudios-catch-test";
import { runSemanalSinSilencioTier } from "./semanal-sin-silencio-catch-test";
import { runSemanalStrTier } from "./semanal-str-catch-test";
import { runSemanalAjustesTier } from "./semanal-ajustes-catch-test";
import { runCorreosRecorridoTier } from "./correos-recorrido-catch-test";
import { runInmediatoTier } from "./inmediato-catch-test";
import { runEjemplosGuardadosTier } from "./ejemplos-guardados-catch-test";
import { runPesosDeHoyTier } from "./pesos-de-hoy-catch-test";
import { runDfl2Tier } from "./dfl2-catch-test";
import { runOtraFuenteTier } from "./otra-fuente-catch-test";
import { runWizardInteriorTier } from "./wizard-interior-catch-test";
import { runSubsidioTasaTier } from "./subsidio-tasa-catch-test";
import { runAjustarSinCaminoTier } from "./ajustar-sin-camino-catch-test";
import { runDispersionComunalTier } from "./dispersion-comunal-catch-test";
import { runComoLoPagasTier } from "./como-lo-pagas-catch-test";
import { runMantencionUnaSolaTier } from "./mantencion-una-sola-catch-test";
import { runFlujoLtrTier } from "./flujo-ltr-catch-test";
import { runCapRateRedondeoTier } from "./caprate-redondeo-catch-test";
import { runCapRefComunaTier } from "./capref-comuna-catch-test";
import { runCuantoRentaTier } from "./cuanto-renta-catch-test";
import { runStrRefZonaTier } from "./strref-zona-catch-test";
import { runRefinanciamientoTier } from "./refinanciamiento-catch-test";
import { runSobreprecioVentaTier } from "./sobreprecio-venta-catch-test";
import { runResultadoCapituloTier } from "./resultado-capitulo-catch-test";
import { runPlusvaliaCapituloTier } from "./plusvalia-capitulo-catch-test";
import { runOcupacionStrTier } from "./ocupacion-str-catch-test";
import { runHojaModalTier } from "./hoja-modal-catch-test";
import { runInfoIndicadoresTier } from "./info-indicadores-catch-test";
import { runCapasOscuroTier } from "./capas-oscuro-catch-test";
import { runSinSemaforoTier } from "./sin-semaforo-catch-test";
import { runPlanillaCalculoTier } from "./planilla-calculo-catch-test";
import { runCapRateNetoTier } from "./cap-rate-neto-catch-test";
import { runFindingDisplayLegacyTier } from "./finding-display-legacy-catch-test";
import { runFactibilidadDemandaTier } from "./factibilidad-demanda-catch-test";
import { runFichaComparablesTier } from "./ficha-comparables-catch-test";
import { runMudanzaCapitulosTier } from "./mudanza-capitulos-catch-test";
import { runRetiroVentajaLtrTier } from "./retiro-ventaja-ltr-catch-test";
import { runStandaloneTier } from "./standalone-tier";
import { runMixStrTier } from "./mix-str-catch-test";
import { runLoQueHariaYoTier } from "./lo-que-haria-yo-catch-test";
import { runSalidaPorMixTier } from "./salida-por-mix-catch-test";
import { runEscalaSuperficiesTier } from "./escala-superficies-catch-test";
import { runTipografiaRedisenoTier } from "./tipografia-rediseno-catch-test";
import { runPaletaRedisenoTier } from "./paleta-rediseno-catch-test";
import { runRadiosSombrasTier } from "./radios-sombras-catch-test";
import { runEstructuraRedisenoTier } from "./estructura-rediseno-catch-test";
import { runHeroRedisenoTier } from "./hero-rediseno-catch-test";
import { runRecomendacionRedisenoTier } from "./recomendacion-rediseno-catch-test";
import { runEstructuraStrRedisenoTier } from "./estructura-str-rediseno-catch-test";
import { runCardStrTier } from "./card-str-catch-test";
import { runSalidaStrCopyTier } from "./salida-str-copy-catch-test";
import { runComprarDosMargenesTier } from "./comprar-dos-margenes-catch-test";
import { runBajadaNoMienteTier } from "./bajada-no-miente-catch-test";
import { runAlternativaComunasTier } from "./alternativa-comunas-catch-test";
import { runGeneradorEnScriptsTier } from "./generador-en-scripts-catch-test";
import { runAvisosTier } from "./avisos-catch-test";
import { runCronsTier } from "./crons-catch-test";
import { runAlertasCronsTier } from "./alertas-crons-catch-test";
import { runVentanaLecturaTier } from "./ventana-lectura-catch-test";
import { runAlertasLecturaTier } from "./alertas-lectura-catch-test";
import { runLectorPruebaTier } from "./lector-prueba-catch-test";
import { runLectorAbiertoTier } from "./lector-abierto-catch-test";
import { runLectorNocheTier } from "./lector-noche-catch-test";
import { runUfDiariaTier } from "./uf-diaria-catch-test";
import { runMedicionMetaTier } from "./medicion-meta-catch-test";
import { runConsentimientoTier } from "./consentimiento-catch-test";
import { runComunasDisenoTier } from "./comunas-diseno-catch-test";
import { runProsaComunasTier } from "./prosa-comunas-catch-test";
import { runPuertaBTier } from "./puerta-b-catch-test";
import { runPuertaCTier } from "./puerta-c-catch-test";
import { runVistaEntradaTier } from "./vista-entrada-catch-test";
import { runAgenteServidorTier } from "./agente-servidor-catch-test";
import { runPanelActivacionTier } from "./panel-activacion-catch-test";
import { runPrimeraSeleccionTier } from "./primera-seleccion-catch-test";
import { runPuertaBRecorridoTier } from "./puerta-b-recorrido-catch-test";
import { runPuertaBMockupsTier } from "./puerta-b-mockups-catch-test";
import { runPuertaBDashboardTier } from "./puerta-b-dashboard-catch-test";
import { runPerfilOfertaTier } from "./perfil-oferta-catch-test";
import { runPublicacionPortadaTier } from "./publicacion-portada-catch-test";
import { runNoDaPublicacionTier } from "./no-da-publicacion-catch-test";
import { runEntradaAltaTier } from "./entrada-alta-catch-test";
import { runAltaOrdenTier } from "./alta-orden-catch-test";
import { runVeredictoGuardadoTier } from "./veredicto-guardado-catch-test";
import { runVueltaFlowTier } from "./vuelta-flow-catch-test";
import { runTicketVivoTier } from "./ticket-vivo-catch-test";
import { runRegistroMetaTier } from "./registro-meta-catch-test";
import { runRecorrido22OctTier } from "./recorrido-22oct-catch-test";
import { runCargaTier } from "./carga-catch-test";
import { runExplorarTier } from "./explorar-catch-test";
import { runExplorarPortalTier } from "./explorar-portal-catch-test";
import { runExplorarTodosTier } from "./explorar-todos-catch-test";
import { runMapaCapaPegadaTier } from "./mapa-capa-pegada-catch-test";
import { runPuertaETier } from "./puerta-e-catch-test";
import { runLandingMapaTier } from "./landing-mapa-catch-test";
import { runConvienenUnoTier } from "./convienen-uno-catch-test";
import { runExplorarRecorridoTier } from "./explorar-recorrido-catch-test";
import { runTasaEditableTier } from "./tasa-editable-catch-test";
import { runExplorarCorreosTier } from "./explorar-correos-catch-test";
import { runExplorarNegociarTier } from "./explorar-negociar-catch-test";
import { runCompartirDeptoTier } from "./compartir-depto-catch-test";
import { runInviertePronto } from "./invierte-pronto-catch-test";
import { runInvierteV2 } from "./invierte-v2-catch-test";
import { runAsesoria } from "./asesoria-catch-test";
import { runFrancoConversa } from "./franco-conversa-catch-test";
import { runFrancoCelular } from "./franco-celular-catch-test";
import { runFrancoBase } from "./franco-base-catch-test";
import { runCompararMapaTier } from "./comparar-mapa-catch-test";
import { runEnlacesMapaTier } from "./enlaces-mapa-catch-test";
import { runMisDeptosTier } from "./mis-deptos-catch-test";
import { runBarrasCookiesTier } from "./barras-cookies-catch-test";
import { runMisDeptosCompararTier } from "./mis-deptos-comparar-catch-test";
import { runMiPerfilTier } from "./mi-perfil-catch-test";
import { runVocabularioTier } from "./vocabulario-catch-test";
import { runPrecioBajoBordesTier } from "./precio-bajo-bordes-catch-test";
import { runBanco } from "./banco-catch-test";
import { runHojasArrastre } from "./hojas-arrastre-catch-test";
import { runFrancoDepto } from "./franco-depto-catch-test";
import { runPuentePerfil } from "./puente-perfil-catch-test";
import { runInvierteV2E2 } from "./invierte-v2-e2-catch-test";
import { runCampanaFase0Tier } from "./campana-fase0-catch-test";
import { runExplorarPasadaTier } from "./explorar-pasada-catch-test";
import { runInformeEnCaminoTier } from "./informe-en-camino-catch-test";
import { runExplorarPasada0411Tier } from "./explorar-pasada-0411-catch-test";
import { runExplorarTurnosTier } from "./explorar-turnos-catch-test";
import { runEdadEdificioTier } from "./edad-edificio-catch-test";
import { runPautaArreglosTier } from "./pauta-arreglos-catch-test";
import { runCuentasPruebaTier } from "./cuentas-prueba-catch-test";
import { runDeptosConteoTier } from "./deptos-conteo-catch-test";
import { runNuevoUsadoTier } from "./nuevo-usado-catch-test";
import { runRegionTier } from "./region-catch-test";
import { runPrecioBajoRadioTier } from "./precio-bajo-radio-catch-test";
import { runRespaldoMapaTier } from "./respaldo-mapa-catch-test";
import { runSemanalSinMinimoTier } from "./semanal-sin-minimo-catch-test";
import { runPlanesTier } from "./planes-catch-test";
import { runCompraTier } from "./compra-catch-test";
import { runReanalisisTier } from "./reanalisis-catch-test";
import { runInformeTipografiaTier } from "./informe-tipografia-catch-test";
import { runArriendoTamanoTier } from "./arriendo-tamano-catch-test";
import { runZonaComunaTier } from "./zona-comuna-catch-test";
import { runArriendoBandaTier } from "./arriendo-banda-catch-test";
import { runUnidadesTier } from "./unidades-catch-test";
import { runRadioMonedaTier } from "./radio-moneda-catch-test";
import { runArriendoAmobladoTier } from "./arriendo-amoblado-catch-test";
import { runGuiaBusquedaTier } from "./guia-busqueda-catch-test";
import { runPublicadoresTier } from "./publicadores-catch-test";
import { runPagoSinSesionTier } from "./pago-sin-sesion-catch-test";
import { runCierreInformeTier } from "./cierre-informe-catch-test";
import { runAmbasTier } from "./ambas-recompute";
import { runPruebasSueltasTier } from "./pruebas-sueltas-tier";
import { runStrCongeladoTier } from "./str-congelado-catch-test";
import { runDatosYPlataTier } from "./datos-y-plata-catch-test";
import { runSuscripcionTier } from "./suscripcion-catch-test";
import { runAvisoCobroTier } from "./aviso-cobro-catch-test";
import { runCobroMostradoTier } from "./cobro-mostrado-catch-test";
import { runCorreoVivoTier } from "./correo-vivo-catch-test";
import { runNocheInformeTier } from "./noche-informe-catch-test";
import { runTarjetaAnalizadaTier } from "./tarjeta-analizada-catch-test";
import { runEdadNocheTier } from "./edad-noche-catch-test";
import { runPromesasTextosTier } from "./promesas-textos-catch-test";
import { runPushCandadoTier } from "./push-candado-catch-test";
import { readFileSync } from "node:fs";
import { marcarSiCorresponde, tiersDelQuick } from "./marca-quick";

const argv = process.argv.slice(2);
const has = (f: string) => argv.includes(f);

// ── --seed: filtro de seeds, resuelto UNA vez y validado acá ────────────────
// Reemplaza al `--solo=` que `generate.ts` leía por su cuenta desde process.argv:
// indocumentado, sin validar y respetado por un solo tier.
const seedArg = argv.find((a) => a.startsWith("--seed="));
const SEED_FILTRO: Set<string> | null = seedArg
  ? new Set(seedArg.slice("--seed=".length).split(",").map((x) => x.trim()).filter(Boolean))
  : null;
const CLAVES_LTR = [...GOLDEN_SEEDS.map((x) => x.key), ...BORDE_SEEDS.map((x) => x.key)];
const CLAVES_STR = STR_GE_SEEDS.map((x) => x.key);
const CLAVES_SEED = [...CLAVES_LTR, ...CLAVES_STR];

// EL NAMESPACE DEL FILTRO DECIDE LA MODALIDAD. Nombrar solo seeds STR no es una falla
// de los tiers LTR: es el filtro funcionando, y esos tiers no tienen nada que hacer. Se
// SALTAN diciéndolo (nunca en silencio), y la capa 2 queda para la falla de verdad —
// una clave de la modalidad correcta que igual deja el tier en cero, como `BE-caprate`
// en el FULL AUTO de LTR.
const FILTRO_SOLO_LTR = !!SEED_FILTRO && [...SEED_FILTRO].every((k) => CLAVES_LTR.includes(k));
const FILTRO_SOLO_STR = !!SEED_FILTRO && [...SEED_FILTRO].every((k) => CLAVES_STR.includes(k));

/** Los tiers por seed de la modalidad que el filtro no nombra se saltan, con línea. */
function saltadoPorFiltro(tier: string, esDeStr: boolean): boolean {
  if (!SEED_FILTRO) return false;
  const salta = esDeStr ? FILTRO_SOLO_LTR : FILTRO_SOLO_STR;
  if (salta) console.log(`\n─── ${tier} — SALTADO: el filtro --seed nombra solo seeds de ${esDeStr ? "LTR" : "STR"} ───`);
  return salta;
}

/** CAPA 1 de validación: una clave que no existe muere ANTES de tocar la base o gastar
 *  un token. Sin esto, un ID mal escrito recorre cero seeds y la tanda reporta verde. */
function validarFiltroSeed(): void {
  if (!SEED_FILTRO) return;
  if (SEED_FILTRO.size === 0) {
    console.error("\n✗ --seed= vino vacío. Claves válidas:\n   " + CLAVES_SEED.join(" "));
    process.exit(1);
  }
  const invalidas = [...SEED_FILTRO].filter((k) => !CLAVES_SEED.includes(k));
  if (invalidas.length > 0) {
    console.error(`\n✗ --seed: clave(s) inexistente(s): ${invalidas.join(", ")}`);
    console.error("   LTR:\n   " + CLAVES_LTR.join(" "));
    console.error("   STR:\n   " + CLAVES_STR.join(" "));
    process.exit(1);
  }
}

/** CAPA 2: cero seeds tras filtrar es FALLA DURA, por tier. Hace falta además de la
 *  capa 1 porque los tiers no comparten universo: `BE-caprate` es válida en el QUICK
 *  (que recorre GOLDEN + BORDE) y no existe en el tier FULL (solo GOLDEN). Sin este
 *  chequeo, `--seed=BE-caprate --full` pasaba la validación y corría cero generaciones
 *  reportando verde. */
function ceroSeedsEsFalla(tier: string, corridas: number): number {
  if (!SEED_FILTRO || corridas > 0) return 0;
  console.log(`\n  ✗ ${tier}: --seed=${[...SEED_FILTRO].join(",")} no dejó NINGUNA seed en este tier.`);
  console.log(`      El tier corrió y no probó nada. La clave es de esta modalidad pero no está en el`);
  console.log(`      universo de ESTE tier: el FULL AUTO de LTR solo conoce las GS-*, no las BE-*.`);
  return 1;
}

/** La línea de TANDA ACOTADA. Va en el encabezado Y pegada al veredicto: en una corrida
 *  larga el encabezado queda fuera de pantalla y lo último que se lee es el verde. */
function lineaTandaAcotada(): void {
  if (!SEED_FILTRO) return;
  const claves = [...SEED_FILTRO].join(",");
  const enQuick = CLAVES_LTR.filter((k) => SEED_FILTRO.has(k)).length;
  const enStr = CLAVES_STR.filter((k) => SEED_FILTRO.has(k)).length;
  console.log(`\n⚠ TANDA ACOTADA · --seed=${claves} — QUICK ${enQuick} de ${CLAVES_LTR.length} · STR ${enStr} de ${CLAVES_STR.length}`);
  console.log("  El verde NO cubre las otras seeds.");
}

function sb() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
}

function printSeed(r: SeedReport) {
  const fails = r.checks.filter((c) => !c.pass);
  const status = r.hardFail > 0 ? "✗ FAIL" : r.rebaseline > 0 ? "~ DRIFT" : "✓ PASS";
  console.log(`\n  ${status}  ${r.key}  (${r.checks.length} reglas, ${r.hardFail} duras, ${r.rebaseline} drift)`);
  for (const c of fails) {
    console.log(`      ${c.rebaseline ? "~" : "✗"} ${c.rule}: ${c.detail}`);
  }
}

// ── EL QUICK ENTERO O NADA (01-dic-2026, decisión de Fabrizio) ───────────────
// El 01-dic-2026 un QUICK se cortó a mitad (faltaba node_modules) y la línea que lo lanzó dio exit 0, porque era el de un
// `echo`. Cada tier pasa por `cuenta(...)`; los esperados se cuentan desde este mismo archivo (marca-quick.ts › tiersDelQuick).
// La marca y el exit 0 exigen que hayan corrido todos, y un error a mitad de camino termina en rojo, dicho y sin marca.
// `QUICK_CORTAR_EN=n` corta a propósito después de n tiers: lo usa el tier PUSH-CANDADO §4 para probarlo en vivo.
let tiersCorridos = 0;
const TIERS_ESPERADOS = tiersDelQuick(readFileSync(__filename, "utf8"));
const CORTAR_EN = process.env.QUICK_CORTAR_EN;
function cortarSiToca(): void {
  if (CORTAR_EN != null && CORTAR_EN !== "" && Number(CORTAR_EN) === tiersCorridos) throw new Error(`corte de prueba (QUICK_CORTAR_EN=${CORTAR_EN})`);
}
function cuenta<T extends { hard: number }>(r: T): T {
  tiersCorridos++;
  cortarSiToca();
  return r;
}
function corteDelQuick(e: unknown): never {
  const msg = e instanceof Error ? (e.stack ?? e.message) : String(e);
  console.log("\n════════════════════ RESUMEN ════════════════════");
  console.log(`  ✗ ROJO — el QUICK se cortó: corrieron ${tiersCorridos} de ${TIERS_ESPERADOS} tiers`);
  console.log(`  · error: ${msg.split("\n").slice(0, 4).join(" | ")}`);
  console.log("  · sin marca del QUICK verde: el QUICK no corrió entero");
  process.exit(1);
}
process.on("unhandledRejection", corteDelQuick);
process.on("uncaughtException", corteDelQuick);

(async () => {
  console.log("════════════════════ GOLDEN SET · runner ════════════════════");
  validarFiltroSeed();
  lineaTandaAcotada();

  if (has("--catch-test")) {
    const ok = await runCatchTest();
    process.exit(ok ? 0 : 1);
  }

  let totalHard = 0;
  let totalDrift = 0;
  cortarSiToca();

  // ── Tier QUICK (corre siempre, salvo que el filtro sea solo de STR) ─────
  if (!saltadoPorFiltro("TIER QUICK", false)) {
    console.log("\n─── TIER QUICK (recompute §1, 0 tokens) ───");
    const quick = await runRecomputeTier(sb(), { seeds: SEED_FILTRO });
    quick.forEach(printSeed);
    totalHard += quick.reduce((n, r) => n + r.hardFail, 0);
    totalDrift += quick.reduce((n, r) => n + r.rebaseline, 0);
    totalHard += cuenta({ hard: ceroSeedsEsFalla("TIER QUICK", quick.length) }).hard;
  } else cuenta({ hard: 0 }); // saltado por el filtro, con su línea

  // ── Tier ETIQUETA (goal 10a · 07-sep-2026, 0 tokens): ningún literal de etiqueta de
  // veredicto fuera de src/lib/veredicto-etiqueta.ts. Corre siempre con el QUICK. ──
  totalHard += cuenta(runEtiquetaTier()).hard;

  // ── Tier TITULAR retirado. ⚠ ACTA (25-sep-2026) · RETIRO DE LA IA, PARTE 2: `titular-final.ts` (el titular de la
  // IA con sus escalones) se borró; el de la portada lo fija TITULAR-MOTOR. ──

  // ── Tier INSTRUMENTOS (#11 · 07-sep-2026, 0 tokens): el matcher A8·D1 acepta los
  // wordings legítimos del instrumento y rechaza el género. Corre siempre con el QUICK. ──
  totalHard += cuenta(runInstrumentosTier()).hard;

  // ── Tier MES VACÍO (v21.1 · 09-sep-2026, 0 tokens): el escenario de vacancia en plata
  // lo pone el MOTOR (cierre del capítulo II) con la aritmética completa — dividendo +
  // gastos comunes COMPLETOS + contribuciones del mes. Reemplaza a A-PC2.vacancia, que
  // lo exigía en la prosa y se retiró con acta. Corre siempre con el QUICK. ──
  totalHard += cuenta(runMesVacioTier()).hard;

  // ── Tier REGULACIÓN NO PESA (retiro V1 · 11-sep-2026, 0 tokens, sin base): sin gate
  // g1_regulacion, «no» = «no_seguro» = «sí» en score y veredicto, y las «sí» byte-idénticas
  // a la baseline. Verificado en rojo con la fila «no» del golden. Corre siempre con el QUICK. ──
  totalHard += cuenta(runRegulacionNoPesaTier()).hard;
  // ── Tier SCORE-RETORNO (12-sep-2026, 0 tokens, sin base): cash-on-cash y TIR como dimensiones
  // ponderadas (esquema A, curva calibrada), pie cero con el puntaje del flujo (25-sep),
  // puertas intactas. Corre siempre con el QUICK. ──
  totalHard += cuenta(runScoreRetornoTier()).hard;
  // ── Tier PROMPT-V25 (12-sep-2026, 0 tokens): las seis dimensiones al user prompt, el system las
  // explica, y el guard de puntajes con sujeto está cableado. Corre siempre con el QUICK. ──
  // ── Tier GESTIÓN-SIN-VEREDICTO (16-sep-2026, 0 tokens, sin base): el informe dejó de tomar
  // posición sobre delegar. Fija la identidad del quiebre (razón entre comisiones, LEÍDA del
  // motor, no recalculada), que ninguna de las cuatro redacciones emita veredicto, que las cuatro
  // SÍ digan costo + quiebre + «no lo medimos», y un piso de cobertura que exige las cuatro
  // distintas. Verificado en rojo con 5 mutaciones. Corre siempre con el QUICK. ──
  totalHard += cuenta(runGestionSinVeredictoTier()).hard;
  // ── Tier FLUJO-DIEZ-AÑOS (16-sep-2026, 0 tokens, sin base): el gráfico del capítulo II
  // STR. Fija que el promedio mensual se divide por 12 —también en los años parciales, que
  // llevan cargos que el motor no prorratea—, que los años sin operación no se dibujan, que
  // el cero siempre está en el dominio, y que `CierresStr` no trae `flujo`. Fixtures
  // sintéticos con piso POR FIXTURE. Verificado en rojo con 5 mutaciones. Siempre con el QUICK.
  totalHard += cuenta(runFlujoDiezAniosTier()).hard;
  // ── Tier FUSIÓN-GESTIÓN-FLUJO (17-sep-2026, 0 tokens, sin base): la primera mitad del
  // capítulo V dentro del capítulo II. Fija que las dos comisiones nunca coexisten —son la
  // misma variable del motor—, que el bloque del administrador CIERRA LA SUMA a tres filas y
  // no a dos, que la comisión sale del motor y no de un `* 0.2` en el render, que el cierre
  // del II arranca en el quiebre sin repetir el costo que las filas ya muestran, y que el
  // cierre del V habla con los dos signos de la sobre-renta. Verificado en rojo con 5
  // mutaciones. Siempre con el QUICK.
  totalHard += cuenta(runFusionGestionFlujoTier()).hard;
  // -- Tier CIERRE-SIN-BARRA-ROJA (17-sep-2026, 0 tokens, sin base): la forma nueva de
  // `VCierre`, que gobierna los 28 cierres del informe desde un solo bloque de CSS. Fija que
  // el cierre no lleva Signal Red, ni italica, ni serif; que el plumon esta NEUTRALIZADO y
  // no sacado del selector (sin regla propia cae al amarillo del navegador); que la prosa si
  // lo conserva; que el rotulo NO baja a --doc-tx4 (2,2:1 medido); y que la regla degradada
  // no vuelve. Lee el CSS SIN COMENTARIOS, porque el acta nombra todo lo que el predicado
  // prohibe. Verificado en rojo con 7 mutaciones, una de ellas borrando el bloque entero.
  totalHard += cuenta(runCierreSinBarraRojaTier()).hard;
  // ── Tier PATCH-QUE-EMPEORA (16-sep-2026, 0 tokens, sin base): un patch que empeora el caso
  // no puede cruzar hacia un veredicto mejor, así que no se prueba. Con el caso en auto el
  // builder no sondea «administrador» NI CON UNA SONDA MENTIROSA — que es lo que distingue
  // «no cruza» de «no pregunta»—, y el tramo de gestión entra a la frase estructural solo del
  // lado que probó sacar un costo real. Verificado en rojo con 3 mutaciones. Siempre con el QUICK.
  totalHard += cuenta(runPatchQueEmpeoraTier()).hard;
  totalHard += cuenta(runPlusvaliaGlosaTier()).hard;
  totalHard += cuenta(runRespaldoArriendoTier()).hard;
  totalHard += cuenta(runDistanciaComprarTier()).hard;
  // Tier DISTANCIA-COMPRAR-STR (11-sep-2026, 0 tokens, sin base): las cinco vias a COMPRAR y
  // el mix hacia COMPRAR desde BUSCAR en el builder STR, espejo del tier LTR. Siempre con el QUICK.
  totalHard += cuenta(runDistanciaComprarStrTier()).hard;
  totalHard += cuenta(runRepartoIngresoTier()).hard;
  totalHard += cuenta(runMixPalancasTier()).hard;
  totalHard += cuenta(runMixScoreTier()).hard;
  totalHard += cuenta(runGrillaPopupTier()).hard;
  // ⛔ EL TIER DEL RENDER NUNCA HABÍA CORRIDO ACÁ (17-sep-2026). `popup-ajustes-catch-test`
  // existe desde el 13-sep con su acta —«corre dentro del QUICK (tier popup-ajustes) y
  // standalone»— y el runner no lo importaba: veinte invariantes del pop-up vivían fuera del
  // gate, verdes solo si alguien los invocaba a mano. Un guard que no corre no es un guard.
  totalHard += cuenta(runPopupAjustesTier()).hard;
  totalHard += cuenta(runChipVeredictoTier()).hard;
  totalHard += cuenta(runTitularMotorTier()).hard;
  totalHard += cuenta(runRetiroIaTier()).hard;
  totalHard += cuenta(runSelectorModalidadTier()).hard;
  totalHard += cuenta(runCopySinIaTier()).hard;
  totalHard += cuenta(runCifraComparablesTier()).hard;
  // Tier LECTURA-PAGINADA (25-sep-2026, 0 tokens, sin base): ninguna lectura de scraped_properties
  // ni de properties_within_radius se corta en las 1.000 filas de PostgREST. Caza el patrón por la
  // cadena de cada llamada, no los casos. Verificado en rojo con 13 mutaciones.
  totalHard += cuenta(runLecturaPaginadaTier()).hard;
  // Tier ACTIVO-AVISOS (02-dic-2026, 0 tokens, sin base): la regla del activo en paralelo — freno gradual, niveles, g de empate,
  // rebaja ≤ 15 % y el cron que escribe solo sus columnas. Verificado en rojo con 8 mutaciones.
  totalHard += cuenta(runActivoAvisosTier()).hard;
  // Tier PIE-CERO (25-sep-2026, 0 tokens, sin base): sin pie la dimensión de capital es el flujo
  // y el gate 2 aplica su brazo de flujo; ningún Buscar otro llega a Comprar con pie y plazo sin
  // descuento. Verificado en rojo con 13 mutaciones.
  totalHard += cuenta(runPieCeroTier()).hard;
  // Tier MATRIZ-EXTREMOS (25-sep-2026, 0 tokens, sin base): una regla del pie en las cinco grillas,
  // el plazo declarado como columna, sin matriz al contado y «Aun sin pie». 13 mutaciones en rojo.
  totalHard += cuenta(runMatrizExtremosTier()).hard;
  // Tier DEMO-PUBLICO (25-sep-2026, 0 tokens, sin base): /demo son dos filas reales del motor, sin
  // resultados a mano, y las dos están protegidas. 13 mutaciones en rojo.
  totalHard += cuenta(runDemoPublicoTier()).hard;
  // Tier COLAS-CHICAS (25-sep-2026, 0 tokens, sin base): fuentes servidas desde el sitio, el color
  // del puntaje del dashboard por veredicto y el modo de gestión de AMBAS normalizado. 15 mutaciones.
  totalHard += cuenta(runColasChicasTier()).hard;
  // Tier WIZARD-DATOS (26-sep-2026, 0 tokens): el studio es studio en pantalla, AirROI y submit;
  // «Costos operativos» llega una sola vez; nada se confirma sin una calle real y sin número el
  // pin se mueve. Verificado en rojo por mutación.
  totalHard += cuenta(await runWizardDatosTier()).hard;
  // Tier WIZARD-ENTRADA (26-sep-2026, 0 tokens): una puerta, dos accesos — la portada es el hero
  // compartido con tres caminos, la llegada desde la landing reparte entre tipo, mapa y portada, el
  // mapa nombra el punto y los eventos de paso llevan su puerta. Verificado en rojo por mutación.
  totalHard += cuenta(await runWizardEntradaTier()).hard;
  // Tier LANDING-RENDIMIENTO (28-sep-2026, 0 tokens): Google Maps al primer toque, la sección 3 después
  // del titular con la altura reservada y sin el motor en el paquete, sin latin-ext precargadas, la
  // analítica con la página quieta, el viewport con zoom. Verificado en rojo por mutación.
  totalHard += cuenta(runLandingRendimientoTier()).hard;
  // Tier GLOBAL-ERROR (19-oct-2026, 0 tokens): «Intentar de nuevo» recarga la página; el reset de Next 14.2 en
  // global-error revienta (Sentry JAVASCRIPT-NEXTJS-9). Verificado en rojo por mutación.
  totalHard += cuenta(runGlobalErrorTier()).hard;
  // Tier MEDICIÓN (28-sep-2026, 0 tokens): la dirección elegida en el hero, informe_visto único,
  // pago_confirmado desde el servidor, correos con tags y webhook firmado, la entrada como súper
  // propiedad, sin dir fantasma, auth desde un solo lugar, INICIO_WIZARD sin el dir de la landing.
  totalHard += cuenta(await runMedicionTier()).hard;
  // Tier AFFORDANCE (28-sep-2026, 0 tokens): lo tocable se ve tocable (la píldora del hero, las
  // pestañas del demo) y lo que tarda se ve cargando (EnlaceCarga + BarraCarga). En rojo por mutación.
  totalHard += cuenta(runAffordanceTier()).hard;
  // Tier LO-QUE-SIGUE (28-sep-2026, 0 tokens): las dos ofertas del primer informe anónimo. En rojo
  // por mutación.
  totalHard += cuenta(runLoQueSigueTier()).hard;
  // Tier OFERTA-TICKET (08-oct-2026, 0 tokens): la oferta del pack es del informe (anónimo, de vuelta
  // sin sesión, con sesión; sigue tras un pago fallido con el correo de la cuenta), el ticket sube a
  // los 8 s del final, a los 4 min de lectura o al salir por arriba en PC, una vez; copy y sin barra.
  // Segunda pasada (mismo día): el ticket espera mientras se usa el banner, la salida exige haber pasado
  // la recomendación o un minuto de lectura, la cinta compacta y el «cuándo» con estado. 29 mutaciones.
  // Tercera pasada: el banner en uso solo 60 s desde la última actividad (con el código pedido el ticket
  // no salía nunca), todos los pasos con el alto del primero, el ticket en tres líneas y el pie limpio
  // de los informes. 19 mutaciones más.
  totalHard += cuenta(await runOfertaTicketTier()).hard;
  // Tier UF-TIEMPO (09-oct-2026, 0 tokens): la UF nunca cuelga un pedido. Con mindicador.cl caído,
  // `/api/data/suggestions` llegaba al corte de 300 s y el wizard se quedaba buscando comparables.
  // 3 s por intento, espera tras la falla, pedido compartido, respaldo de la base. 8 mutaciones.
  totalHard += cuenta(await runUfTiempoTier()).hard;
  // Tier CHIP-COMPARABLES (09-oct-2026, 0 tokens): el chip del mapa del wizard nunca se queda buscando.
  // 10 s de tiempo máximo, el error con «Reintentar», el indicador giratorio mientras carga. 10 mutaciones.
  totalHard += cuenta(await runChipComparablesTier()).hard;
  // Tier ENTRADA-CÓDIGO (01-oct-2026, 0 tokens): una sola entrada, el código (/entrar con su copy por
  // contexto); «Entrar» del header con next validado; el avatar con sesión en landing y wizard; el
  // refresco tras el código con «Estás dentro» vivo; la bienvenida al registrarse; el saludo con el
  // nombre real en todos los correos. En rojo por mutación.
  totalHard += cuenta(runEntradaCodigoTier()).hard;
  totalHard += cuenta(runCorreosTier()).hard;
  totalHard += cuenta(runDashboardVacioTier()).hard;
  // Tier OBRA-NUEVA (02-oct-2026, 0 tokens): sin castigo por esperar, el pie en cuotas en la TIR y en el flujo,
  // el +3% del arriendo sugerido de lo nuevo y la frase del riesgo. En rojo por mutación.
  totalHard += cuenta(runObraNuevaTier()).hard;
  // Tier CASA (02-oct-2026, 0 tokens): el dashboard como casa —saldo real, el suelto y no el pack,
  // el perfil de búsqueda de todos los informes—. En rojo por mutación.
  totalHard += cuenta(runCasaTier()).hard;
  // Tier SEMANAL (02-oct-2026, 0 tokens): el correo semanal y el regalo. En rojo por mutación.
  totalHard += cuenta(await runSemanalTier()).hard;
  // Tier PRECHEQUEO-PRESUPUESTO (09-oct-2026, 0 tokens): el prechequeo semanal cierra a los 240 s y la corrida
  // siguiente sigue donde quedó. En rojo por mutación.
  totalHard += cuenta(await runPrechequeoPresupuestoTier()).hard;
  // Tier UNIDADES-PRESUPUESTO (13-oct-2026, 0 tokens): el pase de unidades cierra a los 240 s, sigue por los que
  // no leyó y ningún proyecto pasa 4 días sin leer; con más proyectos de los que caben, rojo. En rojo por mutación.
  totalHard += cuenta(await runUnidadesPresupuestoTier()).hard;
  // Tier TAREAS-LARGAS (09-oct-2026, 0 tokens): el informe no congela el hilo principal del teléfono — la
  // alternativa de comunas se calcula en el servidor y el scroll trabaja una vez por cuadro. En rojo por mutación.
  totalHard += cuenta(runTareasLargasTier()).hard;
  // Tier TICKET-REGRESO (12-oct-2026, 0 tokens): el ticket a los 8 s, el que vuelve encuentra la pestaña, el
  // recuadro de ?lqs=1 y la hoja de la dirección a pantalla. En rojo por mutación.
  totalHard += cuenta(await runTicketRegresoTier()).hard;
  // Tier TICKET-IOS (12-oct-2026, 0 tokens): en iPhone, la hoja de la dirección deja la página en cero y va arriba;
  // el ticket va fijo a la pantalla, el velo tiene un segundo de gracia, «ya se mostró» solo si se vio, la bitácora
  // en ?lqs=1, y el banner no cuenta como en uso por un dedo de paso. En rojo por mutación.
  totalHard += cuenta(runTicketIosTier()).hard;
  // Tier CONFIG-PUBLICA (13-oct-2026, 0 tokens): /api/config sirve solo la lista cerrada de claves que lee el
  // navegador; toda otra clave, exista o no, recibe el mismo 404 sin consultar la base. En rojo por mutación.
  totalHard += cuenta(await runConfigPublicaTier()).hard;
  // Tier META-ADS-SIN-CAMPANA (13-oct-2026, 0 tokens): sin un token válido el cron de Meta Ads sale bien en silencio
  // con «sin campaña activa» y el vigilante no lo cuenta; con token, normal. En rojo por mutación.
  totalHard += cuenta(await runMetaAdsSinCampanaTier()).hard;
  // Tier GASTO-TOPE (03-dic-2026, 0 tokens, cliente simulado): toda corrida pagada reserva el costo máximo antes de cada llamada y
  // corta al pasarse; cada intento queda con su precio (fallos incluidos) en un registro común fuera de los worktrees; tope del día;
  // solo la llave de pruebas. En rojo por mutación.
  totalHard += cuenta(await runGastoTopeTier()).hard;
  // Tier ESTUDIOS (13-oct-2026): quien busca estudio recibe estudios (criterio, scraper, evaluador y la consulta en vivo).
  totalHard += cuenta(await runEstudiosTier()).hard;
  // Tier SEMANAL-SIN-SILENCIO (13-oct-2026, 0 tokens): la pendiente no pierde la semana, sin deptos sale el correo corto,
  // las cuentas de prueba fuera y la baja llega a PostHog. En rojo por mutación.
  totalHard += cuenta(await runSemanalSinSilencioTier()).hard;
  // Tier SEMANAL-STR (14-oct-2026, 0 tokens): el bloque de renta corta estimado por zona sin consultar al proveedor, un
  // correo con dos bloques, «Ver este depto» que no cobra si la medición fina cambia el veredicto, y el registro de cada
  // comparación. En rojo por mutación.
  totalHard += cuenta(await runSemanalStrTier()).hard;
  // SEMANAL-AJUSTES (14-oct-2026): solo Comprar en renta corta, el plan veraz, el pop-up, la selección en el dashboard.
  totalHard += cuenta(await runSemanalAjustesTier()).hard;
  // Tier CORREOS-RECORRIDO (13-oct-2026, 0 tokens): el enlace del correo entra solo, el aviso antes de gastar un análisis,
  // el pack de tres por $19.990, el «cuándo» arriba de la semana y renta corta con su línea. En rojo por mutación.
  totalHard += cuenta(await runCorreosRecorridoTier()).hard;
  // Tier INMEDIATO (05-oct-2026, 0 tokens): el aviso a quien piensa comprar ya. En rojo por mutación.
  totalHard += cuenta(await runInmediatoTier()).hard;
  // Tier EJEMPLOS-GUARDADOS (29-sep-2026, 0 tokens): la landing y el demo no corren el motor por visita;
  // se generan en el deploy y se regeneran al día. En rojo por mutación.
  totalHard += cuenta(runEjemplosGuardadosTier()).hard;
  // Tier PESOS-DE-HOY (29-sep-2026, 0 tokens): toda la proyección en pesos de hoy y la TIR real;
  // ninguna cifra resta montos de años distintos en monedas distintas. En rojo por mutación.
  totalHard += cuenta(runPesosDeHoyTier()).hard;
  // Tier DFL2 (29-sep-2026, 0 tokens): la exención de contribuciones con la regla del SII. En rojo
  // por mutación.
  totalHard += cuenta(runDfl2Tier()).hard;
  // Tier HEADER-ÚNICO (27-sep-2026, 0 tokens): un solo header en el sitio, la banda derivada de los
  // tokens de la tríada, el botón en tinta, sin mono, las siete decisiones medidas en el HTML y la
  // identidad del informe leída de la portada. Verificado en rojo por mutación.
  totalHard += cuenta(runHeaderUnicoTier()).hard;
  // Tier METODOLOGÍA (27-sep-2026, 0 tokens): /metodologia dice lo que hace el motor —dimensiones
  // sin pesos, el horizonte, las reglas del informe y el 20% del filtro— leído del motor, sin cifras
  // a mano ni reglamento, y enlaza a «Cómo se calcula», que el informe abre al llegar.
  totalHard += cuenta(runMetodologiaTier()).hard;
  // Tier LANDING-V14 (27-sep-2026, 0 tokens): las decisiones del QA de la landing —una puerta, la
  // card y el titular del informe, sin saltos al rotar, la cifra de la fuente única con el mapa que
  // se puebla, el copy, ningún bloque rojo de fondo y las dos variantes de las combinaciones—.
  totalHard += cuenta(runLandingV14Tier()).hard;
  // Tier OTRA-FUENTE (27-sep-2026, 0 tokens): la cuota del crédito del pie baja el flujo exactamente
  // su monto en LTR y STR, sin tocar el hipotecario ni el NOI, y sin ella nada cambia.
  totalHard += cuenta(runOtraFuenteTier()).hard;
  totalHard += cuenta(runWizardInteriorTier()).hard;
  // Tier SUBSIDIO-TASA (08-oct-2026, 0 tokens): un usado nunca queda con la tasa del subsidio —el
  // tipo y el precio del resumen la devuelven a mercado y la precarga del pack no la copia—, el
  // wizard dice la condición, mayo de 2028 y la Ley 21.836, y el informe lo dice junto a la tasa.
  totalHard += cuenta(runSubsidioTasaTier()).hard;
  // Tier PRUEBAS-SUELTAS (27-sep-2026, 0 tokens): test-linea-consumo y test-draft-scope corren
  // acá como proceso aparte y tienen que salir con 0. Estaban en rojo en master sin que nadie los corriera.
  totalHard += cuenta(runPruebasSueltasTier()).hard;
  // Tier STR-CONGELADO (27-sep-2026, lee tres filas; 0 tokens): las reglas del STR sobre filas
  // reales —Fall, reparto, día 1, planilla, fronteras, matrices, palancas— y que toda sonda lea el
  // veredicto como el informe. Estaba en rojo en master, fuera del runner, pineando cifras.
  totalHard += cuenta(await runStrCongeladoTier()).hard;
  totalHard += cuenta(runAjustarSinCaminoTier()).hard;
  // Tier DISPERSIÓN-COMUNAL (21-sep-2026, 0 tokens, sin base): p25/p75 salen de las mismas
  // filas que la mediana, se persisten en el snapshot y el motor deriva la posición del
  // sujeto por cuartiles — sin inventarla cuando el snapshot es anterior al campo.
  // Verificado en rojo con 5 mutaciones. Siempre con el QUICK; la sonda viva va standalone.
  totalHard += cuenta(runDispersionComunalTier()).hard;
  // Tier COMO-LO-PAGAS (21-sep-2026, 0 tokens, sin base): el capítulo se ancla al precio
  // recomendado leído de `mixAComprar` —sin caer al escalón—, los seis casos, la copia
  // fijada, la frase del hallazgo por cuartil y el cableado en los dos capítulos.
  // Verificado en rojo con 6 mutaciones. Siempre con el QUICK; la sonda viva va standalone.
  totalHard += cuenta(runComoLoPagasTier()).hard;
  // ── Tier MANTENCIÓN UNA SOLA (21-sep-2026): el mes de la tabla y el año 1 del loop salen
  //    de la misma función; declarada respetada, legacy sin +1, v3 con reset. ──
  totalHard += cuenta(runMantencionUnaSolaTier()).hard;
  // ── Tier FLUJO LTR (21-sep-2026): el capítulo II de LTR como capítulo — rótulo del mes,
  //    serie ÷ meses a diez años, pie por datos, mes vacío como cierre. ──
  totalHard += cuenta(runFlujoLtrTier()).hard;
  // ── Tier CAP RATE REDONDEO (21-sep-2026): una sola forma de redondear; hero ≡ capítulo I. ──
  totalHard += cuenta(runCapRateRedondeoTier()).hard;
  totalHard += cuenta(runCapRefComunaTier()).hard;
  totalHard += cuenta(runCuantoRentaTier()).hard;
  totalHard += cuenta(runStrRefZonaTier()).hard;
  totalHard += cuenta(runRefinanciamientoTier()).hard;
  totalHard += cuenta(runSobreprecioVentaTier()).hard;
  totalHard += cuenta(runResultadoCapituloTier()).hard;
  totalHard += cuenta(runPlusvaliaCapituloTier()).hard;
  totalHard += cuenta(runOcupacionStrTier()).hard;
  totalHard += cuenta(runRetiroVentajaLtrTier()).hard;
  // ── Tier HOJA-MODAL (23-sep-2026): el Modal con dos formas por ancho — hoja bajo 768 (body
  //    bloqueado, historial consumido, arrastre) y panel de 720 arriba. 26 mutaciones en rojo. ──
  totalHard += cuenta(runHojaModalTier()).hard;
  // ── El ⓘ de los indicadores (23-sep-2026): la pila de hojas, los nombres de mercado, la
  //    referencia STR única, sin cursiva y FilaDato sin title. ──
  totalHard += cuenta(runInfoIndicadoresTier()).hard;
  // ── Las capas en oscuro (23-sep-2026): cada capa un escalón más clara. Lo del DOM —ninguna
  //    pieza del color de su contenedor— lo mide `capas-oscuro-sonda.ts`, standalone contra el dev server. ──
  totalHard += cuenta(runCapasOscuroTier()).hard;
  // ── Sin ocre ni verde fuera de la tríada (23-sep-2026). Lo del DOM lo mide
  //    `sin-ocre-verde-sonda.ts`, standalone contra el dev server. ──
  totalHard += cuenta(runSinSemaforoTier()).hard;
  // ── «Cómo se calcula» del mockup aprobado (23-sep-2026): sin la venta, el cash on cash con el
  //    denominador del motor, textos desde el dato y la moneda del toggle. Lo del DOM (tres filas ×
  //    390/350/1100 × temas × monedas) lo mide `planilla-calculo-sonda.ts`, standalone. ──
  totalHard += cuenta(runPlanillaCalculoTier()).hard;
  // ── Una sola «cap rate neto» (23-sep-2026): rentabilidadNeta en el hero, el pop-up, la planilla,
  //    el anexo y el prompt; capRate no se muestra; el capítulo I compara siempre bruto contra bruto. ──
  totalHard += cuenta(runCapRateNetoTier()).hard;
  // ── La card de un hallazgo GUARDADO no revienta (23-sep-2026): leer `sujetoPct` sin mirar
  //    rompió el build de master (prerender de /dev/finding-card) y el anexo con filas viejas. ──
  totalHard += cuenta(runFindingDisplayLegacyTier()).hard;
  // ── La factibilidad STR mide la demanda de la zona (23-sep-2026): sin constante, ingreso ni
  //    tipología; el nivel de ocupación realizada, no la brecha; las filas sin el dato lo leen
  //    del caché; el ancla es del filtro vigente. Lo que necesita base: `factibilidad-demanda-sonda.ts`. ──
  totalHard += cuenta(runFactibilidadDemandaTier()).hard;
  // ── La ficha del depto y los comparables LTR (24-sep-2026): tu arriendo aparece sin referencia
  //    de radio; el resto de los invariantes entra con la ficha y el modal de comparables. ──
  totalHard += cuenta(runFichaComparablesTier()).hard;
  // ── Tier MUDANZA-CAPÍTULOS (23-sep-2026): los once capítulos abren en el pop-up, el hash y la
  //    apertura externa abren, medir dispara, useAncho mide al montar, el PDF no importa de la
  //    superficie mudada, título y tinta. La medición viva (width del SVG dentro de la hoja) es
  //    `mudanza-capitulos-sonda.ts`, standalone contra el dev server. ──
  totalHard += cuenta(runMudanzaCapitulosTier()).hard;
  // ── Tier STANDALONE (17-sep-2026): los catch-tests que corrían SOLO a mano. Nueve de los
  // 28 estaban en rojo cuando se los corrió, y `zona` llevaba 14 días protegiendo una regla
  // derogada a propósito — o sea que su rojo ya no se podía leer. Entran los 12 que no tocan
  // Supabase; los que recomputan el parque y el que tapa un bug vivo quedan fuera, con su
  // lista y su razón en `standalone-tier.ts`.
  totalHard += cuenta(await runStandaloneTier()).hard;
  // ── Tier MIX STR (11-sep-2026, 0 tokens, sin base): el builder STR emite el mismo mix
  // que LTR a través del adaptador UF→CLP / %→decimal; destino = escalón, tope 25/15,
  // redundancia con palanca sola y «sin salida» coherente. Corre siempre con el QUICK. ──
  totalHard += cuenta(runMixStrTier()).hard;
  totalHard += cuenta(runLoQueHariaYoTier()).hard;
  totalHard += cuenta(runSalidaPorMixTier()).hard;
  totalHard += cuenta(runEscalaSuperficiesTier()).hard;
  totalHard += cuenta(runTipografiaRedisenoTier()).hard;
  totalHard += cuenta(runPaletaRedisenoTier()).hard;
  totalHard += cuenta(runRadiosSombrasTier()).hard;
  totalHard += cuenta(runEstructuraRedisenoTier()).hard;
  totalHard += cuenta(runHeroRedisenoTier()).hard;
  totalHard += cuenta(runRecomendacionRedisenoTier()).hard;
  // interruptor-rediseno: RETIRADO CON ACTA el 12-sep-2026 (retiro del andamio). Fijaba las
  // dos constantes en `true`, la derivación de la prop STR, la clase derivada y el default del
  // contexto: todo eso ya no existe. Inter con preload pasó a tipografia-rediseno 4.
  // ── Tier STR AL REDISEÑO (11-sep-2026, 0 tokens, sin base): lo propio de §11, bloque por
  // bloque. Corre siempre con el QUICK. ──
  totalHard += cuenta(runEstructuraStrRedisenoTier()).hard;
  // Tier CARD-STR (bloque C · 11-sep-2026, 0 tokens, sin base): el constructor por modalidad, los
  // cuatro estados con el motor STR, Verifica solo con override, renta larga solo con el hallazgo. ──
  totalHard += cuenta(runCardStrTier()).hard;
  // Tier NIEGA-SALIDA-STR y VOCABULARIO-PROMPT-STR (v19 · 12-sep-2026, 0 tokens, sin base): el mix llega
  // al modelo desde la fuente de la card y la prosa no lo niega; y el texto dirigido al modelo sin
  // palanca / vía / brecha / estructural. ──
  // Tier SALIDA-STR-COPY (12-sep-2026, 0 tokens, sin base): la frase estructural STR y sus cuatro
  // superficies dejan de negar la combinación; el copy en un solo módulo. ──
  totalHard += cuenta(runSalidaStrCopyTier()).hard;
  // Tier COMPRAR-DOS-MARGENES (12-sep-2026, 0 tokens, sin base): el precio maximo de COMPRAR en
  // LTR, las tres filas con oracion en las dos modalidades y «(c/u por separado)» solo con dos. ──
  totalHard += cuenta(runComprarDosMargenesTier()).hard;
  totalHard += cuenta(runBajadaNoMienteTier()).hard;
  totalHard += cuenta(runAlternativaComunasTier()).hard;
  // Tier AVISOS (30-sep-2026, 0 tokens, sin base): la entrega de la obra nueva se guarda y se lee, el
  // arriendo del segmento, la evaluación con la entrada del wizard y el cron que solo escribe en avisos_evaluados. ──
  totalHard += cuenta(runAvisosTier()).hard;
  // Tier CRONS (29-sep-2026, 0 tokens, sin red ni base): el scraper de unidades sale por el proxy y el
  // 202 del WAF es error; ningún cron falla en silencio (500, rojo en el panel, alerta a hola@). ──
  totalHard += cuenta(await runCronsTier()).hard;
  // Tier ALERTAS-CRONS (15-oct-2026, 0 tokens, sin red ni base): avisar solo cuando hace falta una persona; una
  // corrida fallida seguida de una buena no avisa; una acción, una vez; los de varias corridas, un resumen al día. ──
  totalHard += cuenta(await runAlertasCronsTier()).hard;
  // Tier VENTANA-LECTURA (12-dic-2026; regla nueva el 13-dic-2026, 0 tokens, sin red ni base): cada aviso se muestra hasta 21 días
  // desde su última lectura, sin ancla global; la línea «Avisos actualizados al …» solo en /admin/operacion. ──
  totalHard += cuenta(await runVentanaLecturaTier()).hard;
  // Tier ALERTAS-LECTURA (13-dic-2026, 0 tokens, sin red ni base): una noche sin lectura y un grupo de rutas con más de 8 días sin
  // leer avisan una vez por día, 48 horas antes de que lo leído salga del mapa, y la salud responde 200/503 con solo {ok}. ──
  totalHard += cuenta(await runAlertasLecturaTier()).hard;
  // Tier LECTOR-PRUEBA (13-dic-2026, 0 tokens, sin red ni base): la prueba desde Vercel del lector por páginas abiertas —solo en
  // seco, una página después del robots.txt, una fila en lecturas_lector y nada en scraped_properties; un control la detiene. ──
  totalHard += cuenta(await runLectorPruebaTier()).hard;
  // Tier LECTOR-ABIERTO (13-dic-2026, FASE 0, 0 tokens, sin red ni base): lo que escribiría el lector por páginas abiertas —el
  // número manda, el arriendo sin precio, el nuevo con superficie, las bajas con dos pasadas y freno del 3 %— y el lector sin proxy. ──
  totalHard += cuenta(await runLectorAbiertoTier()).hard;
  // LECTOR-NOCHE (14-dic-2026): el lector encendido — la noche, el interruptor, el fusible, el control que detiene sin escribir, sin bajas ni reactivación, y el cableado del cron.
  totalHard += cuenta(await runLectorNocheTier()).hard;
  // UF-DIARIA (14-dic-2026): update-market escribe la UF del día en uf_diaria y rellena los días que falten, sin pisar.
  totalHard += cuenta(await runUfDiariaTier()).hard;
  // Tier MEDICION-META (15-oct-2026, 0 tokens, sin red ni base): Meta y PostHog saben qué pasó — deduplicación por el
  // espejo, la cola del pixel, las cuentas de prueba fuera y la atribución por puerta. ──
  totalHard += cuenta(await runMedicionMetaTier()).hard;
  // Tier CONSENTIMIENTO (19-oct-2026, 0 tokens, sin red ni base): sin el «si» del aviso de cookies no carga el pixel ni su
  // `_fbc`, PostHog mide sin cookies ni grabación y a Meta no le llega la persona; Aceptar y Rechazar al mismo nivel. ──
  totalHard += cuenta(await runConsentimientoTier()).hard;
  // Tier COMUNAS-DISENO (20-oct-2026, 0 tokens, sin red ni base): el índice, cada comuna y cobertura en el diseño plano;
  // enlazan las 25 y nada a un 404; el análisis y «Ver los deptos» con la comuna; el SEO igual; la venta con la regla de la noche. ──
  totalHard += cuenta(await runComunasDisenoTier()).hard;
  // La prosa de las comunas se regenera sola cada lunes (20-oct-2026): solo la desfasada, con sus controles.
  totalHard += cuenta(await runProsaComunasTier()).hard;
  totalHard += cuenta(await runPuertaBTier()).hard;
  // Tier PUERTA-C (16-oct-2026, 0 tokens): el referido — el enlace, el cobro del código venga por donde venga, el premio
  // al contestar el «cuándo», el tope de cinco, el mismo dispositivo y el invitado que ya tenía cuenta. ──
  totalHard += cuenta(await runPuertaCTier()).hard;
  // Tier VISTA-ENTRADA (20-oct-2026, 0 tokens): la landing, /deptos e /i/ dejan su vista desde el servidor, aunque la persona
  // se vaya antes de que cargue PostHog; sin robots ni refrescos, sin demorar la respuesta, sin duplicar con el navegador. ──
  totalHard += cuenta(await runVistaEntradaTier()).hard;
  // Tier AGENTE-SERVIDOR (20-oct-2026, 0 tokens): todo evento del servidor lleva el agente del navegador de la persona,
  // por un solo punto —el del pedido, o el último recordado si delante hay un webhook o un cron—: sin él PostHog lo
  // marca robot. ──
  totalHard += cuenta(await runAgenteServidorTier()).hard;
  // Tier PANEL-ACTIVACION (21-oct-2026, 0 tokens): todo evento del servidor de una cuenta de prueba sale marcado desde el
  // primero (`$set.test_account` y `prueba`), y el informe que un pago desbloquea cuenta con `analisis_creado` via = pago. ──
  totalHard += cuenta(await runPanelActivacionTier()).hard;
  // Tier PRIMERA-SELECCION (20-oct-2026, 0 tokens): quien se registra ve sus deptos ahí mismo, por cualquier puerta, con
  // «Ver este depto» en cada uno; toda cuenta nueva recibe el correo del día dentro de la hora, por la misma cola. ──
  totalHard += cuenta(await runPrimeraSeleccionTier()).hard;
  // Tier PUERTA-B-RECORRIDO (21-oct-2026, 0 tokens): /deptos pide la comuna antes del correo y «Estás dentro» dice qué busca
  // y se queda; la selección vive en el dashboard con «Ver este depto» y el aviso cargando; el ticket es de toda cuenta nueva
  // (el pop-up sin saldo: el pack y «Comprar solo 1»); lo analizado se ve en vivo y el clic del correo aterriza ahí. ──
  totalHard += cuenta(await runPuertaBRecorridoTier()).hard;
  // Tier PUERTA-B-MOCKUPS (23-oct-2026, 0 tokens): /deptos según el mockup (sin comuna no hay correo), «Estás dentro» sin las dos
  // preguntas, el pop-up que recalcula al cambiar el pie y nunca cobra sin el veredicto, el orden fijo de la selección y los
  // tres campos en el perfil de la casa. ──
  totalHard += cuenta(await runPuertaBMockupsTier()).hard;
  // Tier PUERTA-B-DASHBOARD (24-oct-2026, 0 tokens): el dashboard y el ticket según los mockups 3b y 4 — la oferta con o
  // sin saldo mientras el ticket vive, el analizado como fila compacta en su posición, las dos preguntas ocultas para la
  // puerta A, la selección diaria para «comprar ya», el orden, el mapa y el pop-up sin saldo.
  totalHard += cuenta(await runPuertaBDashboardTier()).hard;
  // Tier PERFIL-OFERTA (26-oct-2026, 0 tokens): el rango inferido es el chip de /deptos que contiene el precio (redondo o no,
  // el mismo), el aviso «Con tu búsqueda no hay deptos que convengan esta semana» con las salidas del correo vacío, los
  // precios fuera de UF 500 a 50.000 no arman rango y la D solo para cuentas desde el 15-oct. En rojo por mutación.
  totalHard += cuenta(runPerfilOfertaTier()).hard;
  // Tier PUBLICACION-PORTADA (27-oct-2026, 0 tokens): todo informe hecho desde un aviso lleva «Ver la publicación» junto a
  // «Ficha del depto» en la portada —medido dibujando la portada con informes reales de la selección, por la misma función
  // que usa la página—; despublicado lo dice sin enlace; el botón de abajo es «Mandármelo por correo». En rojo por mutación.
  totalHard += cuenta(await runPublicacionPortadaTier()).hard;
  // Tier NO-DA-PUBLICACION (27-oct-2026, 0 tokens): el «no da» de renta corta con la medición real del caso del 26-oct —el
  // porqué en una línea, «Ver la publicación», «Ver igual · usa 1 de tus N» que cobra una vez— y el pop-up de antes
  // prometiendo los dos casos. En rojo por mutación.
  totalHard += cuenta(await runNoDaPublicacionTier()).hard;
  // Tier ENTRADA-ALTA (22-oct-2026, 0 tokens): «Entrar» en /deptos con tope de 8 s y un reintento —un alta que no responde
  // termina con el botón activo—, el mismo código repone la sesión, `alta_perdida` una vez con la puerta. ──
  totalHard += cuenta(await runEntradaAltaTier()).hard;
  // El orden del alta de /deptos (25-oct-2026, «Estás dentro» en menos de 2 s).
  totalHard += cuenta(await runAltaOrdenTier()).hard;
  // Tier VEREDICTO-GUARDADO (22-oct-2026, 0 tokens): la portada, el PDF, comparar y la landing muestran el veredicto que el
  // motor guardó —el del correo y el dashboard— y leen el snapshot de la mediana entero, con su universo. ──
  totalHard += cuenta(runVeredictoGuardadoTier()).hard;
  // Tier VUELTA-FLOW (22-oct-2026, 0 tokens): a Flow viaja solo la orden (bajo 150: Flow corta a 200); la vuelta, el informe
  // del pack y el depto se leen del pago, y pagado desde un depto la vuelta genera y abre el informe sola. ──
  totalHard += cuenta(runVueltaFlowTier()).hard;
  // Tier TICKET-VIVO (22-oct-2026, 0 tokens): el ticket de 24 horas no se pierde al comprar un suelto —todo informe de la cuenta,
  // la tarjeta del dashboard con o sin saldo, la línea del pop-up con saldo— y el copy para quien ya tiene cuenta. ──
  totalHard += cuenta(runTicketVivoTier()).hard;
  // Tier REGISTRO-META (22-oct-2026, 0 tokens): CompleteRegistration al crear la cuenta por cualquier puerta, con o sin
  // «cuándo»; IntencionCompra al contestar; el pixel repite los dos con el mismo id; el relleno manda la hora del alta. ──
  totalHard += cuenta(await runRegistroMetaTier()).hard;
  // Tier RECORRIDO-22-OCT (22-oct-2026, 0 tokens): la tarjeta del re-análisis con el material del banner, «Se renueva el
  // lunes N» en el dashboard y el correo, y qué cambia con el «cuándo» del perfil. ──
  totalHard += cuenta(runRecorrido22OctTier()).hard;
  // Tier CARGA (22-oct-2026, 0 tokens): el estándar de carga en todo el sitio —el botón que llama al servidor gira hasta la
  // respuesta, lo que navega enciende la barra del header, el PDF se pide con señal— sobre /deptos, «Estás dentro»,
  // dashboard, informe, pop-ups y compra. ──
  totalHard += cuenta(runCargaTier()).hard;
  // Tier EXPLORAR (23-oct-2026, 0 tokens): el mapa de todos los que convienen —los filtros son el perfil y no lo tocan, solo
  // Comprar de a mil, explorar no gasta, sin saldo el mapa y el aviso E, el mapa después del primer pintado, el pop-up con
  // «Cambiar», la medición y el botón del dashboard—. ──
  totalHard += cuenta(await runExplorarTier()).hard;
  // Tier EXPLORAR-PORTAL (28-oct-2026, 0 tokens): Explorar como portal —la vista global sin filtros del perfil, la tarjeta del pin
  // sin las líneas retiradas, la foto de calle solo a menos de 40 m (si no, el mapa chico), sin saldo se explora y el cobro sale
  // al analizar, «Avísame de nuevos» guarda el perfil; los filtros, el universo, el pin, el plan, la medición y los guardados—. ──
  totalHard += cuenta(await runExplorarPortalTier()).hard;
  totalHard += cuenta(await runPuertaETier()).hard;
  // Tier LANDING-MAPA (29-oct-2026, 0 tokens): el mapa es el hero (opción 3 de 7-landing-puertas) —las dos puertas en el
  // primer pantallazo del teléfono (el mapa se achica antes que el título), el número del total de anoche, el título como
  // LCP (sin imagen que compita), el campo de siempre con su animación y «¿No tienes la dirección?» en la hoja o al enfocar,
  // y tres eventos distintos: botón, mapa y campo—. ──
  totalHard += cuenta(await runLandingMapaTier()).hard;
  // Tier CONVIENEN-UNO (30-oct-2026, 0 tokens): la tasa del motor (config.tasa_hipotecaria) en «¿Cómo se calcula?» y en
  // Filtros, la hoja del recorrido con y sin cuenta y su evento, y un solo número de «convienen» (cuantosConvienen) en la
  // landing, /explorar, la bienvenida, el dashboard y /deptos. ──
  totalHard += cuenta(await runConvienenUnoTier()).hard;
  // Tier EXPLORAR-RECORRIDO (30-oct-2026, 0 tokens): el financiamiento por defecto a 30 años en todo el sitio (y el 25 elegido
  // se conserva), la barra de /explorar sin «Ordenar» ni la tarjeta del número, la lista como hoja o panel, Filtros en dos
  // bloques con la tasa del motor, la vuelta del registro a la tarjeta desbloqueada sin pop-up, las flechas del PC y los
  // mapas en oscuro. ──
  totalHard += cuenta(await runExplorarRecorridoTier()).hard;
  // Tier TASA-EDITABLE (30-oct-2026, 0 tokens; §2 lee una fila real): la tasa elegida en Filtros, la hoja, el pop-up y la
  // portada; lo calculado con ella se guarda con la tasa en la clave; el perfil con tasa la usa en el semanal, la selección y
  // el informe; «La de hoy» sigue al motor; «explorar_tasa». ──
  totalHard += cuenta(await runTasaEditableTier()).hard;
  // Tier EXPLORAR-CORREOS (02-nov-2026, 0 tokens): la puerta a Explorar en los correos y bajo la selección —«Estos son N de los
  // … deptos que convienen hoy en Gran Santiago. Míralos todos en el mapa»— con el número único de la noche y el enlace con los
  // filtros del perfil; el clic medido por correo y por pantalla, y la vista con la llegada «correo». ──
  totalHard += cuenta(await runExplorarCorreosTier()).hard;
  // Tier EXPLORAR-NEGOCIAR (02-nov-2026, 0 tokens + 2 conteos): «al precio publicado» en cada superficie que dice «conviene» o
  // muestra el chip con número, los chips de la casa, la capa «Si negocias» aparte (nunca suma a «convienen», ciruela y sin rojo,
  // sin un Buscar otro), el informe negociado con los dos precios y el piso antes de gastar, el slider de 0,25 con «Usar la del
  // mes» y «Aplicar mi perfil» con su resumen. ──
  totalHard += cuenta(await runExplorarNegociarTier()).hard;
  // Tier COMPARTIR-DEPTO (02-nov-2026, 0 tokens): «Compartir» un depto desde Explorar — el enlace abre su pin (la tarjeta y el
  // mapa centrado), la vista previa sin cifras más allá del chip, el registro desde el enlace acredita a los dos (C · depto),
  // la vista y el botón medidos, y el que ya no está ofrece parecidos. ──
  totalHard += cuenta(await runCompartirDeptoTier()).hard;
  // Tier INVIERTE-PRONTO (11-nov-2026, 0 tokens): «Pronto: Invierte con Franco» — el botón solo en usados que dan Comprar o
  // Ajustar negociable, el copy sin comisión, lista ni plazo, la inscripción con depto y con su correo a hola@. ──
  totalHard += (await runInviertePronto()).hard;
  // Tier INVIERTE-V2 (18-nov-2026, 0 tokens): Invierte con Franco, comprador · etapa 1 — el interruptor por cuenta, el botón que
  // sin acceso sigue en Pronto, el 404 de lo nuevo, la firma (RUT, casilla, final del texto) y la orden con su huella, el PDF,
  // la copia, «Reiniciar prueba» solo sobre pruebas, nada a Meta. ──
  totalHard += (await runInvierteV2()).hard;
  totalHard += (await runInvierteV2E2()).hard;
  // Tier ASESORIA (27-nov-2026, 0 tokens): la asesoría en el mapa, entrega 1 — la capacidad (renta computable, carga, plazo por
  // edad, lo más bajo de cada chip y lo más alto en deudas), el aporte por altos fijos con la máscara de los cuatro plazos, los 3 deptos
  // (40 m), el interruptor, las rutas, la privacidad (eventos sin montos, ph-no-capture, Sentry limpio) y /deptos. ──
  totalHard += (await runAsesoria()).hard;
  totalHard += (await runFrancoConversa()).hard;
  totalHard += (await runFrancoCelular()).hard;
  totalHard += (await runFrancoBase()).hard;
  totalHard += (await runFrancoDepto()).hard;
  // Tier COMPARAR-MAPA (09-dic-2026, el recorrido de la página, tanda 1; 0 tokens): comparar en el mapa, nivel 1 (láminas 14 y 14a).
  totalHard += cuenta(await runCompararMapaTier()).hard;
  // Tier ENLACES-MAPA (15-dic-2026, el recorrido, los tres hallazgos; 0 tokens): el `?a=` de un aviso que salió abre «ya no está» con su
  // informe y limpia la selección, `?n=10` abre el mapa normal, y el modo comparar se restaura solo al volver.
  totalHard += cuenta(await runEnlacesMapaTier()).hard;
  totalHard += cuenta(await runMisDeptosTier()).hard;
  totalHard += cuenta(await runBarrasCookiesTier()).hard;
  // Tier MIS-DEPTOS-COMPARAR (15-dic-2026, paso 3): la comparación dentro de Mis deptos (0 tokens).
  totalHard += cuenta(await runMisDeptosCompararTier()).hard;
  // Tier MI-PERFIL (15-dic-2026, paso 4): Mi perfil de inversión — la misma cifra que el mapa y Franco, a medias, el aporte, un botón
  // negro, toda clase con su regla y las cuentas (0 tokens).
  totalHard += cuenta(await runMiPerfilTier()).hard;
  // Tier VOCABULARIO (15-dic-2026, paso 6, los textos): sin «pide» para lo que cuesta un depto, «Rinde al año (bruto)», «Te sobran / Pones
  // al mes», los pesos a miles, los montos en tinta, sin lenguaje interno ni «codeudor», sin «UF 0» con el tope en cero y /deptos con sesión.
  totalHard += cuenta(await runVocabularioTier()).hard;
  // Tier BANCO (10-dic-2026, el recorrido de la página, tanda contra el banco; 0 tokens): el banco de preguntas, capa gratis — nada cambia
  // contra rojas.json, cero fallas graves en las dos situaciones, y la ruta le pasa a la duda las cifras de la comparación.
  totalHard += cuenta(await runBanco()).hard;
  // Tier PRECIO-BAJO-BORDES (11-dic-2026, avisos mal publicados; 0 tokens): el aviso con precio bajo el radio fuera del mapa — su código F,
  // «Analizar este» (avisa antes de cobrar) y los guardados («Precio por revisar») usan la marca.
  totalHard += cuenta(await runPrecioBajoBordesTier()).hard;
  // Tier HOJAS-ARRASTRE (09-dic-2026, el recorrido de la página, pedido F; 0 tokens): la barrita de una hoja se arrastra y abierta no recarga la página.
  totalHard += cuenta(await runHojasArrastre()).hard;
  // Tier PUENTE-PERFIL (02-dic-2026, 0 tokens): el chat e Invierte escriben el mismo perfil sin pisarse, la preaprobación aprobada manda,
  // «Cerca del metro» ≠ «Cerca de este» y /invierte adopta el perfil del chat.
  totalHard += (await runPuentePerfil()).hard;
  // Tier CAMPANA-FASE0 (12-nov-2026, 0 tokens): el origen de cada registro desde la cookie de la primera visita, Meta con fbc y sin
  // esperar el aviso de cookies, las cuentas de prueba fuera, el panel solo con cuentas reales, /privacy y el FAQ al día. ──
  totalHard += cuenta(await runCampanaFase0Tier()).hard;
  // Tier EXPLORAR-PASADA (03-nov-2026, 0 tokens + 2 lecturas): la pasada real de Fabrizio — «¿Cómo se calcula?» abre directo y
  // dice lo pedido, de entrada las dos clases (✓ Comprar y − Ajustar hasta 10 %) en el mismo pedido y «Ver solo ✓ Comprar» las
  // deja en una, el desglose de la barra suma, ningún pin usa el rojo, el tooltip queda dentro de la pantalla y el dashboard va
  // en dos columnas en el PC. ──
  totalHard += cuenta(await runExplorarPasadaTier()).hard;
  totalHard += cuenta(await runInformeEnCaminoTier()).hard;
  totalHard += cuenta(await runExplorarPasada0411Tier()).hard;
  // Tier EXPLORAR-TURNOS (04-nov-2026, 0 tokens, después de la caída de la base del 04-nov): de a una comuna, dos recálculos a la vez
  // en todo el sitio y el tercero en cola, el guardado en tandas con tope dentro del turno, y el fusible con la tasa del mes.
  totalHard += cuenta(await runExplorarTurnosTier()).hard;
  // Tier EXPLORAR-TODOS (25-nov-2026, 0 tokens + 4 lecturas): el mapa con todos los deptos —tres colores (el rojo, el del chip BUSCAR
  // OTRA), el Ajustar con su «Conviene desde UF X» o No conviene, el contador «X de Y» con el número único, la barra con Usados y
  // Filtros, los chips que se apagan, los pines con su cifra y los choques por puntaje, la tarjeta con el lugar y la franja, sin cuenta,
  // el panel con la distribución, renta corta con tres veredictos, «Nuevo hoy» sin republicados y los tramos iguales a los de la base—. ──
  totalHard += cuenta(await runExplorarTodosTier()).hard;
  // Tier MAPA-CAPA-PEGADA (03-dic-2026, 0 tokens): la capa del mapa pinta en el mismo cuadro que Google (ov.draw), sin redibujo por
  // bounds_changed; los cambios de datos se juntan en un cuadro.
  totalHard += cuenta(await runMapaCapaPegadaTier()).hard;
  // Tier EDAD-EDIFICIO (03-nov-2026, 0 tokens): con el año de la ficha o de otro aviso del edificio, el motor recibe la edad real
  // (un edificio de 1951 entra con 75 años y usa el tramo de más de 25) y el informe la dice con el año y la fuente; sin año, la
  // nota distingue «La publicación no dice la antigüedad» de «No pudimos leer la antigüedad». ──
  totalHard += cuenta(await runEdadEdificioTier()).hard;
  // Tier PAUTA-ARREGLOS (26-oct-2026, 0 tokens): las cuentas de prueba y @refranco.ai fuera de los correos, la selección
  // diaria del «Ya» también en renta corta, los escáneres marcados robot en las vistas, «explorar_pin» y «explorar_aviso», y
  // el resumen de la noche y la selección diaria MEDIDOS bajo 2 s contra la base. ──
  totalHard += cuenta(await runPautaArreglosTier()).hard;
  // Tier CUENTAS-PRUEBA (28-oct-2026, 0 tokens): el filtro de cuentas de prueba frena SOLO el correo —una cuenta de prueba
  // nueva por /deptos ve «Ver este depto», la misma selección que una real y el mapa—, y el semanal se les arma al final de la cola. ──
  totalHard += cuenta(await runCuentasPruebaTier()).hard;
  // Tier DEPTOS-CONTEO (28-oct-2026, 0 tokens; mide contra la base): el número de /deptos se lee del conteo que guarda el cron
  // de la evaluación (lo que falta se cuenta una vez y se guarda), bajo 300 ms y sin RPC (Sentry JAVASCRIPT-NEXTJS-1K). ──
  totalHard += cuenta(await runDeptosConteoTier()).hard;
  // Tier NUEVO-USADO (28-oct-2026, 0 tokens): la línea de cada depto dice «· Usado» o «· Nuevo» si el aviso lo dice, en la misma
  // línea y color, en todas sus fichas (Explorar, correos, pop-up, «Estás dentro», dashboard). ──
  totalHard += cuenta(await runNuevoUsadoTier()).hard;
  // Tier REGION (28-oct-2026, 0 tokens): las funciones de Node corren en gru1, al lado de la base (sa-east-1). ──
  totalHard += cuenta(runRegionTier()).hard;
  // Tier PRECIO-BAJO-RADIO (11-dic-2026, 0 tokens): toda función SQL que esconde el arriendo sospechoso esconde también el aviso con
  // el precio/m² bajo 0,6× el de las ventas de su radio (10 o más), con el corte del espejo; la vista interna, cerrada. Verificado en
  // rojo con 13 mutaciones (precio-bajo-radio-mutaciones.ts). ──
  totalHard += cuenta(await runPrecioBajoRadioTier()).hard;
  // Tier RESPALDO-MAPA (28-oct-2026, 0 tokens): toda tarjeta del dashboard tiene «Ver este depto», también las del respaldo de la
  // noche, y el mapa dibuja el bloque que tenga la persona (renta larga, corta o las dos), numerado como las tarjetas. ──
  totalHard += cuenta(await runRespaldoMapaTier()).hard;
  // Tier SEMANAL-SIN-MINIMO (20-oct-2026, 0 tokens): sin mínimo de tres, el relleno «visto anoche, sin confirmar», el asunto
  // con el número, el vacío que dice la verdad, los candidatos con el plazo de la persona y la reparación. ──
  totalHard += cuenta(await runSemanalSinMinimoTier()).hard;
  totalHard += cuenta(runPlanesTier()).hard;
  totalHard += cuenta(runCompraTier()).hard;
  // Tier REANALISIS (21-oct-2026, 0 tokens): el botón del pop-up Ajustar lleva al wizard con el informe entero y la
  // recomendación de Franco puestos; el aviso del semanal antes de gastar, la compra con el depto y el precio, la línea
  // arriba del informe nuevo con el original, y `reanalisis_precio` una vez por informe. ──
  totalHard += cuenta(runReanalisisTier()).hard;
  // Tier INFORME-TIPOGRAFÍA (05-oct-2026, 0 tokens): el interior del informe sin mono, sin mayúsculas ni espaciado
  // de versalitas; «Cómo se calcula» con layout fijo y millones en el teléfono. ──
  totalHard += cuenta(runInformeTipografiaTier()).hard;
  // Tier ARRIENDO-TAMAÑO (03-oct-2026, 0 tokens): la mediana mensual del radio y la del segmento se llevan a
  // los m² del depto (elasticidad 0,8); la marca compara contra deptos de su tamaño; sugerencias s3. ──
  totalHard += cuenta(await runArriendoTamanoTier()).hard;
  // Tier ZONA-COMUNA (05-oct-2026, 0 tokens): la zona de la marca de sospechoso usa la misma comuna que
  // el radio de la sugerencia (con la zona sin filtro de respaldo); sugerencias s4. ──
  totalHard += cuenta(await runZonaComunaTier()).hard;
  // Tier ARRIENDO-BANDA (30-nov-2026, 0 tokens): el arriendo nunca usa todos los tamaños; la referencia comunal sigue
  // al tamaño del depto; la marca de sospechoso en cascada (sin referencia marca, sin lectura no); la cola de otra
  // versión de mayor a menor m²; sugerencias s5. El backtest es la sonda manual arriendo-banda-sonda.ts. ──
  totalHard += cuenta(await runArriendoBandaTier()).hard;
  // Tier UNIDADES (02-oct-2026, 0 tokens, sin red ni base): el pase de unidades cruza los disponibles de la
  // ficha nueva; vista la que sigue, vendida la que falta (fuera de la guía, medida en bajas_avisos); sin precios. ──
  totalHard += cuenta(await runUnidadesTier()).hard;
  // Tier RADIO-MONEDA (30-sep-2026, 0 tokens): todo precio del radio en pesos (la obra nueva viene en
  // UF), piso de UF 10/m² al valor de mercado, /comunas con ventana de 90 días y venta usada. ──
  totalHard += cuenta(await runRadioMonedaTier()).hard;
  // Tier ARRIENDO-AMOBLADO (30-sep-2026, 0 tokens): los comparables del arriendo se parecen al depto
  // (sin amoblados salvo «Amoblado: Sí»), el título se guarda, la marca de sospechoso mira la zona. ──
  totalHard += cuenta(runArriendoAmobladoTier()).hard;
  // Tier GUIA-BUSQUEDA (30-sep-2026, 0 tokens): «Por dónde seguir buscando» — el copy sin palabras vedadas,
  // la línea del ticket solo con la guía, los resguardos de la ficha, el crédito una vez, plazo antes que pie. ──
  totalHard += cuenta(await runGuiaBusquedaTier()).hard;
  // Tier PUBLICADORES (12-nov-2026, 0 tokens, lee la base en §5): quién publica cada aviso — el tipo en cada fila del listado,
  // el publicador en cada lectura de la ficha, la clase, el relleno por Decodo (200 por hora, su bitácora, el fusible, primero
  // las inscripciones) y el contacto solo de uso interno (ninguna respuesta pública lo lleva). ──
  totalHard += cuenta(await runPublicadoresTier()).hard;
  // Tier PAGO-SIN-SESION (02-oct-2026, 0 tokens): su informe completo en su navegador, el pago del pack verificado
  // con la firma (y nada sin ella), el pago de otra cuenta lo dice, el STR avisa que está listo, y el precio del
  // pack solo en el ticket (lista blanca). ──
  totalHard += cuenta(await runPagoSinSesionTier()).hard;
  // Tier DATOS-Y-PLATA (04-nov-2026, 0 tokens, lee la base): la auditoría de promesas, parte 1 — analisis no se lee con la
  // llave pública (lectura anónima real), el informe pendiente solo muestra su portada, el crédito vuelve si el informe no
  // se crea, un toque analiza una vez en su modalidad, acreditar no se traga errores, la bienvenida cuenta en el saldo,
  // las bajas se respetan, «Pago confirmado» una vez y la hora real del ticket. ──
  totalHard += cuenta(await runDatosYPlataTier()).hard;
  // Tier SUSCRIPCION (05-nov-2026, 0 tokens): la auditoría de promesas, parte 2 — nunca dos suscripciones vivas (con un Flow
  // falso), «Tarjeta registrada» al alta y «Pago confirmado» con el primer cobro, la gracia vencida cancela en Flow,
  // cancelar y volver, la fecha de Flow, el tope de 90 s, «ningún cargo» solo comprobado y la eliminación de la cuenta. ──
  totalHard += cuenta(await runSuscripcionTier()).hard;
  // Tier AVISO-COBRO (05-nov-2026, 0 tokens, llama a producción): el aviso de cobro de Flow responde 200 siempre (también
  // la ruta de producción, con la sonda), consulta el pago por GET con esperas y concilia si Flow no lo entrega; cada
  // llamada a Flow va con el método de su servicio (el POST a payment/getStatus era la causa del aviso perdido). ──
  totalHard += cuenta(await runAvisoCobroTier()).hard;
  // Tier COBRO-MOSTRADO (23-nov-2026, 0 tokens): no se cobra cuando el informe contradice lo mostrado — el aviso antes de cobrar
  // (y antes de mandar a pagar), el respaldo que devuelve el crédito con `devolucion_cobro`, lo mostrado reconstruido en el
  // servidor, la vuelta del pago con el crédito a salvo y la línea del informe. ──
  totalHard += cuenta(await runCobroMostradoTier()).hard;
  // Tier CORREO-VIVO (23-nov-2026, 0 tokens): cada depto del semanal, el inmediato y el correo del día se confirma en vivo con la
  // función del informe antes de salir (el que cambió no entra y entra el siguiente) y el lunes se recomprueba con los datos del día. ──
  totalHard += cuenta(await runCorreoVivoTier()).hard;
  // Tier NOCHE-INFORME (23-nov-2026, 0 tokens, lee la base): la noche, el informe y el correo dan el mismo veredicto y puntaje para el
  // mismo depto con los mismos supuestos (el aviso del caso e828d352 y cinco Comprar usados). ──
  totalHard += cuenta(await runNocheInformeTier()).hard;
  // Tier TARJETA-ANALIZADA (05-nov-2026, 0 tokens): la tarjeta de un depto ya analizado dice SU informe —el chip con su
  // veredicto y puntaje y «en tu cuenta desde el 13-oct»—, no la noche; si la noche da distinto, la línea chica «hoy la noche da 82».
  // Dibujadas de verdad: la tarjeta y la lista de Explorar, el compartido, la selección, los guardados y la primera selección. ──
  totalHard += cuenta(await runTarjetaAnalizadaTier()).hard;
  // Tier EDAD-NOCHE (05-nov-2026, 0 tokens, lee la base): la evaluación de cada noche usa la edad real del edificio cuando se
  // conoce (su ficha o la de otro aviso del edificio), con la misma regla del informe; la fila evaluada con otra edad vuelve
  // a la cola. En vivo: avisos reales de edificios con año pasan por la noche y por el informe con la misma edad. ──
  totalHard += cuenta(await runEdadNocheTier()).hard;
  // Tier PROMESAS-TEXTOS (05-nov-2026, 0 tokens): auditoría de promesas, parte 3 — cada texto dice lo que el código hace:
  // el regalo (cupo 500, reintento, el motivo con «Ver planes»), el referido (el primer análisis, 5 y 60 días), los avisos
  // («hoy» solo si fue hoy), las cifras, los datos, después de pagar, las fechas y CLAUDE.md. ──
  totalHard += cuenta(await runPromesasTextosTier()).hard;
  // Tier PUSH-CANDADO (24-nov-2026, 0 tokens): ningún commit sube a master ni a claude/* sin un QUICK verde sobre él (el
  // hook scripts/hooks/pre-push, probado con git push de verdad contra un remoto temporal) y la marca que deja este runner.
  totalHard += cuenta(await runPushCandadoTier()).hard;
  // Tier CIERRE-INFORME (01-oct-2026, 0 tokens): el final del informe tiene UNA acción —el ticket, la banda de
  // bienvenida o «Te quedan N créditos.» con «Analizar otro depto»—. ──
  totalHard += cuenta(runCierreInformeTier()).hard;

  // ── Tier CANDADO retirado (25-sep-2026): el candado de regeneración se fue con los
  // generadores, en la parte 2 del retiro de la IA. ──

  // ── Tier INSTRUMENTO (07-sep-2026, 0 tokens): ningún call site del generador en scripts/
  // escribe en la base sin declararlo (persist:false o trigger). Corre siempre con el QUICK. ──
  totalHard += cuenta(runGeneradorEnScriptsTier()).hard;

  // ── Tier STR (E.1b · GS-STR, 0 tokens). Corre con --str o --all/--full. ──
  if ((has("--str") || has("--all")) && !saltadoPorFiltro("TIER STR · recompute", true)) {
    const str = runStrTier({ seeds: SEED_FILTRO });
    totalHard += str.hard;
    totalDrift += str.drift;
    totalHard += ceroSeedsEsFalla("TIER STR · recompute", str.corridas);
  }

  // ── Tier AMBAS (D1+D2 · GS-AMBAS veredicto comparativo, 0 tokens). --ambas o --all/--full. ──
  if (has("--ambas") || has("--all")) {
    const ambas = runAmbasTier();
    totalHard += ambas.hard;
    totalDrift += ambas.drift;
  }

  // ── Resumen ─────────────────────────────────────────────────────────────
  console.log("\n════════════════════ RESUMEN ════════════════════");
  console.log(`  fallas duras:        ${totalHard}`);
  console.log(`  drift clase (a):     ${totalDrift} (candidatos a re-baseline)`);
  console.log(totalHard === 0 ? "  ✓ VERDE — sin regresiones estructurales" : "  ✗ ROJO — hay regresiones");
  lineaTandaAcotada();
  // LA MARCA DEL QUICK VERDE (24-nov-2026, marca-quick.ts): solo con el QUICK completo (`--quick`), 0 fallas duras y el árbol
  // limpio. Sin ella, el hook pre-push rechaza el push de este commit a master o a una rama claude/*.
  console.log(`  tiers del QUICK:     ${tiersCorridos} de ${TIERS_ESPERADOS}${tiersCorridos === TIERS_ESPERADOS ? "" : " ✗ (no corrieron todos)"}`);
  const marca = marcarSiCorresponde(argv, totalHard, { corridos: tiersCorridos, esperados: TIERS_ESPERADOS });
  console.log(marca.ruta ? `  · marca del QUICK verde: ${marca.ruta}` : `  · sin marca del QUICK verde: ${marca.motivo}`);
  process.exit(totalHard === 0 && tiersCorridos === TIERS_ESPERADOS ? 0 : 1);
})();
