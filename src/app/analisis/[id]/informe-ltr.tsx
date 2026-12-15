import { fechaProsaVigente } from "@/lib/pipeline-timing";
import { esDemo } from "@/lib/demo";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import type { Analisis, AnalisisInput } from "@/lib/types";
import { DeleteButton } from "./delete-button";
import { SubordinatedBanner } from "@/components/analysis/SubordinatedBanner";
import { HeaderFranco } from "@/components/chrome/HeaderFranco";
import { ShareButton } from "@/components/chrome/ShareButton";
import { PremiumResults } from "./results-client";
import { getUFValue } from "@/lib/uf";
import { getUserAccessLevel } from "@/lib/access";
import { getAvailableCredits } from "@/lib/credits-grant";
import { isAdminUser } from "@/lib/admin";
import { resultadosDelInforme, resultadosPorId, type FilaInforme } from "@/lib/analysis/resultados-del-informe";
import { duenoQaDelRequest, sha256Hex, tokenAnonDelRequest } from "@/lib/api-helpers/anon-cap";
import { esNavegadorDeOrigen } from "@/lib/navegador-origen";
import { quienMiraElInforme } from "@/lib/lo-que-sigue/oferta-informe";
import { leerOfertaPack } from "@/lib/lo-que-sigue/oferta-informe-servidor";
import { construirAlternativaComunas } from "@/lib/alternativa-comunas";
import { readVeredicto } from "@/lib/results-helpers";
import { AppFooter } from "@/components/chrome/AppFooter";
import { emitirVistaInforme } from "@/lib/meta/vista-informe";
import { publicacionDelInforme, sinEnlaceDelInforme } from "@/lib/guia/publicacion-portada";
import { avisoDelAnalisis, revisionDelInforme } from "@/lib/franco-conversa/depto/revision-compra-servidor";
import { RevisionInforme } from "@/components/franco/RevisionInforme";
import { invierteDelInforme } from "@/lib/invierte/invierte-servidor";
import { conFlujoV2 } from "@/lib/invierte-v2/informe";
import { muestraMiInversion } from "@/lib/invierte-v2/menu-servidor";
import { sinEnlaceAlPortal } from "@/lib/invierte-v2/portal-servidor";
import { abiertoDesdeInvierte } from "@/lib/invierte-v2/detalles-modo";
import { modoDetalles } from "@/lib/invierte-v2/detalles-modo-servidor";
import { avisoDelInforme } from "@/lib/guia/publicacion-portada";
import { codigosDeAvisos } from "@/lib/explorar/codigo-servidor";
import { AccionDetalles, BarraDetalles, CabeceraDetalles, CabezaDeDetalles } from "@/components/invierte-v2/DetallesInvierte";
import { informeBloqueado, rutaPagoBloqueado } from "@/lib/informe-bloqueado";
import { InformeBloqueado } from "@/components/analysis/InformeBloqueado";
import { etiquetaAnalisis } from "@/lib/format-direccion";
import { barraDeptoVa } from "@/lib/franco-conversa/depto/barra-servidor";
import { BarraDeptoPerezosa } from "@/components/franco/BarraDeptoPerezosa";
import { cabeceraDepto, VOLVER_COPY } from "@/lib/franco-conversa/depto/bienvenida";
import { portadaRegla, reglaDeResults, veredictoDeRegla } from "@/lib/regla-comprar/informe";
import { reglaEncendida } from "@/lib/regla-comprar/interruptor";
import { textoCodigo } from "@/lib/explorar/codigo";

// Replica el formato de fecha de la vista AMBAS (shared-client → formatFechaCorta):
// "7 de junio 2026". Usado en el header público de la vista guest.
function formatFechaCorta(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const meses = ["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
  return `${d.getDate()} de ${meses[d.getMonth()]} ${d.getFullYear()}`;
}

/**
 * EL INFORME LTR, fuera de la ruta (25-sep-2026). Vivía como la página de `/analisis/[id]`; sale a
 * su propio módulo para que el demo público (`/demo`) lo dibuje por el MISMO camino —recalculado
 * por el motor— en vez de un resultado escrito a mano. `demo` solo cambia el cromo: sin la barra
 * del informe, porque la ruta del demo pone la suya con el selector. El ACCESO del demo no depende
 * de esta bandera sino del id (`esDemo`), así que la fila se ve completa también por su URL.
 */
export async function InformeLtr({ id, demo = false, desde = null }: { id: string; demo?: boolean; /** `?desde=` de la URL: «invierte» si se abrió desde el flujo de Invierte con Franco (19-nov-2026). */ desde?: string | null }) {
  // El PDF LTR ya no se genera desde acá (?print=true retirado): vive en la
  // vista dedicada /analisis/[id]/documento. Esta página es solo el informe web.

  // EL DEMO GUARDADO (29-sep-2026). El demo no depende de quién lo mira: se lee con el cliente de
  // servicio, sin cookies y sin sesión, y así la ruta del demo no es dinámica por visita. Next la
  // genera en el build y la regenera una vez al día (`revalidate` de la página). Sigue siendo el
  // motor, no un resultado escrito a mano: solo deja de correr por cada visitante. `esDemo` además
  // de la prop: el cliente de servicio solo lee las dos filas públicas.
  const modoDemo = demo && esDemo(id);
  const supabase = modoDemo ? createServiceClient() : createClient();
  // LA FILA SE LEE CON LA LLAVE DE SERVICIO (04-nov-2026, auditoría de promesas): `analisis` ya no se lee con la llave
  // pública —la política «Anyone can read analisis» dejaba listar la tabla entera—. El enlace sigue siendo la llave: quien
  // tiene el id ve el informe, como siempre, y quién es el dueño lo sigue diciendo la sesión de `supabase`. Lo fija el
  // tier DATOS-Y-PLATA.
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

  // Commit E.1.1 · 2026-05-13 — guard simétrico LTR↔STR con precedencia
  // estricta. La columna SQL `tipo_analisis` es autoritativa; el flag jsonb
  // `results.tipoAnalisis` se consulta SOLO cuando la columna es null
  // (análisis pre-migration 20260510). Sin esta precedencia, los 44 análisis
  // con metadata inconsistente (SQL=long-term, jsonb=short-term — restos de
  // bugs anteriores) producían un redirect loop entre LTR y STR.
  const rawTipo = (data as Record<string, unknown>).tipo_analisis;
  const rawResultsForGuard = (data as { results?: { tipoAnalisis?: string } }).results;
  if (
    rawTipo === "short-term" ||
    (rawTipo == null && rawResultsForGuard?.tipoAnalisis === "short-term")
  ) {
    redirect(`/analisis/renta-corta/${id}`);
  }

  const analisis = data as Analisis;

  // Subordinación AMBAS (migración 20260715): si esta fila es hijo de un par,
  // resolvemos el hermano por group_id para armar el link al comparativo y
  // ocultar share/PDF/delete propios. Si el hermano no existe (grupo huérfano
  // por fallo parcial de creación), degradamos a análisis suelto normal.
  let subordinatedHref: string | null = null;
  let hermanoStrId: string | null = null;
  if (analisis.ambas_role === "ltr" && analisis.ambas_group_id) {
    const { data: sibling } = await informes
      .from("analisis")
      .select("id")
      .eq("ambas_group_id", analisis.ambas_group_id)
      .eq("ambas_role", "str")
      .maybeSingle();
    if (sibling?.id) {
      subordinatedHref = `/analisis/comparativa?ltr=${analisis.id}&str=${sibling.id}`;
      hermanoStrId = sibling.id as string;
    }
  }

  // EL INFORME BLOQUEADO (04-nov-2026, lib/informe-bloqueado.ts): pendiente de pago, solo la portada bloqueada —antes de
  // recalcular nada—. El dueño ve el botón de pagar; cualquier otro, que todavía no está disponible.
  if (informeBloqueado(data as { pending_payment?: boolean | null }, isAdminUser(user?.email))) {
    return (
      <InformeBloqueado
        titulo={etiquetaAnalisis(analisis.nombre, analisis.comuna)}
        esDueno={!!user && user.id === analisis.user_id}
        rutaPago={rutaPagoBloqueado({ analysisId: analisis.id, companionStrId: hermanoStrId })}
        sesion={user ? { email: user.email ?? "" } : null}
      />
    );
  }
  const isSubordinated = !!subordinatedHref;

  const inputDataRaw = analisis.input_data as AnalisisInput | undefined;
  // Fix drift UF prosa↔KPI (Opción 3): el render recomputa con la UF CONGELADA al
  // crear (reconstruida desde precioCLP/precio), NO con la UF viva. Así los KPI
  // calzan con la prosa IA, que también usa la UF congelada (ai-generation.ts:716).
  // `ufValue` (getUFValue) queda solo como fallback para filas legacy sin precioCLP
  // reconstruible. Mismo patrón "snapshot congelado gana" que mediana_comuna_snapshot.
  // Ver of-audit-drift-uf.md.
  // LOS RESULTADOS DEL INFORME (05-nov-2026, lib/analysis/resultados-del-informe.ts): el recálculo con la UF congelada, la
  // mediana del snapshot (o resuelta viva en las filas de antes) y la fecha de creación, con el veredicto guardado. Es el MISMO
  // cálculo que usan la imagen para compartir y la metadata: el puntaje de la vista previa es el de la portada.
  const { results, ufFrozen, medianaSnapshot } = (await resultadosPorId(analisis.id, ufValue)) ?? (await resultadosDelInforme(supabase, data as unknown as FilaInforme, ufValue));
  // Fecha de análisis CONGELADA a created_at (espejo de ufFrozen): ver of-datedrift-design.md.
  const asOfFrozen = new Date(analisis.created_at);
  // Fecha de la mediana comunal para la celda de zona (goal "LTR hereda"): la del snapshot (congelada al crear) o ahora.
  const medianaResolvedAt = medianaSnapshot?.resolvedAt ?? new Date().toISOString();

  // Access level: "guest" | "free" | "premium" | "subscriber"

  const isAdmin = isAdminUser(user?.email);
  const isLoggedIn = !!user;
  const isDemo = esDemo(analisis.id);
  const isOwner = user?.id === analisis.user_id && analisis.user_id !== null;
  const isSharedView = isLoggedIn && !isOwner && !isAdmin;
  // Anónimo-DUEÑO (cap anónimo F2-2): sin sesión, fila sin dueño, y el token de
  // la cookie httpOnly de ESTE navegador calza con el hash de la fila. Ve SU
  // análisis completo; cualquier otro anónimo sobre la misma URL sigue siendo
  // guest capado (el hash no calza — la cookie es el secreto).
  const anonToken = !isLoggedIn && !modoDemo ? tokenAnonDelRequest() : null;
  const anonHash = (data as Record<string, unknown>).anon_claim_token_hash as string | null | undefined;
  const anonDuenoPorCookie =
    !isLoggedIn && analisis.user_id === null && !!anonToken && !!anonHash &&
    sha256Hex(anonToken) === anonHash;
  // QA LOCAL (12-oct-2026): SOLO con `next dev` —un build de Vercel, preview o producción, corre con
  // NODE_ENV=production y acá no entra— y nunca en el demo (que se genera estático): la cookie
  // `franco_qa_dueno` con el id de ESTE informe hace de dueño anónimo, para probar el banner y el ticket sin crear
  // un informe anónimo (las pruebas que generan análisis van con cuenta de prueba). Tier TICKET-REGRESO §5.
  const qaDueno = process.env.NODE_ENV === "development" && !isLoggedIn && !modoDemo && duenoQaDelRequest(analisis.id);
  const isAnonOwner = anonDuenoPorCookie || qaDueno;
  // EL NAVEGADOR DE ORIGEN (02-oct-2026): la fila ya tiene dueño (se reclamó al registrarse o al pagar el
  // pack), pero se abre SIN sesión en el mismo navegador donde se hizo: la cookie calza con
  // `anon_origen_hash`. Es SU informe: completo, como lo veía antes del claim, y sin «Compartido contigo».
  const isOrigenNavegador = !modoDemo && esNavegadorDeOrigen({
    conSesion: isLoggedIn,
    duenoId: analisis.user_id,
    origenHash: (data as Record<string, unknown>).anon_origen_hash as string | null | undefined,
    tokenCookie: anonToken,
  });
  const isSharedLink = !isLoggedIn && !!analisis.user_id && !isOrigenNavegador;
  const isPremium = isAdmin || isDemo || !!analisis.is_premium;

  // «LO QUE SIGUE» · LA OFERTA ES DEL INFORME (08-oct-2026, `oferta-informe.ts`): el pack queda en el
  // informe que nació anónimo hasta que venza o se compre, para su dueño —con la cookie, de vuelta sin
  // sesión en su navegador (tras registrarse o un pago fallido) o con su cuenta—. Con su correo, si se sabe.
  const quienMira = isDemo || modoDemo ? null : quienMiraElInforme({ isAnonOwner, isOrigenNavegador, isOwner });
  const ofertaLqs = await leerOfertaPack(createServiceClient(), {
    analysisId: analisis.id,
    fila: data as { anon_claim_token_hash?: string | null; anon_origen_hash?: string | null },
    quienMira,
    esDemo: isDemo || modoDemo,
    correoSesion: user?.email ?? null,
    duenoId: analisis.user_id ?? null,
    // El ticket de la cuenta nueva (21-oct-2026): el primer informe de una cuenta con menos de 24 horas, por cualquier puerta.
    cuenta: isOwner && user ? { creadaAt: user.created_at ?? null, informeCreadoAt: analisis.created_at ?? null, ambasGroupId: analisis.ambas_group_id ?? null } : null,
  });

  // LA ALTERNATIVA DE COMUNAS (§5), UNA VEZ Y EN EL SERVIDOR (09-oct-2026). Son 23 corridas de `runAnalysis`;
  // hasta hoy las hacían HeroLTR y CapitulosInversion, cada uno en un useMemo del CLIENTE, así que el navegador
  // corría el motor 46 veces al cargar y al bajar: ~4 s de hilo ocupado en un PC y más de un minuto en un iPhone,
  // con la página en blanco desde la recomendación. Mismo input, misma UF congelada, misma fecha y el mismo
  // veredicto que lee el cliente (`resolvedVeredicto`): un solo resultado, que baja por props.
  const scoreInforme = results?.score ?? analisis.score;
  // LA REGLA DE COMPRAR (tanda 7, regla-comprar/informe.ts): el informe creado con la regla trae `results.regla` (en la fila guardada:
  // el recálculo de arriba no lo conserva). Se muestra mientras la regla siga encendida para su dueño; apagada, el informe de siempre.
  // Un informe de antes no lo tiene y se abre como hoy, sin recalcular.
  const reglaGuardada = reglaDeResults((data as { results?: unknown }).results);
  const reglaInforme = reglaGuardada && analisis.user_id && (await reglaEncendida(createServiceClient(), analisis.user_id)) ? reglaGuardada : null;
  const veredictoInforme = reglaInforme ? veredictoDeRegla(reglaInforme) : readVeredicto(results) || (scoreInforme >= 70 ? "COMPRAR" : scoreInforme >= 45 ? "AJUSTA SUPUESTOS" : "BUSCAR OTRA");
  // ViewContent (15-oct-2026, medición para la campaña): el dueño ve su informe —una vez por informe, desde el
  // servidor; el espejo baja al cliente y el pixel lo repite con el mismo id (src/lib/meta/vista-informe.ts).
  const metaVista = quienMira
    ? await emitirVistaInforme({ analysisId: analisis.id, userId: analisis.user_id ?? null, email: isOwner ? user?.email ?? null : null, veredicto: veredictoInforme, comuna: analisis.comuna ?? null, modalidad: "ltr", ruta: `/analisis/${analisis.id}` })
    : null;
  // El enlace a la publicación en la portada (27-oct-2026, publicacion-portada.ts): todo informe que salió de un aviso.
  const publicacionAviso = await publicacionDelInforme(createServiceClient(), inputDataRaw);
  // «Pronto: Invierte con Franco» (11-nov-2026): solo al dueño, si el aviso es usado y da Comprar o Ajustar negociable. Con la
  // franja, el enlace a la publicación sale de la portada y va debajo de su botón.
  // Invierte con Franco, comprador (18-nov-2026): con acceso y un usado, la franja lleva al flujo nuevo (invierte-v2/informe.ts).
  const invierte = isOwner && !isDemo ? await conFlujoV2(await invierteDelInforme(createServiceClient(), { inputData: inputDataRaw, analysisId: analisis.id, veredicto: veredictoInforme, score: scoreInforme ?? null, userId: user?.id ?? null }), user ?? null) : null;
  // INVIERTE CON FRANCO, LÁMINAS DEL 19-nov-2026. Quien firmó la orden nunca ve un enlace al portal, en ningún modo; y si los
  // detalles se abrieron desde el flujo (`?desde=invierte`, dueño y con firma), el informe va envuelto: barra con «← Mi inversión»
  // y el chip arriba, la acción abajo en vez de la franja «Invierte con Franco» (detalles-modo.ts). El informe no cambia.
  const firmoInvierte = isOwner && !isDemo && user ? await muestraMiInversion(user) : false;
  const avisoInforme = avisoDelInforme(inputDataRaw);
  // EL IDENTIFICADOR (F-70397, 11-dic-2026): el informe que salió de un aviso con código lo dice al final de la línea del lugar y en la
  // cabecera de la hoja de Franco. Un informe hecho a mano no tiene aviso, y no lleva código.
  const codigoInforme = avisoInforme ? (await codigosDeAvisos(createServiceClient(), [avisoInforme]).catch(() => ({} as Record<string, number>)))[avisoInforme] ?? null : null;
  const modoInvierte = user && avisoInforme && abiertoDesdeInvierte({ desde, esDueno: isOwner, firmo: firmoInvierte })
    ? await modoDetalles(createServiceClient(), user.id, avisoInforme, createServiceClient()).catch(() => null)
    : null;
  // FRANCO DENTRO DEL DEPTO (parte 1, 06-dic-2026): la barra, solo al dueño, en renta larga, fuera del demo y en los dispositivos
  // habilitados (el interruptor del chat). También desde Invierte (`?desde=invierte`).
  const conBarraDepto = isOwner && !isDemo && !modoDemo && !demo && !!results?.metrics && (await barraDeptoVa(user?.id));
  // Franco te lleva y te trae (08-dic-2026): la conversación del depto es la de su aviso, la misma que la de su página en Mis deptos.
  const avisoBarra = conBarraDepto && user ? await avisoDelAnalisis(createServiceClient(), { inputData: inputDataRaw, analysisId: analisis.id, userId: user.id }) : null;
  // G (rediseño 08-dic-2026): el informe comprado de un depto del mapa muestra arriba las fotos y «Lo que ve Franco» (o que todavía no
  // lo revisa). Solo a quien lo compró; nunca el ejemplo ni un informe hecho a mano. En modo Invierte ya los trae su cabeza.
  const revision = isOwner && !isDemo && !modoDemo && !demo && !modoInvierte && user
    ? await revisionDelInforme(createServiceClient(), { avisoId: avisoInforme, analysisId: analisis.id, userId: user.id })
    : null;
  // H (08-dic-2026): un informe comprado sin el enlace tampoco lo manda por correo (publicacion-portada.ts › sinEnlaceDelInforme).
  const sinPortal = sinEnlaceDelInforme(inputDataRaw) || await sinEnlaceAlPortal(createServiceClient(), user?.id);
  const publicacion = sinPortal ? null : invierte && publicacionAviso ? { ...publicacionAviso, enFranja: true } : publicacionAviso;
  const portadaReglaInforme = reglaInforme
    ? portadaRegla(reglaInforme, { flujo: results?.metrics?.flujoNetoMensual ?? null, score: scoreInforme ?? null, comuna: analisis.comuna ?? inputDataRaw?.comuna ?? "", codigo: codigoInforme != null ? textoCodigo(codigoInforme) : null })
    : null;
  const alternativaComunas = veredictoInforme !== "COMPRAR" && inputDataRaw
    ? construirAlternativaComunas({ input: inputDataRaw, ufClp: ufFrozen, asOf: asOfFrozen })
    : null;

  // CTA post-análisis welcome: el cobro de ESTE análisis fue el crédito de
  // bienvenida — columna charge_mode escrita al crear (opción B; históricos
  // NULL → false). Solo dueño: vistas compartidas no reciben el CTA.
  const showCtaWelcome = isOwner && analisis.charge_mode === "welcome";

  // Owner first name for personalization
  const ownerFullName = user?.user_metadata?.full_name || user?.user_metadata?.name || '';
  const ownerFirstName = isOwner ? (ownerFullName.split(' ')[0] || '') : '';

  // Check user-level subscription/credits status
  const userTier = user ? await getUserAccessLevel(user.id) : "guest";

  // Fetch user credits + welcome flag para "use credit" CTA y WalletStatusCTA.
  let userCredits = 0;
  let welcomeAvailable = true;
  // Solo el Ilimitado (o el admin) analiza sin descontar (14-oct-2026): el pie no le pone precio.
  let ilimitado = isAdmin;
  if (user) {
    // welcome_credit_used sale del contador; el SALDO real sale del ledger
    // (credit_grants + legacy) vía getAvailableCredits. Leer user_credits.credits
    // crudo era el bug: =0 en el modelo ledger → el wallet decía "sin créditos" a
    // quien sí tenía saldo comprado. RLS credit_grants_select_own permite leerlo
    // con el server client. Mismo fix que /cuenta y /perfil.
    const { data: creditsRow } = await supabase
      .from("user_credits")
      .select("welcome_credit_used, is_unlimited")
      .eq("user_id", user.id)
      .single();
    welcomeAvailable = !(creditsRow?.welcome_credit_used ?? false);
    ilimitado = ilimitado || creditsRow?.is_unlimited === true;
    userCredits = await getAvailableCredits(user.id, supabase);
  }


  let accessLevel: "guest" | "free" | "premium" | "subscriber";
  if (isAdmin) {
    accessLevel = "subscriber";
  } else if (isDemo) {
    accessLevel = "premium";
  } else if (isAnonOwner) {
    // Anónimo-dueño: informe completo (decisión F2 — el cap entrega el
    // análisis entero; el registro es para GUARDARLO, no para verlo).
    accessLevel = "premium";
  } else if (isOrigenNavegador) {
    // Su informe, en su navegador: el mismo nivel que tenía antes del claim.
    accessLevel = "premium";
  } else if (!isLoggedIn) {
    accessLevel = "guest";
  } else if (userTier === "subscriber") {
    accessLevel = "subscriber";
  } else if (isSharedView) {
    accessLevel = analisis.is_premium ? "premium" : "free";
  } else {
    accessLevel = isPremium ? "premium" : "free";
  }

  // Fase D — hijo BLOQUEADO de un par AMBAS: el resumen dejó de ser página; vive
  // como MODAL sobre el comparativo. El acceso directo (URL / deep-link) a un
  // hijo bloqueado redirige al comparativo con el modal abierto (?ver=ltr). El
  // hijo ÍNTEGRO (unlocked o subscriber/admin) y el standalone siguen como
  // página completa (son el informe real). is_premium NO gatea acá (está true por
  // el companion-flip). Reglas de bloqueo:
  //  - subscriber (FrancoMensual/admin) → íntegro (no redirige).
  //  - owner → bloqueado hasta ambas_unlocked_at.
  //  - tercero (no-owner) → bloqueado siempre (el unlock es del owner, no público).
  const isUnlocked = !!(data as Record<string, unknown>).ambas_unlocked_at;
  const childBlocked =
    isSubordinated &&
    accessLevel !== "subscriber" &&
    (isOwner ? !isUnlocked : true);
  if (childBlocked && subordinatedHref) {
    redirect(`${subordinatedHref}&ver=ltr`);
  }

  const UF_CLP = ufFrozen;

  // Basic metrics for free section (works with or without full results)
  const precioCLP = analisis.precio * UF_CLP;
  const yieldBruto = precioCLP > 0 ? ((analisis.arriendo * 12) / precioCLP * 100) : 0;
  // Hero "$/M²": lee la cifra canónica del motor (sin estacionamiento, fuente
  // única compartida con la narración IA y las anomalías). Fallback al cómputo
  // local solo para filas legacy sin results.metrics.precioVsComuna.
  const precioM2 = results?.metrics?.precioVsComuna?.sujetoUfM2
    ?? (analisis.superficie > 0 ? analisis.precio / analisis.superficie : 0);
  const flujoEstimado = results?.metrics?.flujoNetoMensual ?? (analisis.arriendo - Math.round((analisis.precio * 0.8 * UF_CLP * 0.0472 / 12) / (1 - Math.pow(1 + 0.0472 / 12, -300))) - analisis.gastos - Math.round(analisis.contribuciones / 3));

  const resumenEjecutivo = results?.resumenEjecutivo ??
    `Inversión con score ${analisis.score}/100. Rentabilidad bruta ${yieldBruto.toFixed(1)}%.`;

  // La prosa IA salió del informe (25-sep-2026) y ya no se genera. La guardada se lee solo por un
  // dato del motor que viaja dentro de ella en filas viejas (`hallazgoSobreprecio`); ya no se
  // juzga su versión porque ningún texto suyo se dibuja.
  const ltrAiPersisted = (data as Record<string, unknown>).ai_analysis;
  // Una fecha por informe (T3): la banda de invitado y la portada muestran la fecha de la
  // prosa vigente; created_at no se muestra.
  const fechaProsaLtr = fechaProsaVigente((data as Record<string, unknown>).pipeline_timing, "ltr") ?? undefined;

  return (
    /* EL LIENZO DE LA PÁGINA (contrato §2). Con el rediseño (10-sep-2026), el fondo del
       análisis LTR deja de ser el gris de la app y pasa a `--page`: blanco en claro,
       #0C0C0E en oscuro. §2 pide «página blanca, dos cajas y nada más», y el gris alrededor
       convertía el informe en un documento apoyado sobre un escritorio — la misma
       metáfora que el marco, un nivel más afuera.

       SOLO ESTA RUTA. STR tiene su propio wrapper en
       `analisis/renta-corta/[id]/results-client.tsx` y no se toca; el resto de la app
       conserva su fondo.

       NO LLEVA `doc-dictamen`, Y ES EL PUNTO. Esa clase trae los doce tokens del informe, y
       uno de ellos —`--card`— también es de shadcn: puesta acá le cambiaba el valor a
       TODO el chrome de la página (header, nav, drawers, botones), de `40 20% 98%` en
       HSL a un hex, o sea `hsl(#F4F4F6)`, que es inválido y lo consume `bg-card`.
       Medido en el DOM antes de corregirlo. `doc-lienzo` declara `--page` y nada más. */
    <div className="min-h-screen bg-[var(--franco-bg)] doc-lienzo">
      {/* EL HEADER ÚNICO (27-sep-2026). El demo abierto por su URL se ve como el sitio (es un
          ejemplo, no algo que te mandaron); el invitado con el enlace, como compartido; el dueño sin
          cuenta, con «Guardarlo»; con sesión, con Compartir en la banda. Eliminar ya no va acá: va al
          pie del informe. En /demo la ruta pone su propio header con las pestañas. */}
      {modoInvierte && <div className="iv2-det-solo-movil"><CabeceraDetalles /></div>}
      {demo ? null : (
        <div className={modoInvierte ? "iv2-det-solo-pc" : undefined} style={modoInvierte ? undefined : { display: "contents" }}>
        <HeaderFranco
          sesion={user ? { email: user.email ?? "" } : null}
          invierte={user ? firmoInvierte : undefined}
          informe={
            isDemo
              ? { modo: "ejemplo" }
              : isOrigenNavegador
                ? { modo: "suyo" }
              : accessLevel === "guest" || isAnonOwner
                ? {
                    modo: isAnonOwner ? "anonimo" : "compartido",
                    fecha: formatFechaCorta(fechaProsaLtr ?? analisis.created_at),
                    registroNext: `/analisis/${analisis.id}`,
                  }
                : {
                    modo: "propio",
                    compartir: isSubordinated ? undefined : (
                      <ShareButton
                        variante="banda"
                        path={`/analisis/${analisis.id}`}
                        analysisId={analisis.id}
                        modalidad="LTR"
                        title={`Análisis Franco: ${analisis.nombre}`}
                        text={`Mira el análisis de este depto. Score: ${results?.score ?? analisis.score}/100`}
                        score={results?.score ?? analisis.score}
                        nombre={analisis.nombre}
                        comuna={analisis.comuna}
                      />
                    ),
                  }
          }
        />
        </div>
      )}
      {modoInvierte && <BarraDetalles modo={modoInvierte} />}

      <div className={`container mx-auto max-w-6xl px-4 py-8${modoInvierte ? " iv2-con-det-accion" : ""}`}>
        {modoInvierte && <CabezaDeDetalles modo={modoInvierte} />}
        {revision && <RevisionInforme avisoId={revision.avisoId} fotos={revision.fotos} lectura={revision.lectura} />}
        {isSubordinated && (
          <SubordinatedBanner href={subordinatedHref!} modalidad="LTR" />
        )}
        <PremiumResults
          results={results}
          accessLevel={accessLevel}
          analysisId={analisis.id}
          inputData={analisis.input_data as AnalisisInput | undefined}
          comuna={analisis.comuna}
          score={results?.score ?? analisis.score}
          freeYieldBruto={results?.metrics?.rentabilidadBruta ?? yieldBruto}
          freeFlujo={flujoEstimado}
          freePrecioM2={precioM2}
          resumenEjecutivo={resumenEjecutivo}
          ufValue={ufFrozen}
          aiAnalysisInitial={ltrAiPersisted ? (ltrAiPersisted as Record<string, unknown>) : undefined}
          nombre={analisis.nombre}
          ciudad={analisis.ciudad}
          createdAt={analisis.created_at}
          fechaProsa={fechaProsaLtr}
          superficie={analisis.superficie}
          precioUF={analisis.precio}
          creatorName={(data as Record<string, unknown>).creator_name as string | undefined}
          isSharedView={isSharedView}
          isSharedLink={isSharedLink}
          userCredits={userCredits}
          welcomeAvailable={welcomeAvailable}
          ilimitado={ilimitado}
          ownerFirstName={ownerFirstName}
          isLoggedIn={isLoggedIn}
          showCtaWelcome={showCtaWelcome}
          quienMiraLqs={quienMira}
          metaVista={metaVista}
          ofertaPack={ofertaLqs.oferta}
          correoOferta={ofertaLqs.correo}
          motivoOferta={ofertaLqs.motivo}
          ticketDesde={ofertaLqs.desde}
          medianaResolvedAt={medianaResolvedAt}
          alternativaComunas={alternativaComunas}
          publicacion={publicacion}
          codigoDepto={codigoInforme}
          portadaRegla={portadaReglaInforme}
          invierte={modoInvierte ? null : invierte}
          sinPortal={sinPortal}
        />
        {modoInvierte && <AccionDetalles modo={modoInvierte} />}

        {/* Fallback for old analyses without full results */}
        {!results && (
          <div className="mb-8 rounded-2xl border border-[var(--franco-border)] bg-[var(--franco-card)] p-6">
            <h3 className="mb-2 text-sm font-serif font-bold text-[var(--franco-text)]">Resumen</h3>
            <p className="text-sm leading-relaxed text-[var(--franco-text-secondary)]">
              {analisis.resumen}
            </p>
          </div>
        )}

        {/* Eliminar, al pie del informe (salió del header el 27-sep-2026: es destructivo). Mismas
            condiciones que tenía arriba: con sesión, el dueño (o admin), no en un hijo de AMBAS. El
            botón mismo excluye las filas del demo. */}
        {!demo && isLoggedIn && !isSharedView && !isSubordinated && (
          <div className="mt-12 flex justify-center">
            <DeleteButton id={analisis.id} />
          </div>
        )}
      </div>
      {/* El pie del informe (08-oct-2026): el wordmark y el aviso, igual que en renta corta. Hasta acá
          renta larga terminaba sin pie y sin el aviso de que el análisis es informativo. */}
      <AppFooter variant="informe" />
      {conBarraDepto && <BarraDeptoPerezosa depto={{ analisis: analisis.id }} lugar={avisoBarra ? `aviso:${avisoBarra}` : null} info={{ cabecera: cabeceraDepto({ comuna: analisis.comuna ?? inputDataRaw?.comuna ?? null, dormitorios: inputDataRaw?.dormitorios ?? null, banos: inputDataRaw?.banos ?? null, precioUF: analisis.precio ?? inputDataRaw?.precio ?? null, codigo: codigoInforme }), veredicto: veredictoInforme, volver: VOLVER_COPY.informe }} />}
    </div>
  );
}
