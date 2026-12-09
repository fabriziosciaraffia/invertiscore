import { normalizarResultsStrPersistidos } from "@/lib/analysis/normalizar-results-str";
import { loadAirbnbEstimateCrudo } from "@/lib/airbnb/get-estimate";
import { buildZonaStr } from "@/lib/zona-str";
import { fechaProsaVigente } from "@/lib/pipeline-timing";
import { redirect } from "next/navigation";
import { esDemo } from "@/lib/demo";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { getUFValue } from "@/lib/uf";
import { getUserAccessLevel } from "@/lib/access";
import { simularStrDesdePersistido } from "@/lib/analysis/simular-str";
import type { Veredicto } from "@/lib/types";
import { getAvailableCredits } from "@/lib/credits-grant";
import { isAdminUser } from "@/lib/admin";
import { STRResultsClient } from "./results-client";
import type { ShortTermResult } from "@/lib/engines/short-term-engine";
import { recomputeShortTermForLegacy } from "@/lib/analysis/recompute-short-term-for-legacy";
import { prefetchMercadoStr } from "@/lib/api-helpers/analisis-pipeline";
import { conOcupacionRealizadaDelCache } from "@/lib/airbnb/ocupacion-realizada-cache";
import type { StrRefZonaSnapshot } from "@/lib/strref-zona";
import { sha256Hex, tokenAnonDelRequest } from "@/lib/api-helpers/anon-cap";
import { esNavegadorDeOrigen } from "@/lib/navegador-origen";
import { quienMiraElInforme } from "@/lib/lo-que-sigue/oferta-informe";
import { emitirVistaInforme } from "@/lib/meta/vista-informe";
import { leerOfertaPack } from "@/lib/lo-que-sigue/oferta-informe-servidor";
import { avisoDelInforme, publicacionDelInforme, sinEnlaceDelInforme } from "@/lib/guia/publicacion-portada";
import { revisionDelInforme } from "@/lib/franco-conversa/depto/revision-compra-servidor";
import { sinEnlaceAlPortal } from "@/lib/invierte-v2/portal-servidor";
import { invierteDelInforme } from "@/lib/invierte/invierte-servidor";
import { conFlujoV2 } from "@/lib/invierte-v2/informe";
import { informeBloqueado, rutaPagoBloqueado } from "@/lib/informe-bloqueado";
import { InformeBloqueado } from "@/components/analysis/InformeBloqueado";
import { etiquetaAnalisis } from "@/lib/format-direccion";

/**
 * EL INFORME STR, fuera de la ruta (25-sep-2026). Espejo de `InformeLtr`: lo dibujan
 * `/analisis/renta-corta/[id]` y el demo público (`/demo/renta-corta`), recalculado por el motor.
 * `demo` solo quita la barra del informe (la ruta del demo pone la suya con el selector); el
 * acceso completo de las filas del demo sale del id (`esDemo`), también por su URL.
 */
export async function InformeStr({ id, demo = false }: { id: string; demo?: boolean }) {
  // El PDF ya no usa esta página en modo print: navega a la vista documento
  // dedicada /analisis/renta-corta/[id]/documento (server-rendered). Esta ruta
  // es siempre la vista interactiva completa.

  // EL DEMO GUARDADO (29-sep-2026). El demo no depende de quién lo mira: se lee con el cliente de
  // servicio, sin cookies y sin sesión, y así la ruta del demo no es dinámica por visita. Next la
  // genera en el build y la regenera una vez al día (`revalidate` de la página). Sigue siendo el
  // motor, no un resultado escrito a mano: solo deja de correr por cada visitante. `esDemo` además
  // de la prop: el cliente de servicio solo lee las dos filas públicas.
  const modoDemo = demo && esDemo(id);
  const supabase = modoDemo ? createServiceClient() : createClient();
  // La fila, con la llave de servicio (04-nov-2026): ver informe-ltr.tsx. El dueño lo dice la sesión.
  const informes = createServiceClient();

  const [user, ufValue] = await Promise.all([
    modoDemo ? Promise.resolve(null) : supabase.auth.getUser().then((r) => r.data.user),
    getUFValue(),
  ]);

  const { data } = await informes
    .from("analisis")
    .select("*")
    .eq("id", id)
    .single();

  if (!data) {
    redirect(user ? "/dashboard" : "/");
  }

  // EL INFORME BLOQUEADO (04-nov-2026, lib/informe-bloqueado.ts): pendiente de pago, solo la portada bloqueada, antes de
  // recalcular o generar nada. En AMBAS se paga desde la fila de renta larga, con esta como acompañante.
  if (informeBloqueado(data as { pending_payment?: boolean | null }, isAdminUser(user?.email))) {
    const fila = data as { id: string; user_id?: string | null; nombre?: string | null; comuna?: string | null; ambas_role?: string | null; ambas_group_id?: string | null };
    let pagoDesde = { analysisId: fila.id, companionStrId: null as string | null };
    if (fila.ambas_role === "str" && fila.ambas_group_id) {
      const { data: hermano } = await informes.from("analisis").select("id").eq("ambas_group_id", fila.ambas_group_id).eq("ambas_role", "ltr").maybeSingle();
      if (hermano?.id) pagoDesde = { analysisId: hermano.id as string, companionStrId: fila.id };
    }
    return (
      <InformeBloqueado
        titulo={etiquetaAnalisis(fila.nombre, fila.comuna)}
        esDueno={!!user && user.id === fila.user_id}
        rutaPago={rutaPagoBloqueado(pagoDesde)}
        sesion={user ? { email: user.email ?? "" } : null}
      />
    );
  }

  // La demanda de la zona del score (factibilidad): las filas anteriores a que se guardara la leen
  // del caché de AirROI; nada se escribe en la base (23-sep-2026).
  const persistedResults = await conOcupacionRealizadaDelCache(
    data.input_data as Record<string, unknown> | null,
    normalizarResultsStrPersistidos(data.results as (ShortTermResult & { tipoAnalisis?: string }) | null),
  );

  // Commit E.1 · 2026-05-13 — guard simétrico LTR↔STR.
  // Antes solo se chequeaba results.tipoAnalisis (jsonb). Ahora se valida
  // PRIMERO la columna SQL `tipo_analisis` (más confiable) y luego el flag
  // jsonb para back-compat con análisis pre-migration 20260510.
  const tipoCol = (data as Record<string, unknown>).tipo_analisis;
  if (tipoCol === "long-term" || (tipoCol == null && persistedResults?.tipoAnalisis !== "short-term")) {
    redirect(`/analisis/${id}`);
  }

  // Salvavidas: si quedamos en la rama STR pero `results` es null (registro
  // corrupto), mandamos al dashboard antes de pasar null al client component.
  if (!persistedResults) {
    redirect(user ? "/dashboard" : "/");
  }

  // Recompute-on-load (espejo LTR, rama comparabilidad-motores). El motor STR
  // evolucionó (patrimonio sin flujo, equity/multiplicador homologados, inflación);
  // recomputamos desde input_data + airbnbRaw congelado para que las filas persistidas
  // reflejen la verdad actual SIN escribir la DB. UF y fecha CONGELADAS a la creación
  // (precioCompra/precioCompraUF + created_at) → idempotente. Si falta airbnbRaw (legacy
  // irreconstruible), `recompute` es null y caemos al persistido tal cual.
  const inputDataStr = data.input_data as Record<string, unknown> | null;
  const precioCompraUF = Number(inputDataStr?.precioCompraUF) || 0;
  const precioCompraCLP = Number(inputDataStr?.precioCompra) || 0;
  const ufFrozen = precioCompraUF > 0 ? precioCompraCLP / precioCompraUF : ufValue;
  const asOfFrozen = new Date(data.created_at ?? new Date().toISOString());
  const medianaStr = inputDataStr
    ? await prefetchMercadoStr(
        supabase,
        {
          comuna: (inputDataStr.comuna as string) ?? "",
          superficie: Number(inputDataStr.superficieUtil) || 0,
          dormitorios: Number(inputDataStr.dormitorios) || 0,
          esNuevo: inputDataStr.tipoPropiedad === "nuevo",
          antiguedad: typeof inputDataStr.antiguedad === "number" ? inputDataStr.antiguedad : undefined,
        },
        ufFrozen,
        ((data as Record<string, unknown>).strref_zona_snapshot as StrRefZonaSnapshot | null | undefined) ?? null,
      )
    : { mediana: null, n: 0 };
  const recomputed = recomputeShortTermForLegacy(
    inputDataStr,
    persistedResults,
    ufFrozen,
    asOfFrozen,
    medianaStr,
  );
  const results = (recomputed ?? persistedResults) as ShortTermResult & { tipoAnalisis?: string };

  // Access level determination (same pattern as LTR)
  const isAdmin = isAdminUser(user?.email);
  const isLoggedIn = !!user;
  const isOwner = user?.id === data.user_id && data.user_id !== null;
  const isSharedView = isLoggedIn && !isOwner && !isAdmin;
  // Anónimo-DUEÑO (cap F2-2): espejo de /analisis/[id] — cookie httpOnly de
  // este navegador calza con el hash de la fila sin dueño.
  const anonToken = !isLoggedIn && !modoDemo ? tokenAnonDelRequest() : null;
  const anonHash = (data as Record<string, unknown>).anon_claim_token_hash as string | null | undefined;
  const isAnonOwner =
    !isLoggedIn && data.user_id === null && !!anonToken && !!anonHash &&
    sha256Hex(anonToken) === anonHash;
  // EL NAVEGADOR DE ORIGEN (02-oct-2026): espejo de /analisis/[id]. Fila con dueño, sin sesión, y la
  // cookie de este navegador calza con `anon_origen_hash`: su informe, completo y como suyo.
  const isOrigenNavegador = !modoDemo && esNavegadorDeOrigen({
    conSesion: isLoggedIn,
    duenoId: data.user_id,
    origenHash: (data as Record<string, unknown>).anon_origen_hash as string | null | undefined,
    tokenCookie: anonToken,
  });
  const isPremium = isAdmin || esDemo(data.id) || !!data.is_premium;

  // «LO QUE SIGUE» · LA OFERTA ES DEL INFORME (08-oct-2026): espejo de /analisis/[id].
  const quienMira = esDemo(data.id) || modoDemo ? null : quienMiraElInforme({ isAnonOwner, isOrigenNavegador, isOwner });
  const ofertaLqs = await leerOfertaPack(createServiceClient(), {
    analysisId: data.id,
    fila: data as { anon_claim_token_hash?: string | null; anon_origen_hash?: string | null },
    quienMira,
    esDemo: esDemo(data.id) || modoDemo,
    correoSesion: user?.email ?? null,
    duenoId: data.user_id ?? null,
    // El ticket de la cuenta nueva (21-oct-2026): espejo de /analisis/[id].
    cuenta: isOwner && user ? { creadaAt: user.created_at ?? null, informeCreadoAt: (data.created_at as string | null) ?? null, ambasGroupId: ((data as Record<string, unknown>).ambas_group_id as string | null | undefined) ?? null } : null,
  });

  const userTier = user ? await getUserAccessLevel(user.id) : "guest";

  let userCredits = 0;
  let welcomeAvailable = true;
  // Solo el Ilimitado (o el admin) analiza sin descontar (14-oct-2026): el pie no le pone precio.
  let ilimitado = isAdmin;
  if (user) {
    // SALDO real = ledger + legacy vía getAvailableCredits (mismo fix que
    // /analisis/[id], /cuenta, /perfil). welcome sale del contador.
    const { data: credits } = await supabase
      .from("user_credits")
      .select("welcome_credit_used, is_unlimited")
      .eq("user_id", user.id)
      .single();
    welcomeAvailable = !(credits?.welcome_credit_used ?? false);
    ilimitado = ilimitado || credits?.is_unlimited === true;
    userCredits = await getAvailableCredits(user.id, supabase);
  }

  let accessLevel: "guest" | "free" | "premium" | "subscriber";
  if (isAdmin) {
    accessLevel = "subscriber";
  } else if (esDemo(data.id)) {
    // El demo público: completo para cualquiera, también por su URL (`src/lib/demo.ts`).
    accessLevel = "premium";
  } else if (isAnonOwner) {
    // Anónimo-dueño: informe completo (el cap entrega el análisis entero).
    accessLevel = "premium";
  } else if (isOrigenNavegador) {
    // Su informe, en su navegador: el mismo nivel que tenía antes del claim.
    accessLevel = "premium";
  } else if (!isLoggedIn) {
    accessLevel = "guest";
  } else if (userTier === "subscriber") {
    accessLevel = "subscriber";
  } else if (isSharedView) {
    accessLevel = data.is_premium ? "premium" : "free";
  } else {
    accessLevel = isPremium ? "premium" : "free";
  }

  // Subordinación AMBAS (migración 20260715): si esta fila STR es hijo de un
  // par, resolvemos el hermano LTR por group_id para el link al comparativo y
  // ocultar el share propio. Hermano ausente (huérfano) → análisis suelto.
  let subordinatedHref: string | null = null;
  const strRole = (data as Record<string, unknown>).ambas_role as string | null | undefined;
  const strGroupId = (data as Record<string, unknown>).ambas_group_id as string | null | undefined;
  if (strRole === "str" && strGroupId) {
    const { data: sibling } = await informes
      .from("analisis")
      .select("id")
      .eq("ambas_group_id", strGroupId)
      .eq("ambas_role", "ltr")
      .maybeSingle();
    if (sibling?.id) {
      subordinatedHref = `/analisis/comparativa?ltr=${sibling.id}&str=${data.id}`;
    }
  }

  // Fase D — hijo STR BLOQUEADO de un par AMBAS: espejo de LTR. El resumen vive
  // como MODAL sobre el comparativo; el acceso directo por URL a un hijo bloqueado
  // redirige al comparativo con el modal abierto (?ver=str). Íntegro (unlocked /
  // subscriber) y standalone → página completa. El PDF ya no pasa por acá.
  const isUnlocked = !!(data as Record<string, unknown>).ambas_unlocked_at;
  const isSubordinated = !!subordinatedHref;
  const childBlocked =
    isSubordinated &&
    accessLevel !== "subscriber" &&
    (isOwner ? !isUnlocked : true);
  if (childBlocked && subordinatedHref) {
    redirect(`${subordinatedHref}&ver=str`);
  }

  // CTA post-análisis welcome: espejo del gate LTR — columna charge_mode
  // escrita al crear (opción B; históricos NULL → false). Solo dueño.
  const showCtaWelcome =
    isOwner &&
    (data as Record<string, unknown>).charge_mode === "welcome";
  // ⛔ ACÁ VIVIÓ EL RECOMPUTE DE `nivelesPlazo` (17→21-sep-2026), la cañería de la escalera del
  // pie reusada para la línea del plazo. La línea salió de «Cómo lo pagas» el 21-sep y va al
  // pop-up de la recomendación (cola-popup-interes-total-del-credito): hasta que se monte
  // ahí, no hay consumidor y no se calcula. `simularPlazoStr` sigue en su módulo.

  // SIMULACIONES DEL CONGELADO (T0 · 04-sep-2026): fronteras de los diales y las dos
  // matrices, en el server por la misma razón que la escalera. Nada se bisecciona en el
  // render; T1 las consume.
  const simulacionStr = (() => {
    const raw = data.input_data as Record<string, unknown> | null;
    const uf = Number(raw?.ufCongelada) || ufFrozen;
    if (!raw || !data.created_at || !(uf > 0)) return null;
    try {
      // Con el veredicto que muestra el informe (el recompute aplica «Ajustar sin camino»): las
      // matrices y las fronteras se leen contra ESE, no contra el del score (27-sep-2026).
      const veredictoInforme = ((results as { francoScore?: { veredicto?: string } }).francoScore?.veredicto ?? results.veredicto) as Veredicto | undefined;
      return simularStrDesdePersistido(raw, results as unknown as { airbnbRaw?: unknown }, uf, new Date(data.created_at), medianaStr, veredictoInforme);
    } catch {
      return null;
    }
  })();

  // LA ZONA (T2 · 05-sep-2026): tarifa, ocupación y contra quién te comparan, con
  // procedencia, calculadas ACÁ. Los 25 avisos parecidos viven en `airbnb_estimates`
  // (raw_response.comparable_listings) y se buscan por la misma llave de caché que usó
  // el estimate; sin fila, la celda dice "sin datos suficientes". Cero llamadas al modelo.
  const zonaStr = await (async () => {
    const raw = data.input_data as Record<string, unknown> | null;
    if (!raw) return null;
    try {
      // Cliente admin adentro del loader (RLS sin políticas en airbnb_estimates), acotado por cache_key.
      const estimate = await loadAirbnbEstimateCrudo({
        direccion: String(raw.direccion ?? ""),
        comuna: String(raw.comuna ?? data.comuna ?? ""),
        dormitorios: Number(raw.dormitorios) || 0,
        banos: Number(raw.banos) || 0,
        huespedes: Number(raw.capacidadHuespedes) || 2,
      });
      return buildZonaStr({ results: results as unknown as ShortTermResult, inputData: raw, comuna: String(data.comuna ?? ""), estimate, createdAt: String(data.created_at) });
    } catch {
      return null;
    }
  })();

  // ViewContent (15-oct-2026, medición para la campaña): el dueño ve su informe (src/lib/meta/vista-informe.ts).
  const veredictoVista = ((results as { francoScore?: { veredicto?: string } } | null)?.francoScore?.veredicto ?? (results as { veredicto?: string } | null)?.veredicto ?? null) as string | null;
  const metaVista = quienMira
    ? await emitirVistaInforme({ analysisId: data.id, userId: data.user_id ?? null, email: isOwner ? user?.email ?? null : null, veredicto: veredictoVista, comuna: data.comuna ?? null, modalidad: "str", ruta: `/analisis/renta-corta/${data.id}` })
    : null;

  // El enlace a la publicación en la portada (27-oct-2026, publicacion-portada.ts): todo informe que salió de un aviso.
  const publicacionAviso = await publicacionDelInforme(createServiceClient(), data.input_data);
  // «Pronto: Invierte con Franco» (11-nov-2026): solo al dueño, con el veredicto que muestra el informe.
  const invierte = isOwner && !esDemo(data.id) && !modoDemo && veredictoVista
    ? await conFlujoV2(await invierteDelInforme(createServiceClient(), { inputData: data.input_data, analysisId: data.id, veredicto: veredictoVista, score: (data.score as number | null) ?? null, userId: user?.id ?? null }), user ?? null)
    : null;
  // Quien mira firmó la orden de Invierte con Franco (19-nov-2026): ningún enlace al portal (portal-servidor.ts).
  // H (08-dic-2026): un informe comprado sin el enlace tampoco lo manda por correo (publicacion-portada.ts › sinEnlaceDelInforme).
  const sinPortal = sinEnlaceDelInforme(data.input_data) || await sinEnlaceAlPortal(createServiceClient(), user?.id);
  const publicacion = sinPortal ? null : invierte && publicacionAviso ? { ...publicacionAviso, enFranja: true } : publicacionAviso;
  // LAS FOTOS Y LA REVISIÓN DEL DEPTO (decisión de Fabrizio, 08-dic-2026): como renta larga, solo a quien compró este informe de un aviso.
  const avisoStr = avisoDelInforme(data.input_data);
  const revision = isOwner && user && avisoStr && !esDemo(data.id) && !modoDemo && !demo
    ? await revisionDelInforme(createServiceClient(), { avisoId: avisoStr, analysisId: data.id, userId: user.id, renta: "corta" })
    : null;

  const sharedProps = {
    analysisId: data.id,
    publicacion,
    sinPortal,
    revision,
    invierte,
    results,
    inputData: data.input_data,
    accessLevel,
    ufValue: ufFrozen,
    nombre: data.nombre ?? "",
    comuna: data.comuna ?? "",
    ciudad: data.ciudad ?? "",
    superficie: data.superficie ?? 0,
    createdAt: data.created_at ?? "",
    fechaProsa: fechaProsaVigente((data as Record<string, unknown>).pipeline_timing, "str") ?? undefined,
    userId: user?.id ?? null,
    isSharedView,
    userCredits,
    welcomeAvailable,
    ilimitado,
    subordinatedHref,
    showCtaWelcome,
    isAnonOwner,
    isOrigenNavegador,
    simulacionStr,
    zonaStr,
    quienMiraLqs: quienMira,
    metaVista,
    ofertaPack: ofertaLqs.oferta,
    correoOferta: ofertaLqs.correo,
    motivoOferta: ofertaLqs.motivo,
    ticketDesde: ofertaLqs.desde,
    demo,
  };

  return <STRResultsClient {...sharedProps} />;
}
