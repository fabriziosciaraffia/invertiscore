"use client";

import { useState, useMemo, useCallback, useEffect } from "react";
import { espejarMeta, type EventoEspejo } from "@/lib/meta/espejo";
import { EnlaceCarga } from "@/components/chrome/EnlaceCarga";
import { usePostHog } from "@/lib/posthog-react";
import { registrarInformeVisto, leerEsperaMs } from "@/lib/informe-visto";
import { VolverAlMapa } from "@/components/explorar/VolverAlMapa";
import type { FullAnalysisResult, AnalisisInput } from "@/lib/types";
import type { AlternativaComunas } from "@/lib/alternativa-comunas";
import { calcFlujoDesglose } from "@/lib/analysis";
import { resolverModeloCostos, provisionMantencionAnio } from "@/lib/modelo-costos";
import { readVeredicto } from "@/lib/results-helpers";
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { findNearestStation } from "@/lib/metro-stations";
import { CtaWelcome } from "@/components/analysis/CtaWelcome";
import { CierreInforme } from "@/components/analysis/CierreInforme";
import { BannerRegistro } from "@/components/lo-que-sigue/BannerRegistro";
import { TicketPack } from "@/components/lo-que-sigue/TicketPack";
import { DiagnosticoTicket } from "@/components/lo-que-sigue/DiagnosticoTicket";
import type { MotivoOferta } from "@/lib/lo-que-sigue/diagnostico-ticket";
import { perfilChipsDe } from "@/lib/lo-que-sigue/perfil-chips";
import { bannerRegistroVisible, correoDelTicket, type QuienMira } from "@/lib/lo-que-sigue/oferta-informe";
import { RegistroCompletadoSonda } from "@/components/lo-que-sigue/RegistroUnPaso";
import { MarcaSeccion } from "@/components/analysis/informeTelemetry";
// Ronda 4a.1: leaf components extraídos a src/components/analysis/.
import { normalizeMetrics, fmtCLP, fmtUF, fmtMoney, fmtAxisMoney } from "@/components/analysis/utils";
// Ronda 4a.2: Advanced Section.
// Ronda 4a.3: Hero + Subject Cards + AI section helpers.
import { SubjectCardGrid } from "@/components/analysis/SubjectCardGrid";
import { InformeDeAviso } from "@/components/guia/InformeDeAviso";
import { InformeDeReanalisis } from "@/components/analysis/InformeDeReanalisis";
import { leerReanalisis } from "@/lib/reanalisis";
import { almacenSesion, marcarRecienDentro, useRecienDentro } from "@/lib/lo-que-sigue/recien-dentro";
import { PARAM_RECIEN_DENTRO } from "@/lib/guia/del-dia";
import { hasAiV2 } from "@/lib/prosa-guardada";
import type { PublicacionPortada } from "@/lib/guia/publicacion-portada";
import type { PortadaRegla } from "@/lib/regla-comprar/informe";
import { VEREDICTO_DE_NIVEL } from "@/lib/regla-comprar/tarjeta";
import type { InvierteInforme } from "@/lib/invierte/invierte-servidor";
import { supuestaDelInforme } from "@/lib/guia/edad-edificio";


// El valor de la UF llega siempre como prop desde el server (`ufValue`) y se
// pasa explícitamente a los formateadores y al motor. Antes existía un
// módulo-level `UF_CLP = 38800` mutado en runtime que NUNCA se propagaba al
// motor de `lib/analysis.ts`, causando divergencia entre el snapshot guardado
// (UF server) y los recálculos en cliente (UF default 38800). Ver
// audit/sesionA-residual-2/diagnostico.md.

const COMUNAS_GRAN_SANTIAGO = ["Santiago","Providencia","Las Condes","Ñuñoa","La Florida","Vitacura","Lo Barnechea","San Miguel","Macul","Maipú","La Reina","Puente Alto","Estación Central","Independencia","Recoleta","Quinta Normal","San Joaquín","Cerrillos","La Cisterna","Huechuraba","Conchalí","Lo Prado","Pudahuel","San Bernardo","El Bosque","Pedro Aguirre Cerda","Quilicura","Peñalolén","Renca","Cerro Navia","San Ramón","La Granja","La Pintana","Lo Espejo","Colina","Lampa"];

// Los helpers y componentes que vivían acá (formatos, tooltips, hero, patrimonio,
// AdvancedSection, Indicators…) se extrajeron a src/components/analysis/ en la ronda
// 4a y varios murieron en T3 (capítulos); T5 borra los comentarios que los seguían
// nombrando por archivos que ya no existen.

// BottomPaywallCTA removed — all users see content directly

// Ronda 4a.1: SectionCard → src/components/analysis/.


export function PremiumResults({
  results, accessLevel = "free", analysisId, inputData, comuna,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  score, freeYieldBruto, freeFlujo, freePrecioM2,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  resumenEjecutivo: _resumenEjecutivo,
  ufValue,
  aiAnalysisInitial,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  nombre = "", ciudad = "", createdAt = "", fechaProsa, superficie = 0, precioUF = 0,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  creatorName,
  isSharedView = false,
  isSharedLink = false,
  userCredits = 0,
  welcomeAvailable = true,
  ilimitado = false,
  ownerFirstName = "",
  isLoggedIn = false,
  showCtaWelcome = false,
  quienMiraLqs = null,
  metaVista = null,
  ofertaPack = false,
  correoOferta = null,
  motivoOferta = "no-dueno",
  ticketDesde = null,
  medianaResolvedAt,
  alternativaComunas = null,
  publicacion,
  codigoDepto = null,
  portadaRegla = null,
  sinPortal = false,
  invierte = null,
}: {
  /** El enlace a la publicación para la portada (27-oct-2026, publicacion-portada.ts): lo lee `informe-ltr.tsx`. */
  publicacion: PublicacionPortada;
  /** El código del depto (el identificador, 11-dic-2026): solo si el informe salió de un aviso que lo tiene; un informe hecho a mano, sin él. */
  codigoDepto?: number | null;
  /** LA REGLA DE COMPRAR (tanda 7, regla-comprar/informe.ts): la portada de las láminas 20 y 20a, ya armada en el servidor. Sin ella, la de siempre. */
  portadaRegla?: PortadaRegla | null;
  /** Quien mira firmó la orden de Invierte con Franco (19-nov-2026, portal-servidor.ts): sin «Mandármelo por correo». */
  sinPortal?: boolean;
  /** «Pronto: Invierte con Franco» (11-nov-2026): la franja de la portada, si va (invierte-servidor.ts). */
  invierte?: InvierteInforme | null;
  results?: FullAnalysisResult | null;
  accessLevel?: "guest" | "free" | "premium" | "subscriber";
  analysisId?: string;
  inputData?: AnalisisInput;
  comuna?: string;
  score: number;
  freeYieldBruto: number;
  freeFlujo: number;
  freePrecioM2: number;
  resumenEjecutivo: string;
  ufValue: number;
  /** La prosa guardada, solo por `hallazgoSobreprecio` de filas viejas (ver prosa-guardada.ts). */
  aiAnalysisInitial?: unknown;
  nombre?: string;
  ciudad?: string;
  createdAt?: string;
  fechaProsa?: string;
  superficie?: number;
  precioUF?: number;
  creatorName?: string;
  isSharedView?: boolean;
  isSharedLink?: boolean;
  userCredits?: number;
  welcomeAvailable?: boolean;
  /** El plan Ilimitado (o admin): el pie no le pone precio. Plan 10/50, como cualquiera (14-oct-2026). */
  ilimitado?: boolean;
  ownerFirstName?: string;
  isLoggedIn?: boolean;
  /** Gate server-side (input_data.chargeMode === "welcome" + dueño): monta el
   * CTA post-análisis welcome (banda inline + popup). */
  showCtaWelcome?: boolean;
  /** «Lo que sigue» (08-oct-2026, `oferta-informe.ts`): quién mira, si es el dueño; si el pack va en
   *  este informe; y el correo con que pagaría, si ya se sabe. Los calcula el servidor. (Reemplazan a
   *  `isAnonOwner`, que solo leía el gate viejo de «Lo que sigue».) */
  quienMiraLqs?: QuienMira;
  /** ViewContent (15-oct-2026): el espejo del evento que el servidor mandó al dibujar el informe para su dueño. */
  metaVista?: EventoEspejo | null;
  ofertaPack?: boolean;
  correoOferta?: string | null;
  /** Por qué hay o no oferta del pack (servidor): para el recuadro de `?lqs=1`. */
  motivoOferta?: MotivoOferta;
  /** El ticket de la cuenta nueva (21-oct-2026, oferta-informe-servidor.ts): sus 24 horas corren desde que nació la
   *  cuenta, no el informe. null = el ticket del informe anónimo. */
  ticketDesde?: string | null;
  /** Fecha de la mediana comunal (snapshot o ahora): la celda de zona la declara. */
  medianaResolvedAt?: string;
  /** La alternativa de comunas, calculada UNA vez en el servidor (`informe-ltr.tsx`): el cliente no corre el motor. */
  alternativaComunas?: AlternativaComunas | null;
}) {
  const posthog = usePostHog();
  // T3: sin sliders el horizonte y la plusvalía quedan fijos (los del motor).
  const horizonYears = 10;
  const [currency, setCurrency] = useState<"CLP" | "UF">("CLP");
  // Default del slider = la MISMA tasa que proyecta el motor (PLUSVALIA_PROYECCION_ANUAL,
  // 3%). Así la simulación abre coincidiendo con el análisis estático de arriba; mover el
  // slider es explorar, no corregir. Math.round evita el float de 0.03*100.
  // P5 Fase 24 — Sliders huérfanos eliminados (Opción A). Estos valores
  // afectan dynamicProjections pero el user nunca pudo modificarlos. Si se
  // expone en el futuro, rehacer limpio en SliderSimulacion bajo "Avanzado".
  const arriendoGrowth = 3.5;
  const costGrowth = 3.0;


  // ─── Banner partial-failure (Ronda 2b) ──
  // Cuando el wizard v3 hizo modalidad="both" y solo LTR se creó (STR falló por
  // crédito o AirROI), dejó un flag en sessionStorage. Lo leemos UNA VEZ al
  // montar y mostramos un StateBox dismissible al tope de la página. Limpiamos
  // el flag al leer para evitar que se repita en navegaciones futuras.
  const [bothPartial, setBothPartial] = useState<{ failed: "ltr" | "str"; error: string } | null>(null);
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("franco_both_partial");
      if (!raw) return;
      const parsed = JSON.parse(raw) as { ok?: string; failed?: string; error?: string };
      // Solo mostrar si esta página (LTR) corresponde al lado que sí funcionó.
      if (parsed.ok === "ltr" && parsed.failed === "str") {
        setBothPartial({ failed: "str", error: parsed.error || "El análisis de renta corta falló." });
      }
      sessionStorage.removeItem("franco_both_partial");
    } catch { /* ignore */ }
  }, []);

  // `analysis_viewed` se retiró el 28-sep-2026 (auditoría de la medición): duplicaba a
  // `informe_visto`, que ahora lleva comuna, score, veredicto y access_level (abajo).

  // LA IA SALIÓ DEL INFORME (25-sep-2026, decisión de Fabrizio): la página no espera a la
  // prosa ni la pide. Sin sondeo de /ai-status, sin regeneración al abrir, sin rescate. La
  // prosa guardada se lee UNA vez y solo por un dato que viaja dentro de ella en filas viejas
  // (`hallazgoSobreprecio`); ningún texto de la IA se dibuja, y ya no se genera.
  const aiAnalysis = hasAiV2(aiAnalysisInitial) ? aiAnalysisInitial : null;

  // Goal B — el grid avisa cuando el veredicto queda visible (Goal C: al montar,
  // el overlay murió). Captura `informe_visto` + persiste `informe_visible_at`
  // (fail-soft, NULL-only en el SQL). El demo (sin analysisId) no registra.
  const onInformeVisible = useCallback(() => {
    if (!analysisId) return;
    registrarInformeVisto({
      posthog,
      ids: [analysisId],
      modalidad: "ltr",
      esperaMs: leerEsperaMs(),
      esOwner: !isSharedView && !isSharedLink,
      comuna,
      score,
      veredicto: readVeredicto(results),
      accessLevel,
      esCompartido: isSharedView || isSharedLink,
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [analysisId, posthog, isSharedView, isSharedLink]);

  const m = normalizeMetrics(results?.metrics);

  // «Lo que sigue» (28-sep-2026; reglas del 08-oct-2026, `oferta-informe.ts`): LA OFERTA ES DEL
  // INFORME. El ticket va mientras el servidor diga que hay oferta (informe que nació anónimo, sin
  // pack pagado, mirado por su dueño); el banner del registro, al dueño sin sesión o a quien acaba de
  // entrar con el código (la marca de la pestaña lo deja en «Estás dentro» tras el refresco).
  const recienDentro = useRecienDentro(analysisId);
  // VUELVE POR GOOGLE O POR EL ENLACE DEL CORREO (20-oct-2026): el callback manda `?dentro=1` a la cuenta que acaba de
  // nacer; acá se deja la misma marca que deja el código, y el parámetro se saca de la barra. Así el banner queda en
  // «Estás dentro» con la primera selección sobre el informe, igual que por código.
  useEffect(() => {
    if (!analysisId || !isLoggedIn) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get(PARAM_RECIEN_DENTRO) !== "1") return;
    marcarRecienDentro(almacenSesion(), analysisId, correoOferta ?? "");
    url.searchParams.delete(PARAM_RECIEN_DENTRO);
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [analysisId, isLoggedIn]);
  const bannerLqs = !!analysisId && bannerRegistroVisible({ quienMira: quienMiraLqs, conSesion: isLoggedIn, recienDentro: !!recienDentro, compartido: isSharedView });
  // El pixel repite el ViewContent que mandó el servidor, con el mismo id (src/lib/meta/vista-informe.ts).
  useEffect(() => {
    if (metaVista) espejarMeta([metaVista]);
  }, [metaVista]);
  const ticketLqs = !!analysisId && ofertaPack;
  const nextLqs = analysisId ? `/analisis/${analysisId}` : "/dashboard";
  // El informe del re-análisis al precio recomendado (21-oct-2026, lib/reanalisis.ts): lo dice arriba, con el original.
  const marcaReanalisis = leerReanalisis((inputData as unknown as Record<string, unknown> | undefined)?.reanalisis);

  // Top-level pre-delivery months calculation
  const mesesPreEntregaTop = useMemo(() => {
    if (!inputData || inputData.estadoVenta === "inmediata" || !inputData.fechaEntrega) return 0;
    const [a, me] = inputData.fechaEntrega.split("-").map(Number);
    if (!a || !me) return 0;
    const now = new Date();
    const ent = new Date(a, me - 1);
    return Math.max(0, Math.round((ent.getTime() - now.getTime()) / (1000 * 60 * 60 * 24 * 30)));
  }, [inputData]);

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const fechaEntregaLabel = useMemo(() => {
    if (!inputData?.fechaEntrega) return "";
    const [a, me] = inputData.fechaEntrega.split("-").map(Number);
    const meses = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
    return `${meses[(me || 1) - 1]} ${a}`;
  }, [inputData]);

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const horizonBeforeDelivery = mesesPreEntregaTop > 0 && horizonYears * 12 <= mesesPreEntregaTop;
  const mesesParaVerFlujo = mesesPreEntregaTop + 12;
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const anosParaVerFlujo = Math.ceil(mesesParaVerFlujo / 12);

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const fmt = useCallback((n: number) => fmtMoney(n, currency, ufValue), [currency, ufValue]);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const fmtAxis = useCallback((n: number) => fmtAxisMoney(n, currency, ufValue), [currency, ufValue]);

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const flujoBreakdown = useMemo(() => {
    if (!m || !inputData) return null;
    return calcFlujoDesglose({
      arriendo: inputData.arriendo,
      dividendo: m.dividendo,
      ggcc: m.gastos,
      contribuciones: m.contribuciones,
      mantencion: m.provisionMantencionAjustada,
      vacanciaMeses: inputData.vacanciaMeses ?? 1,
      usaAdministrador: inputData.usaAdministrador,
      comisionAdministrador: inputData.comisionAdministrador,
      cuotaCreditoPie: inputData.cuotaCreditoPie,
    });
  }, [m, inputData]);

  // Auditoría 06-sep-2026: murieron acá `dynamicProjections` (calcProjections en
  // render), `calcExitForYear` y `fixedExit10`: sin consumidor desde T3, se
  // calculaban en cada render para nadie. Las proyecciones que se muestran vienen
  // del builder (results.projections / exitScenario).

  // dynamicRefi removed — refi section now calculates directly from projData


  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const radarData = results ? [
    { dimension: "Rentabilidad", value: results.desglose.rentabilidad, fullMark: 100 },
    { dimension: "Flujo Caja", value: results.desglose.flujoCaja, fullMark: 100 },
    { dimension: "Plusvalía", value: results.desglose.plusvalia, fullMark: 100 },
    { dimension: "Eficiencia", value: results.desglose.eficiencia, fullMark: 100 },
  ] : [];

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const waterfallData = useMemo(() => {
    if (!m || !inputData) return [];
    const wf = calcFlujoDesglose({
      arriendo: inputData.arriendo,
      dividendo: m.dividendo,
      ggcc: m.gastos,
      contribuciones: m.contribuciones,
      mantencion: m.provisionMantencionAjustada,
      vacanciaMeses: inputData.vacanciaMeses,
      usaAdministrador: inputData.usaAdministrador,
      comisionAdministrador: inputData.comisionAdministrador,
      cuotaCreditoPie: inputData.cuotaCreditoPie,
    });

    const egresos = [
      { name: "Div.", value: wf.dividendo },
      { name: "GGCC", value: wf.ggccVacancia },
      { name: "Cont.", value: wf.contribucionesMes },
      { name: "Mant.", value: wf.mantencion },
      { name: "Vac.", value: wf.vacanciaProrrata },
      { name: "Corr.", value: wf.corretajeProrrata },
      { name: "Rec.", value: wf.recambio },
      { name: "Gestión", value: wf.administracion },
    ].filter(e => e.value > 0).sort((a, b) => b.value - a.value);

    const steps: { name: string; delta: number }[] = [
      { name: "Arr.", delta: wf.arriendo },
      ...egresos.map(e => ({ name: e.name, delta: -e.value })),
    ];

    let running = 0;
    const items: { name: string; range: [number, number]; fill: string; isResult: boolean; delta: number; running: number }[] = [];
    for (const s of steps) {
      const newRunning = running + s.delta;
      const bottom = Math.min(running, newRunning);
      const top = Math.max(running, newRunning);
      items.push({
        name: s.name,
        range: [bottom, top],
        fill: s.delta >= 0 ? "var(--franco-bar-fill)" : "color-mix(in srgb, var(--signal-red) 80%, transparent)",
        isResult: false,
        delta: s.delta,
        running: newRunning,
      });
      running = newRunning;
    }
    // FLUJO NETO result bar: from 0 to running
    const flujo = running;
    items.push({
      name: "Neto",
      range: [Math.min(0, flujo), Math.max(0, flujo)],
      fill: flujo >= 0 ? "var(--franco-text-secondary)" : "var(--signal-red)",
      isResult: true,
      delta: flujo,
      running: flujo,
    });
    return items;
  }, [m, inputData]);

  interface CashflowRow {
    name: string;
    _x: number; // month number (0=T0, 1=M1, 12=Año 1, etc.)
    Ingreso: number;
    Dividendo: number;
    GGCC: number;
    Contribuciones: number;
    Mantencion: number;
    Vacancia: number;
    Corretaje: number;
    Recambio: number;
    Administracion: number;
    FlujoNeto: number;
    Acumulado: number;
  }

  const isMonthlyView = horizonYears <= 2;

  // Label helper for annual view X axis
  function annualCashflowLabel(month: number, preEntrega: number): string {
    if (month === 0) return "T0";
    if (preEntrega > 0 && month === preEntrega && month % 12 !== 0) return "Entrega";
    if (month % 12 === 0) return `Año ${month / 12}`;
    return `M${month}`;
  }

  const cashflowData = useMemo((): CashflowRow[] => {
    if (!m || !results || !inputData) return [];

    const totalMonths = horizonYears * 12;

    const mesesPreEntrega = inputData.estadoVenta !== "inmediata" && inputData.fechaEntrega
      ? (() => { const [a, me] = inputData.fechaEntrega!.split("-").map(Number); const now = new Date(); const ent = new Date(a, me - 1); return Math.max(0, Math.round((ent.getTime() - now.getTime()) / (1000 * 60 * 60 * 24 * 30))); })()
      : 0;

    // Always calculate month by month
    const allData: CashflowRow[] = [];
    allData.push({ name: "T0", _x: 0, Ingreso: 0, Dividendo: 0, GGCC: 0, Contribuciones: 0, Mantencion: 0, Vacancia: 0, Corretaje: 0, Recambio: 0, Administracion: 0, FlujoNeto: 0, Acumulado: 0 });

    let acumulado = 0;
    let arriendoActual = inputData.arriendo;
    let gastosActual = m.gastos;
    let contribucionesActual = m.contribuciones;
    const costGrowthDec = costGrowth / 100;

    // Misma fuente única que calcProjections (modelo-costos.ts): gate por versión,
    // antigüedad efectiva (reset post-CapEx en v3) y techo 6% sobre el arriendo del
    // depto reajustado. Antes la rama `inputData.provisionMantencion ||` mantenía
    // el valor año-1 como CONSTANTE, divergente del motor.
    const modeloCostos = resolverModeloCostos(inputData.methodologyVersion);
    const tieneCapex = modeloCostos === "v3" && (m.capexPuestaAPuntoCLP ?? 0) > 0;
    const aniosEntregaCliente = Math.ceil(mesesPreEntrega / 12);
    const ufCliente = inputData.precio > 0 ? m.precioCLP / inputData.precio : 0;
    function getMantencionForMonth(mes: number): number {
      const anioProyeccion = Math.ceil(mes / 12);
      // MISMA FUNCIÓN Y MISMA CONVENCIÓN que el motor (21-sep-2026): `t` = años operativos
      // transcurridos en los dos modelos, provisión declarada respetada, antigüedad
      // efectiva. Antes legacy usaba «año 1 ⇒ antigüedad + 1» e ignoraba la declarada.
      const t = Math.max(0, anioProyeccion - 1 - aniosEntregaCliente);
      return provisionMantencionAnio({
        declarada: inputData!.provisionMantencion,
        modelo: modeloCostos,
        antiguedadReal: inputData!.antiguedad,
        t,
        tieneCapex,
        superficieUtilM2: inputData!.superficie,
        precioCLP: m!.precioCLP,
        arriendoCLP: inputData!.arriendo * Math.pow(1 + arriendoGrowth / 100, anioProyeccion - 1),
        ufClp: ufCliente,
        factorInflacion: Math.pow(1 + costGrowthDec, anioProyeccion - 1),
      });
    }

    function buildRow(mes: number, arriendoAct: number, gastosAct: number, contribAct: number): CashflowRow {
      const mantencionMes = getMantencionForMonth(mes);
      const fd = calcFlujoDesglose({
        arriendo: arriendoAct,
        dividendo: m!.dividendo,
        ggcc: gastosAct,
        contribuciones: contribAct,
        mantencion: mantencionMes,
        vacanciaMeses: inputData!.vacanciaMeses ?? 1,
        usaAdministrador: inputData!.usaAdministrador,
        comisionAdministrador: inputData!.comisionAdministrador,
        cuotaCreditoPie: inputData!.cuotaCreditoPie,
      });
      const flujoNeto = fd.flujoNeto;
      acumulado += flujoNeto;
      return { name: `M${mes}`, _x: mes, Ingreso: Math.round(arriendoAct), Dividendo: -fd.dividendo, GGCC: -fd.ggccVacancia, Contribuciones: -fd.contribucionesMes, Mantencion: -fd.mantencion, Vacancia: -fd.vacanciaProrrata, Corretaje: -fd.corretajeProrrata, Recambio: -fd.recambio, Administracion: -fd.administracion, FlujoNeto: Math.round(flujoNeto), Acumulado: acumulado };
    }

    if (inputData.estadoVenta !== "inmediata" && mesesPreEntrega > 0) {
      for (let mes = 1; mes <= totalMonths; mes++) {
        if (mes <= mesesPreEntrega) {
          allData.push({ name: `M${mes}`, _x: mes, Ingreso: 0, Dividendo: 0, GGCC: 0, Contribuciones: 0, Mantencion: 0, Vacancia: 0, Corretaje: 0, Recambio: 0, Administracion: 0, FlujoNeto: 0, Acumulado: acumulado });
        } else {
          if (mes > mesesPreEntrega + 1 && (mes - 1) % 12 === 0) {
            arriendoActual *= (1 + arriendoGrowth / 100);
            gastosActual *= (1 + costGrowthDec);
            contribucionesActual *= (1 + costGrowthDec);
          }
          allData.push(buildRow(mes, arriendoActual, gastosActual, contribucionesActual));
        }
      }
    } else {
      for (let i = 1; i <= totalMonths; i++) {
        if (i > 1 && (i - 1) % 12 === 0) {
          arriendoActual *= (1 + arriendoGrowth / 100);
          gastosActual *= (1 + costGrowthDec);
          contribucionesActual *= (1 + costGrowthDec);
        }
        allData.push(buildRow(i, arriendoActual, gastosActual, contribucionesActual));
      }
    }

    if (isMonthlyView) return allData;

    // Annual view: aggregate 12 months per year
    const annualData: CashflowRow[] = [allData[0]]; // T0
    for (let y = 1; y <= horizonYears; y++) {
      const start = (y - 1) * 12 + 1; // month index in allData (T0 is index 0, M1 is index 1)
      const end = y * 12;
      let sumIngreso = 0, sumDividendo = 0, sumGGCC = 0, sumContribuciones = 0;
      let sumMantencion = 0, sumVacancia = 0, sumCorretaje = 0, sumRecambio = 0, sumAdministracion = 0, sumFlujoNeto = 0;
      for (let mi = start; mi <= end && mi < allData.length; mi++) {
        const row = allData[mi];
        sumIngreso += row.Ingreso;
        sumDividendo += row.Dividendo;
        sumGGCC += row.GGCC;
        sumContribuciones += row.Contribuciones;
        sumMantencion += row.Mantencion;
        sumVacancia += row.Vacancia;
        sumCorretaje += row.Corretaje;
        sumRecambio += row.Recambio;
        sumAdministracion += row.Administracion;
        sumFlujoNeto += row.FlujoNeto;
      }
      const lastMonth = Math.min(end, allData.length - 1);
      annualData.push({
        name: annualCashflowLabel(end, mesesPreEntrega),
        _x: end,
        Ingreso: Math.round(sumIngreso),
        Dividendo: Math.round(sumDividendo),
        GGCC: Math.round(sumGGCC),
        Contribuciones: Math.round(sumContribuciones),
        Mantencion: Math.round(sumMantencion),
        Vacancia: Math.round(sumVacancia),
        Corretaje: Math.round(sumCorretaje),
        Recambio: Math.round(sumRecambio),
        Administracion: Math.round(sumAdministracion),
        FlujoNeto: Math.round(sumFlujoNeto),
        Acumulado: allData[lastMonth]?.Acumulado ?? 0,
      });
    }
    return annualData;
  }, [horizonYears, isMonthlyView, results, m, inputData, arriendoGrowth, costGrowth]);

  // Egreso bar series ordered by average absolute impact (descending), filtered to non-zero
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const egresoBarSeries = useMemo(() => {
    const allSeries: { key: keyof CashflowRow; label: string; color: string }[] = [
      { key: "Dividendo", label: "Dividendo", color: "color-mix(in srgb, var(--signal-red) 85%, transparent)" },
      { key: "GGCC", label: "GGCC", color: "color-mix(in srgb, var(--signal-red) 70%, transparent)" },
      { key: "Contribuciones", label: "Contribuciones", color: "var(--franco-text-muted)" },
      { key: "Mantencion", label: "Mantención", color: "color-mix(in srgb, var(--signal-red) 60%, transparent)" },
      { key: "Vacancia", label: "Vacancia", color: "var(--franco-border)" },
      { key: "Corretaje", label: "Corretaje", color: "var(--franco-text-muted)" },
      { key: "Recambio", label: "Recambio", color: "var(--franco-border)" },
      { key: "Administracion", label: "Gestión del arriendo", color: "var(--franco-text-muted)" },
    ];
    const dataRows = cashflowData.filter(r => r._x > 0);
    if (dataRows.length === 0) return allSeries.filter(s => s.key !== "Administracion");
    return allSeries
      .map(s => {
        const avg = dataRows.reduce((sum, r) => sum + Math.abs(r[s.key] as number), 0) / dataRows.length;
        return { ...s, avg };
      })
      .filter(s => s.avg > 0)
      .sort((a, b) => b.avg - a.avg);
  }, [cashflowData]);

  // dynamicExit removed — exit section now reads directly from projData

  // T3 (02-sep-2026): murió acá `projData`, un useMemo de ~180 líneas sin
  // consumidor (eslint-disable unused) cuyas deps no incluían `ufValue` — la deuda
  // anotada en memoria. El patrimonio año a año lo dibuja el capítulo V desde
  // `buildPatrimonioSeries`, la fuente única compartida con el PDF.

  const mapQuery = inputData?.direccion
    ? `${inputData.direccion}, ${comuna || inputData?.comuna}, Chile`
    : `${comuna || inputData?.comuna}, Santiago, Chile`;
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const googleMapUrl = `https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&t=&z=14&ie=UTF8&iwloc=&output=embed`;

  // (exit/refi section reads directly from projData inline)

  // Derived strings for HeroCard top strip
  // Title: "Depto {dorm}D{baños}B / {comuna}" si hay schema completo;
  // fallback al nombre user-given si dormitorios/baños faltan (análisis legacy).
  const propiedadTitle = (inputData?.dormitorios != null && inputData?.banos != null)
    ? `Depto ${inputData.dormitorios}D${inputData.banos}B / ${comuna || ciudad || ""}`
    : nombre || `Depto / ${comuna || ciudad || ""}`;
  const propiedadSubtitle = ownerFirstName && !isSharedView
    ? `${ownerFirstName}, tu análisis en ${comuna || ciudad || "tu zona"}`
    : `Análisis en ${comuna || ciudad || "tu zona"}`;
  // Metadata 3x2 (Fase 18): Superficie/Pie/Financiamiento siempre en su unidad
  // natural (m² / % / años·%). Precio, $/M² y Arriendo respetan toggle currency.
  const arriendoCLP = Number(inputData?.arriendo) || 0;
  const plazoAnios = Number(inputData?.plazoCredito) || 25;
  const tasaPct = Number(inputData?.tasaInteres) || 4.72;
  const tasaStr = tasaPct.toLocaleString("es-CL", { maximumFractionDigits: 2 });
  const metadataItems = [
    {
      label: "SUPERFICIE",
      value: `${superficie} m²`,
      tooltip: "Superficie útil del depto en metros cuadrados.",
    },
    {
      label: "PRECIO",
      value: currency === "UF" ? fmtUF(precioUF) : fmtCLP(precioUF * ufValue),
    },
    {
      label: "$/M²",
      value: currency === "UF"
        ? `UF ${(Math.round(freePrecioM2 * 100) / 100).toLocaleString("es-CL")}/m²`
        : fmtCLP(freePrecioM2 * ufValue),
      tooltip: "Precio por metro cuadrado. Útil para comparar contra el promedio de la comuna independiente del tamaño del depto.",
    },
    {
      label: "PIE",
      value: `${inputData?.piePct ?? 20}%`,
      tooltip: "Porcentaje del precio pagado con recursos propios, sin crédito hipotecario.",
    },
    {
      label: "FINANCIAMIENTO",
      value: `${plazoAnios} años · ${tasaStr}%`,
      tooltip: "Plazo del crédito hipotecario y tasa anual de interés.",
    },
    {
      label: "ARRIENDO",
      value: arriendoCLP > 0
        ? (currency === "UF"
          ? `UF ${(Math.round((arriendoCLP / ufValue) * 100) / 100).toLocaleString("es-CL")}/mes`
          : `${fmtCLP(arriendoCLP)}/mes`)
        : "—",
      tooltip: "Arriendo mensual estimado o ajustado por el usuario.",
    },
  ];
  // Con la regla, el veredicto del informe es el nivel (el color, los títulos y Franco lo leen de acá); el puntaje queda en la segunda capa.
  const resolvedVeredicto = (portadaRegla ? VEREDICTO_DE_NIVEL[portadaRegla.nivel] : null) || readVeredicto(results) || (score >= 70 ? "COMPRAR" : score >= 45 ? "AJUSTA SUPUESTOS" : "BUSCAR OTRA");
  const ctxLqs = { analysisId: analysisId ?? "", veredicto: resolvedVeredicto, modalidad: "ltr" as const };
  // «Lo que sigue» (30-sep-2026): los chips del perfil («Para ti:»).
  const perfilLqs = perfilChipsDe(inputData, "ltr");

  const mainContent = (
    <>
      {/* «← Volver al mapa» (04-nov-2026): solo si este informe se abrió desde Explorar en esta pestaña. */}
      {!isSharedView && <VolverAlMapa analysisId={analysisId} />}
      {/* Shared view banner (logged in user viewing someone else's analysis) */}
      {isSharedView && (
        <div className="bg-[var(--franco-card)] text-[var(--franco-text)] rounded-xl p-4 px-5 mb-4 flex items-center justify-between gap-3 flex-wrap border border-[var(--franco-border)]">
          <p className="font-body text-sm">Estás viendo un análisis compartido.</p>
          <EnlaceCarga href="/analisis/nuevo-v4" className="font-body text-sm font-medium text-signal-red hover:underline shrink-0">
            Analizar mi propio depto →
          </EnlaceCarga>
        </div>
      )}
      {/* Banner: comuna fuera del Gran Santiago */}
      {(() => {
        const comunaActual = (comuna || inputData?.comuna || '').trim();
        if (comunaActual && !COMUNAS_GRAN_SANTIAGO.includes(comunaActual)) {
          return (
            <div className="rounded-xl border border-[var(--franco-warning)]/30 bg-[var(--franco-warning)]/[0.06] px-5 py-3.5 mb-4">
              <p className="font-body text-[13px] text-[var(--franco-warning)]">
                Este análisis tiene precisión limitada. Franco está optimizado para el Gran Santiago — los datos de mercado, plusvalía y metro aplican a esa zona.
              </p>
            </div>
          );
        }
        return null;
      })()}

      {/* ═══════ DETAIL SECTIONS ═══════ */}
      {results && m && (
        <>
          <MarcaSeccion seccion="hero" tipo="ltr" accessLevel={accessLevel} />
          {/* 1. AI Analysis — dashboard (hero + 2×2 + drawer) */}
          <SubjectCardGrid
            aiAnalysis={aiAnalysis}
            accessLevel={accessLevel}
            currency={currency}
            onCurrencyChange={setCurrency}
            veredicto={resolvedVeredicto}
            score={score}
            propiedadTitle={propiedadTitle}
            propiedadSubtitle={propiedadSubtitle}
            metadataItems={metadataItems}
            onInformeVisible={onInformeVisible}
            despuesDeLaCard={bannerLqs ? <BannerRegistro ctx={ctxLqs} next={nextLqs} perfil={perfilLqs} pasoInicial={recienDentro ? "dentro" : "oferta"} /> : undefined}
            trasPortada={inputData?.origenAviso && analysisId ? (
              <InformeDeAviso analysisId={analysisId} veredicto={resolvedVeredicto} supuesta={supuestaDelInforme(inputData)} esDueno={isLoggedIn && !isSharedView && !isSharedLink} invierte={invierte} publicacion={publicacion} sinPortal={sinPortal} />
            ) : marcaReanalisis ? (
              <InformeDeReanalisis reanalisis={marcaReanalisis} modalidad="ltr" />
            ) : undefined}
            reanalisisOrigen={isLoggedIn && !isSharedView && !isSharedLink && analysisId ? analysisId : null}
            results={results}
            inputData={inputData}
            valorUF={ufValue}
            analysisId={analysisId}
            comuna={comuna}
            createdAt={createdAt}
            medianaResolvedAt={medianaResolvedAt}
            alternativaComunas={alternativaComunas}
            publicacion={publicacion}
            codigoDepto={codigoDepto}
            portadaRegla={portadaRegla}
          />
        </>
      )}

    </>
  );

  // P5 Fase 24 — projectionFields dead code eliminado. Sliders huérfanos
  // (Horizonte, Plusvalía, Crecimiento arriendo/gastos) nunca se renderizaron.
  // Si se requiere exponer simulación avanzada, hacerlo en SliderSimulacion.

  // Paneles laterales eliminados (Fase 3). Capa 1+2 usan siempre valores del
  // análisis original; la simulación editable vive en el acordeón Capa 3.
  return (
    <>
      <div className="min-w-0">
        {bothPartial && (
          <div className="max-w-5xl mx-auto px-4 md:px-6 pt-4">
            <div className="flex items-start gap-3 rounded-r-lg p-4 relative"
              style={{
                borderLeft: "3px solid #C8323C",
                background: "color-mix(in srgb, #C8323C 6%, transparent)",
              }}
            >
              <div className="flex-1 min-w-0">
                <p className="font-body text-[12px] font-semibold m-0 mb-1" style={{ color: "#C8323C" }}>
                  Análisis Airbnb no se generó
                </p>
                <p className="font-body text-[13px] text-[var(--franco-text)] m-0 leading-snug">
                  {bothPartial.error} Puedes reintentarlo desde el dashboard.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBothPartial(null)}
                aria-label="Cerrar mensaje"
                className="shrink-0 inline-flex items-center justify-center w-6 h-6 rounded text-[var(--franco-text-tertiary)] hover:text-[var(--franco-text-secondary)] transition-colors"
              >
                <span className="font-body text-[16px] leading-none">×</span>
              </button>
            </div>
          </div>
        )}
        {mainContent}

        {/* CTA post-análisis welcome — banda inline al cierre del informe + popup (trigger
            IntersectionObserver + dwell). Solo cobro welcome. Hasta el 25-sep esperaba a la prosa
            (no montaba mientras el informe estaba en skeleton de generación); sin skeleton, el
            informe está completo al primer render y la banda monta con él. */}
        {showCtaWelcome && analysisId && (
          <div className="mt-8">
            <CtaWelcome analysisId={analysisId} />
          </div>
        )}

        {/* EL FINAL DEL INFORME: UNA acción (01-oct-2026, lib/cierre-informe.ts). El ticket del pack en el
            primer informe anónimo; la banda de bienvenida, arriba, cuando este informe usó el crédito de
            bienvenida; si no, la línea «Te quedan N análisis.» con «Analizar otro depto». */}
        <div className="mt-8">
          <MarcaSeccion seccion="next_cta" tipo="ltr" accessLevel={accessLevel} />
          {ticketLqs ? (
            // «Lo que sigue»: al cierre va el ticket del pack, con el correo si ya se sabe. El de la cuenta nueva (21-oct-2026)
            // cuenta desde la cuenta y sube solo la primera vez, como el anónimo: entrar con la sesión no es «volver».
            <TicketPack ctx={ctxLqs} createdAt={ticketDesde ?? createdAt} correoSesion={correoDelTicket({ recienDentro, correoConocido: correoOferta })} conSesion={isLoggedIn && !ticketDesde} recienDentro={!!recienDentro} conCuenta={isLoggedIn || !!ticketDesde} />
          ) : showCtaWelcome ? null : (
            <CierreInforme analisis={userCredits + (isLoggedIn && welcomeAvailable ? 1 : 0)} conSesion={isLoggedIn} ilimitado={ilimitado} />
          )}
        </div>
        <RegistroCompletadoSonda activa={isLoggedIn} />
        {/* «Por qué no sale» (12-oct-2026): solo con `?lqs=1`; no se mide. */}
        {analysisId && createdAt && (
          <DiagnosticoTicket motivo={motivoOferta} analysisId={analysisId} createdAt={ticketDesde ?? createdAt} conSesion={isLoggedIn && !ticketDesde} recienDentro={!!recienDentro} bannerMontado={bannerLqs} />
        )}
      </div>
    </>
  );
}
