"use client";

import { TokensShared } from "./shared/TokensShared";
import type { PortadaRegla } from "@/lib/regla-comprar/informe";
import { fechaCortaCL } from "@/lib/fecha-cl";
import { useState, useEffect, useRef, type ReactNode } from "react";
import type { AIAnalysisV2, AnalisisInput, FullAnalysisResult } from "@/lib/types";
import { MarcaSeccion, useDrawerAbierto } from "./informeTelemetry";
import { useZoneInsight } from "@/hooks/useZoneInsight";
import { ZonaLtrSection, buildZonaLtr, buildZonaLtrR2 } from "./zona/ZonaLtr";
import { HeroLTR } from "./HeroLTR";
import { ordenarHallazgosPiramide } from "@/lib/orden-hallazgos";
import { TokensHallazgos } from "./hallazgos/HallazgosAcordeon";
import { CapitulosInversion, type CapituloId } from "./CapitulosInversion";
import { SeccionInforme } from "./SeccionInforme";
import { PrincipalesHallazgos } from "./PrincipalesHallazgos";
import { lineaQueDeclara } from "@/lib/veredicto-etiqueta";
import { LosNumeros } from "./LosNumeros";
import { ModalCalculo } from "./ModalCalculo";
import { FinCapitulos } from "@/components/lo-que-sigue/FinCapitulos";
import { getCapRefComuna } from "@/lib/cap-rate-hallazgo";
import { derivarCifraClaveLtr } from "@/lib/cifra-clave";
import { buildFichaLtr } from "@/lib/ficha-depto";
import { edadDelInforme } from "@/lib/guia/edad-edificio";
import { formatDireccionDisplay } from "@/lib/format-direccion";
import { DocumentoFrame, PortadaInforme } from "./portada/PortadaInforme";
import { condicionDeInput, useComparablesCercanos } from "./portada/useComparablesCercanos";
import type { HallazgoDistanciaVeredicto, HallazgoSobreprecio } from "@/lib/types";
import { construirCardLtr } from "@/lib/card-recomendacion";
import { titularMotor } from "@/lib/titular-motor";
import type { Veredicto } from "@/lib/types";
import type { AlternativaComunas } from "@/lib/alternativa-comunas";
import type { PublicacionPortada } from "@/lib/guia/publicacion-portada";
import { FRASE_RIESGO_ENTREGA, cuotasSeVen, filaPesaCuotas, fraseCuotasPortada } from "@/lib/obra-nueva";
import { tasaDePortada } from "@/lib/guia/tasa-portada";
import { negociadoDePortada } from "@/lib/guia/precio-negociado-portada";
import { lineaCambioPortada } from "@/lib/guia/cobro-mostrado";

/**
 * Orquestador del análisis IA: Hero Verdict + Subject Card Grid 2×2 + card
 * Zona Wide Context + ReestructuracionMiniCard (opcional, financingHealth
 * Nivel 3) + drawers de detalle.
 *
 * Goal C — veredicto inmediato: el grid renderiza SIEMPRE (todo lo del motor
 * existe desde el INSERT); la prosa IA es el único slot que espera, dentro del
 * hero (ProsaGenerando / error inline con retry). El overlay LoadingEditorial
 * full-page murió de esta superficie.
 *
 * Move verbatim desde results-client.tsx LTR (Ronda 4a.3, ex-DashboardAnalysisSection).
 */
export function SubjectCardGrid({
  aiAnalysis,
  currency,
  onCurrencyChange,
  veredicto,
  score,
  propiedadTitle,
  results,
  inputData,
  valorUF,
  analysisId,
  comuna,
  createdAt,
  onInformeVisible,
  accessLevel = "free",
  medianaResolvedAt,
  despuesDeLaCard,
  trasPortada,
  alternativaComunas = null,
  reanalisisOrigen = null,
  publicacion,
  codigoDepto = null,
  portadaRegla = null,
}: {
  /** La portada con la regla de Comprar (tanda 7, láminas 20 y 20a): sin ella, la de siempre. */
  portadaRegla?: PortadaRegla | null;
  /** El enlace a la publicación para la portada (27-oct-2026, publicacion-portada.ts). Obligatoria: la lee el servidor. */
  publicacion: PublicacionPortada;
  /** El código del depto (el identificador, 11-dic-2026): solo si el informe salió de un aviso que lo tiene; un informe hecho a mano, sin él. */
  codigoDepto?: number | null;
  /** El re-análisis al precio recomendado (21-oct-2026): el id de este informe, solo para su dueño (lo usa el pop-up). */
  reanalisisOrigen?: string | null;
  /** «Lo que sigue»: lo que va después de la card de Franco (lo monta HeroLTR). */
  despuesDeLaCard?: ReactNode;
  /** Lo que va entre la portada y el hero: el origen del informe cuando salió de un aviso (30-sep-2026). */
  trasPortada?: ReactNode;
  /** Solo por el sobreprecio guardado en filas viejas (`hallazgoSobreprecio`), que es un dato y
   *  no prosa. La prosa de la IA no se lee: salió del informe el 25-sep-2026. */
  aiAnalysis: AIAnalysisV2 | null;
  currency: "CLP" | "UF";
  onCurrencyChange: (c: "CLP" | "UF") => void;
  veredicto: string;
  score: number;
  propiedadTitle: string;
  propiedadSubtitle: string;
  metadataItems: { label: string; value: string; tooltip?: string }[];
  results: FullAnalysisResult | null | undefined;
  inputData: AnalisisInput | null | undefined;
  valorUF: number;
  analysisId?: string;
  comuna?: string;
  createdAt?: string;
  /** Goal B (anclaje Goal C) — dispara UNA vez al montar el grid: el veredicto
   *  es visible desde el primer render. El caller captura `informe_visto` y
   *  persiste `informe_visible_at`. */
  onInformeVisible?: () => void;
  /** I-3 (fix FASE 1 rediseño-dictamen): viaja en `informe_seccion_vista` de las
   *  marcas `piramide`/`zona`, que hasta ahora no existían en LTR. Desde FASE 5
   *  también en `informe_hallazgo_abierto` (como `access_level`). */
  accessLevel?: string;
  /** Fecha (ISO) de la mediana comunal que muestra la zona: el `resolvedAt` del snapshot
   *  o ahora, si se resolvió viva. Viene de page.tsx. */
  medianaResolvedAt?: string;
  /** Calculada una vez en el servidor (`informe-ltr.tsx`); la usan la recomendación y «Cómo lo pagas». */
  alternativaComunas?: AlternativaComunas | null;
}) {
  // Solo telemetría: «zona» mientras el modal de comparables está abierto (lo abre la sección).
  const [activeDrawer, setActiveDrawer] = useState<string | null>(null);
  const [calculoAbierto, setCalculoAbierto] = useState(false);
  // «CÓMO SE CALCULA» POR ENLACE (27-sep-2026): /metodologia enlaza a `/demo?calculo=1`, que lo
  // abre al llegar. Sin el parámetro, nada cambia.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("calculo") === "1") setCalculoAbierto(true);
  }, []);
  // T3: apertura de un capítulo pedida desde «↓ Ver detalle» o desde la portada.
  const [capituloAbrir, setCapituloAbrir] = useState<{ id: CapituloId; nonce: number } | null>(null);

  // Orden único de la pirámide — se calcula UNA vez acá y alimenta la secuencia
  // de drawers y el resolver de telemetría (mismo array que renderiza).
  const hallazgosOrdenados = ordenarHallazgosPiramide(results, aiAnalysis);

  // I-3: apertura de drawer (todas las cards entran por acá). El resolver emite
  // en paralelo `informe_hallazgo_abierto {n, id_hallazgo}` cuando el drawer
  // corresponde a un hallazgo de la pirámide (línea base pre-rediseño).
  // T5: el único drawer que abre la página LTR es "La zona"; los hallazgos viven en
  // los capítulos (T3), así que el drawer ya no corresponde a una card de la pirámide.
  useDrawerAbierto(activeDrawer, "ltr", () => null, { veredicto, accessLevel });


  // Preload zone-insight at dashboard mount (non-blocking).
  // Only fires if we have an analysisId and the analysis has coords (checked server-side).
  const { data: zoneInsight, loading: zoneLoading } = useZoneInsight(analysisId, !!analysisId);

  // Coords for the map — derived from input_data (same source the endpoint uses).
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const inputAny = inputData as any;
  const zoneCenter =
    typeof inputAny?.lat === "number" && typeof inputAny?.lng === "number"
      ? { lat: inputAny.lat as number, lng: inputAny.lng as number }
      : typeof inputAny?.zonaRadio?.lat === "number" && typeof inputAny?.zonaRadio?.lng === "number"
        ? { lat: inputAny.zonaRadio.lat as number, lng: inputAny.zonaRadio.lng as number }
        : null;

  // LA IA SALIÓ DEL INFORME (25-sep-2026, decisión de Fabrizio). La página no espera a la
  // prosa: sin bloque de espera, sin siluetas, sin «materializar» nada cuando llega. Todo lo
  // que se ve sale del motor y está al primer render. Los fondos quedan en la alternancia del
  // camino sin sección «hero» propia (portada → hallazgos → recomendación → números →
  // inversión → zona), que es la que ya tenían las filas de dos bloques.
  const tonoNumeros = "paper";
  const tonoInversion = "paper2";
  const tonoZona = "paper";

  // Goal B (anclaje movido por Goal C) — "veredicto visible" = mount del grid:
  // con el overlay muerto, el veredicto se ve desde el primer render. Ref y no
  // estado: notificar no re-renderiza; una sola notificación por mount.
  const informeVisibleNotificado = useRef(false);
  useEffect(() => {
    if (!informeVisibleNotificado.current) {
      informeVisibleNotificado.current = true;
      onInformeVisible?.();
    }
  }, [onInformeVisible]);

  // ═══ T3 (contrato CONGELADO): La inversión son cinco capítulos ═══
  // Murió acá el acordeón de hallazgos con sus cuerpos de drawer inline, la
  // simulación con sus sliders y el análisis a 10 años de la IA. Los hallazgos
  // siguen siendo datos deterministas del motor; los capítulos los leen directo.
  const ctxDrawer = results && inputData ? { results, inputData } : null;

  // ═══ PORTADA (FASE 3 rediseño Dictamen — mockups v8/v9) ═══
  // Los datos se arman acá (motor + input). EL TITULAR LO ESCRIBE EL MOTOR (25-sep-2026): reproduce
  // la card «La recomendación de Franco», construida con la MISMA función que usa `HeroLTR`, así
  // que no pueden decir cosas distintas. Vale para todas las filas, viejas y anónimas incluidas.
  const direccionPortada = formatDireccionDisplay(inputData?.direccion);
  const comunaPortada = comuna || inputData?.comuna || "";
  const titularPortada = titularMotor({
    veredicto: veredicto as Veredicto,
    modalidad: "ltr",
    card: construirCardLtr({ veredicto: veredicto as Veredicto, results, inputData, currency, valorUF }),
  }).titular;
  const distanciaPortada =
    ((results?.hallazgos as { id: string }[] | undefined)?.find((h) => h.id === "distancia_veredicto") as
      | HallazgoDistanciaVeredicto
      | undefined) ?? null;
  const cifraPortada =
    results?.metrics && inputData
      ? derivarCifraClaveLtr({
          veredicto,
          flujoNetoMensual: (results.metrics as { flujoNetoMensual?: number }).flujoNetoMensual ?? NaN,
          distancia: distanciaPortada,
          ufValue: valorUF,
        })
      : null;
  // El pie en cuotas (02-oct-2026), con el mismo peso que el flujo en la portada y como fila de «Esto es lo que pesa».
  const pieEnCuotas = cuotasSeVen(results?.metrics?.pieEnCuotas) ? results!.metrics!.pieEnCuotas! : null;
  const moneyCuotas = (n: number) =>
    currency === "UF" ? `UF ${Math.round(n / (valorUF || 1)).toLocaleString("es-CL")}` : `$${Math.round(n).toLocaleString("es-CL")}`;
  const cuotasPortada = pieEnCuotas ? fraseCuotasPortada(pieEnCuotas, moneyCuotas) : null;
  const filaCuotas = pieEnCuotas ? { ...filaPesaCuotas(pieEnCuotas), kpi: moneyCuotas(pieEnCuotas.montoCuotaCLP) } : null;
  const sobreprecioPortada =
    ((results?.metrics as { hallazgoSobreprecio?: HallazgoSobreprecio | null } | undefined)?.hallazgoSobreprecio ??
      aiAnalysis?.hallazgoSobreprecio) || null;
  // Una sola construcción: la sección de siempre y la del contrato §8 leen la MISMA
  // base, así no pueden divergir mientras las dos existan.
  const zonaLtr = buildZonaLtr({
    stats: zoneInsight?.stats,
    sobre: sobreprecioPortada,
    medianaResolvedAt,
    arriendoUsuarioCLP: Number(inputData?.arriendo) || 0,
    comuna: comunaPortada || "",
  });
  const fichaPortada = inputData
    ? buildFichaLtr({
        input: inputData,
        results,
        medianaUfM2: sobreprecioPortada?.valor.medianaComunaUfM2 ?? null,
        universoMediana: sobreprecioPortada?.valor.universo ?? null,
        nMediana: sobreprecioPortada?.valor.n ?? null,
        desviacionMediana: sobreprecioPortada?.valor.desviacionPct ?? null,
        direccion: direccionPortada,
        comuna: comunaPortada,
        ufValue: valorUF,
        moneda: currency,
        edad: edadDelInforme(inputData),
      })
    : null;
  // Coords para el mapa de portada (misma fuente que zoneCenter, ya derivada arriba).
  const compCercanos = useComparablesCercanos({
    comuna: comunaPortada,
    superficie: Number(inputData?.superficie) || 0,
    dormitorios: inputData?.dormitorios,
    lat: zoneCenter?.lat ?? null,
    lng: zoneCenter?.lng ?? null,
    condicion: condicionDeInput(inputData as Record<string, unknown> | null),
  });
  const fechaCorta = (() => {
    return fechaCortaCL(createdAt);
  })();
  // Referencia BRUTA del cap rate: la del hallazgo (motor) o, sin hallazgo, la del último peldaño.
  const capRefInfo = (() => {
    const h = results?.metrics?.hallazgoCapRate;
    if (h?.valor && typeof h.valor.capRefPct === "number") return { pct: h.valor.capRefPct, nivel: h.valor.nivel };
    const ref = getCapRefComuna(comunaPortada);
    return { pct: ref.pct, nivel: ref.nivel };
  })();
  // «↓ Ver detalle» abre el capítulo donde vive el desarrollo del hallazgo (el
  // acordeón lo ancla arriba). Sin capítulo mapeado, cae a la sección entera.
  const abrirCapitulo = (id: CapituloId) => setCapituloAbrir({ id, nonce: Date.now() });

  return (
    <div id="informe-pro-section" className="mb-8">
      <DocumentoFrame secciones veredicto={veredicto}>
      {/* CSS del acordeón + vocabulario + modal, montado siempre: el modal de la
          posición y el de cálculo lo necesitan también mientras la prosa carga. */}
      <TokensHallazgos />
      <TokensShared />
      {/* ═══ 1 · PORTADA (paper) ═══ */}
      {/* Contrato §2: la caja va ACÁ. El «hero» de §3 —eyebrow, botón, score,
          titular, cifra— es esta sección, no la que el código llama «hero», que es
          la prosa y la recomendación. En 4a se la puse a la otra leyendo el nombre. */}
      <SeccionInforme id="portada" tono="paper" caja>
      {fichaPortada && (
        <PortadaInforme
          veredicto={veredicto}
          score={score}
          direccion={direccionPortada}
          comuna={comunaPortada}
          modalidadLabel="Renta larga"
          fecha={fechaCorta}
          titular={titularPortada}
          cifra={cifraPortada}
          cuotas={cuotasPortada}
          ficha={fichaPortada}
          publicacion={publicacion}
          codigo={codigoDepto}
          regla={portadaRegla}
          tasaElegida={tasaDePortada(inputData)}
          precioNegociado={negociadoDePortada(inputData)}
          lineaCambio={lineaCambioPortada(inputData)}
          currency={currency}
          onCurrencyChange={onCurrencyChange}
          mapa={
            zoneCenter
              ? {
                  lat: zoneCenter.lat,
                  lng: zoneCenter.lng,
                  comparables: compCercanos.comparables,
                  contexto: compCercanos.contexto,
                  radioM: compCercanos.radioM,
                  label: direccionPortada || comunaPortada,
                }
              : null
          }
        />
      )}
      </SeccionInforme>
      {/* Obra nueva con entrega futura (02-oct-2026): la espera ya no resta puntaje; el informe lo dice en una
          línea, sin escenarios. La condición la emite el motor (`metrics.preEntrega`). */}
      {results?.metrics?.preEntrega && (
        <SeccionInforme id="riesgo-entrega" tono="paper">
          <p data-obra-nueva="riesgo-entrega" style={{ margin: 0, font: "500 15px/1.5 var(--font-ui), Inter, system-ui, sans-serif", color: "var(--doc-tx)" }}>
            {FRASE_RIESGO_ENTREGA}
          </p>
        </SeccionInforme>
      )}
      {trasPortada && (
        <SeccionInforme id="origen-aviso" tono="paper">
          {trasPortada}
        </SeccionInforme>
      )}
      {/* ═══ 2 · HERO · HALLAZGOS · RECOMENDACIÓN ═══ */}
      {/* EL ORDEN DEL CONTRATO §2: hero → hallazgos → recomendación. Las tres secciones
          las emite `HeroLTR`, no este grid: la recomendación se arma con nueve derivadas
          que se calculan ahí dentro, así que sacarla del subárbol pedía moverlas a todas.
          El grid sigue decidiendo QUÉ va en el medio: le pasa la sección de hallazgos ya
          armada. */}
      {/* CON LA REGLA DE COMPRAR (tanda 7, láminas 20 y 20a): la portada ya dice el nivel, lo que pesa y la segunda capa; la
          recomendación del motor (su veredicto por puntaje, «al precio pedido») no se dibuja. Lo que va después de la card sí. */}
      {portadaRegla ? despuesDeLaCard : (
      <HeroLTR
        accessLevel={accessLevel}
        despuesDeLaCard={despuesDeLaCard}
        reanalisisOrigen={reanalisisOrigen}
        hallazgos={
          // Con la regla (tanda 7), «Esto es lo que pesa» vive en la portada, con sus tres filas: los hallazgos del motor no se repiten.
          !portadaRegla && hallazgosOrdenados.length > 0 ? (
            <SeccionInforme
              id="principales-hallazgos"
              tono="paper"
              titulo={lineaQueDeclara(veredicto)}
            >
              <MarcaSeccion seccion="hallazgos" tipo="ltr" accessLevel={accessLevel} />
              <PrincipalesHallazgos hallazgos={hallazgosOrdenados} currency={currency} valorUF={valorUF} cuotas={filaCuotas} />
            </SeccionInforme>
          ) : undefined
        }
        currency={currency}
        onCurrencyChange={onCurrencyChange}
        veredicto={veredicto}
        score={score}
        propiedadTitle={propiedadTitle}
        inputData={inputData}
        results={results}
        comuna={comuna}
        valorUF={valorUF}
        createdAt={createdAt}
        alternativaComunas={alternativaComunas}
      />
      )}
      {/* ZONA 2 AL PRIMER RENDER (25-sep-2026): ya no hay bloque de espera que la reemplace
          mientras la prosa viene en camino. Los números, la inversión y la zona son del motor. */}
      <>
          {/* ═══ 4 · LOS NÚMEROS (paper2) — seis cifras + modal de cálculo ═══ */}
          {results?.metrics && inputData && (
            <SeccionInforme
              id="los-numeros"
              tono={tonoNumeros}
              /* Contrato §10: los tres títulos fijados. */
              titulo="Las cifras que tienes que ver"
            >
              <MarcaSeccion seccion="numeros" tipo="ltr" accessLevel={accessLevel} />
              <LosNumeros
                metrics={results.metrics}
                results={results}
                capRefPct={capRefInfo.pct}
                capRefNivel={capRefInfo.nivel}
                currency={currency}
                valorUF={valorUF}
                onCalculo={() => setCalculoAbierto(true)}
                regla={portadaRegla?.interior ?? null}
              />
              <ModalCalculo
                abierto={calculoAbierto}
                onClose={() => setCalculoAbierto(false)}
                metrics={results.metrics}
                results={results}
                inputData={inputData}
                valorUF={valorUF}
                currency={currency}
                sinTir={!!portadaRegla?.interior.tabla}
                escenario={portadaRegla?.interior.tabla ? portadaRegla.interior.escenario : null}
                onVerResultado={() => {
                  setCalculoAbierto(false);
                  abrirCapitulo("resultado");
                }}
              />
            </SeccionInforme>
          )}
          {/* ═══ 5 · LA INVERSIÓN (paper) — T3: los cinco capítulos del CONGELADO ═══ */}
          <SeccionInforme
            id="la-inversion"
            tono={tonoInversion}
            titulo="Detalle de la inversión"
          >
          <MarcaSeccion seccion="piramide" tipo="ltr" accessLevel={accessLevel} />
          {ctxDrawer && (
            <CapitulosInversion
              results={ctxDrawer.results}
              inputData={ctxDrawer.inputData}
              currency={currency}
              valorUF={valorUF}
              comuna={comunaPortada || "la comuna"}
              createdAt={createdAt}
              veredicto={veredicto}
              accessLevel={accessLevel}
              abrir={capituloAbrir}
              alternativaComunas={alternativaComunas}
              regla={portadaRegla?.interior ?? null}
            />
          )}
          </SeccionInforme>
          <FinCapitulos />
          {/* ═══ 6 · LA ZONA (paper2) ═══ */}
          {analysisId && (
            <SeccionInforme
              id="la-zona"
              tono={tonoZona}
              // La comuna vivía en el ksub; al morir el ksub sube al título, que es el
              // único lugar donde el nombre de la comuna aparece en esta sección.
              titulo={`Ubicación${comunaPortada ? ` · ${comunaPortada}` : ""}`}
            >
              <MarcaSeccion seccion="zona" tipo="ltr" accessLevel={accessLevel} />
              <ZonaLtrSection
                data={zoneInsight}
                loading={zoneLoading}
                currency={currency}
                valorUF={valorUF}
                inputData={inputData}
                comuna={comunaPortada || comuna || ""}
                direccion={direccionPortada || undefined}
                zoneCenter={zoneCenter}
                onAbiertoChange={(a) => setActiveDrawer(a ? "zona" : null)}
                escenario={portadaRegla?.interior.zona ?? null}
                zonaR2={buildZonaLtrR2({
                  base: zonaLtr,
                  inputData,
                  arriendoUsuarioCLP: Number(inputData?.arriendo) || 0,
                  precioUF: Number(inputData?.precio) || 0,
                  superficie: Number(inputData?.superficie) || 0,
                })}
              />
            </SeccionInforme>
          )}
      </>
      </DocumentoFrame>

    </div>
  );
}
