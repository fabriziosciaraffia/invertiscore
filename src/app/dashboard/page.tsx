import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import { asegurarRegaloDeAlta, huellaDeCabeceras } from "@/lib/regalo-alta-servidor";
import { motivoSinRegalo, SIN_REGALO_COPY } from "@/lib/regalo-alta";
import { COOKIE_DISPOSITIVO } from "@/lib/dispositivo";
import { COOKIE_INVITACION } from "@/lib/referido";
import { referidoAlPrimerAnalisis, vincularInvitacion } from "@/lib/referido-servidor";
import { InvitaAlguien } from "@/components/invitacion/InvitaAlguien";
import { bloquesEnOrden, cargarSeleccionPagina, deptosDelMapa, hayDeptos } from "@/lib/guia/seleccion-pagina-servidor";
import { convienenEnSeleccion, lineaConvienen, traeAjustar } from "@/lib/explorar/puerta-correos";
import { consultaExplorar } from "@/lib/explorar/puerta-correos-filtros";
import { LineaPuertaExplorar } from "@/components/explorar/LineaPuertaExplorar";
import { hrefEntrar } from "@/lib/entrar/entrada";
import { ticketDeCuentaDisponible } from "@/lib/lo-que-sigue/ticket-cuenta-servidor";
import { esPuerta } from "@/lib/atribucion-puerta";
import { lineaRenueva, ofertaEnCasa, pildoraSaldo, preguntasPendientes } from "@/lib/casa/reglas";
import { datosMapaCasa } from "@/lib/casa/mapa-casa-servidor";
import { portadaDeptos } from "@/lib/deptos/portada";
import { SeleccionEnCasa } from "./seleccion-en-casa";
import { accesoInvierteV2 } from "@/lib/invierte-v2/acceso-servidor";
import { AvisoSinOferta } from "./aviso-sin-oferta";
import { leerAvisoSinOferta } from "@/lib/casa/sin-oferta-servidor";
import { comunaDeAviso } from "@/lib/guia/semanal-candidatos";
import { OfertaCasa } from "./oferta-casa";
import { MapaCasa } from "./mapa-casa";
import { CtaAnalizar } from "@/components/CtaAnalizar";
import { FrescoAlVolver } from "./fresco-al-volver";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { estadoSaldo, leerSaldo } from "@/lib/casa-saldo";
import { leerPerfilBusqueda } from "@/lib/perfil-busqueda-servidor";
import { CASA, lineaBusqueda, lineaSaldo } from "./casa-copy";
import { AbrirPorAncla, FilaPlegada, PerfilBusquedaCasa } from "./casa";
import { GuardadosCasa } from "./guardados-casa";
import { guardadosParaCasa } from "@/lib/explorar/guardados-servidor";
import { reglaEncendida } from "@/lib/regla-comprar/interruptor";
import { conNivel, nivelesDeRegla } from "@/lib/regla-comprar/panel-servidor";
import { aporteDelPerfil } from "@/lib/regla-comprar/perfil-servidor";
import { plazoDelPerfil } from "@/lib/explorar/flujo-plazo-servidor";
import { leerConfigGuia } from "@/lib/guia/guia-servidor";
import { AppFooter } from "@/components/chrome/AppFooter";
import { origenDeInformes } from "@/lib/guia/semanal-servidor";
import { ensureWelcomeEmail, nombreReal, resolveDisplayName } from "@/lib/welcome";
import { HeaderFranco } from "@/components/chrome/HeaderFranco";
import { EnlaceCarga } from "@/components/chrome/EnlaceCarga";
import { COMPARAR } from "@/lib/lo-que-sigue/copy";
import {
  queryDashboardRows,
  fetchAllUnits,
  fetchAmbasSiblings,
  fetchDashboardStats,
} from "@/lib/dashboard-query";
import { agruparPorPropiedad, contarUnidades } from "./agrupar";
import { Bienvenida, type PerfilBienvenida } from "./bienvenida";
import { primerAnalisisGratis } from "./bienvenida-copy";
import { comparablesVivos } from "@/lib/comparables-vivos";
import { Archive } from "./archive";
import { parseParams, PAGE_SIZE } from "./dashboard-helpers";
// El CSS del chip de veredicto del informe: el dashboard lo usa desde el 25-sep-2026.
import { ChipVeredictoTokens } from "@/components/analysis/shared/ChipVeredicto";
import "./casa.css";
import { autoAnalizarDeLaVuelta } from "@/lib/guia/compra-desde-depto";

/**
 * EL DASHBOARD (24-oct-2026, mockup docs/puerta-b-mockups/3b-dashboard.html, decisión de Fabrizio): UNA casa para quien
 * tiene su perfil o su selección, con o sin informes. El orden manda:
 *   1 · «Hola, [nombre]» con la píldora del saldo («Sin análisis · Ver planes» / «Te quedan N»);
 *   2 · la oferta roja de una fila, mientras el ticket de la cuenta nueva viva, con o sin saldo (lib/casa/reglas.ts);
 *   3 · la franja «Invita a alguien · la regla del referido (referido.ts › REGLA_REFERIDO) · Compartir»;
 *   4 · «Tu selección de esta semana» con la línea del perfil y cuándo se renueva; el mapa de la selección (los 5 en rojo,
 *       los demás que convienen en gris, «Explorar los N en el mapa» a /explorar); las tarjetas numeradas, el ya analizado
 *       como fila compacta en su posición, «Ver los N que faltan»;
 *   5 · plegados: «Tu perfil de búsqueda» (con «2 preguntas pendientes» mientras falten) e «Informes realizados».
 * Quien no tiene informes ni perfil ni selección sigue viendo la bienvenida. En el teléfono mide menos de la mitad de lo
 * que medía: lo de abajo va plegado.
 * La selección del correo entra con su token (`?t=&a=`, por /api/semanal/clic) y aterriza con el depto clicado arriba;
 * /semanal redirige acá. Al volver del informe la página se pide de nuevo sola (fresco-al-volver.tsx).
 */

// La lista depende de searchParams y de datos por usuario: nada que cachear.
export const dynamic = "force-dynamic";

const UI = "var(--font-ui), Inter, 'Helvetica Neue', Arial, sans-serif";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const supabase = createClient();

  const { data: { user } } = await supabase.auth.getUser();
  // La selección del correo (21-oct-2026): `t` su token, `a` el depto clicado, `analizar=1` la vuelta pagada de un depto.
  const uno = (k: string) => { const v = searchParams[k]; return typeof v === "string" ? v : null; };
  const tSel = uno("t"), aSel = uno("a");
  // Sin sesión, el enlace del correo entra por el código y vuelve a esta misma selección.
  if (!user && tSel) redirect(hrefEntrar(`/dashboard?${new URLSearchParams({ t: tSel, ...(aSel ? { a: aSel } : {}) }).toString()}`, "semanal"));
  if (!user) redirect("/login");
  // En la modalidad que se tocó (`m=str`, 04-nov-2026, compra-desde-depto.ts › volverAlDepto): solo esa lista lo analiza.
  const autoAnalizar = autoAnalizarDeLaVuelta({ analizar: uno("analizar"), a: aSel, m: uno("m") });
  // Invierte con Franco, comprador (18-nov-2026): el interruptor de esta persona, por pedido y fuera de todo caché.
  const invierteV2 = await accesoInvierteV2(user);
  const dibujadoAt = Date.now();

  const fullName = resolveDisplayName(user.user_metadata, user.email);
  // Para saludar, solo el nombre real: nunca la parte del correo antes de la @ (01-oct-2026).
  const firstName = nombreReal(user.user_metadata) ?? "";
  const admin = createServiceClient();

  // El regalo al registrarse (16-oct-2026, regalo-alta.ts), como red: la cuenta que llegó hasta acá sin pasar por el
  // código ni por el enlace (contraseña). Antes de la bienvenida: el correo lo dice.
  const regaloAlta = await asegurarRegaloDeAlta(admin, {
    userId: user.id, creadaAt: user.created_at, huella: huellaDeCabeceras(headers(), cookies().get(COOKIE_DISPOSITIVO)?.value ?? null),
  });
  // La invitación (16-oct-2026, la puerta C), también como red: la cuenta que llegó hasta acá con la cookie de un «/i/CÓDIGO»
  // sin que ningún registro la cobrara (contraseña). Si ya se cobró, no hace nada.
  const cookieInv = cookies().get(COOKIE_INVITACION)?.value ?? null;
  if (cookieInv) {
    await vincularInvitacion(admin, {
      userId: user.id, creadaAt: user.created_at, cookie: cookieInv, huella: huellaDeCabeceras(headers(), cookies().get(COOKIE_DISPOSITIVO)?.value ?? null),
    });
  }
  // EL PREMIO DEL REFERIDO, como red (05-nov-2026): si el invitado ya tiene su primer análisis y el premio no se pagó
  // (una ruta que no alcanzó, un informe desbloqueado al pagar), se paga acá. Sin invitación pendiente, una sola lectura.
  await referidoAlPrimerAnalisis(admin, { userId: user.id });
  // Welcome email server-side e idempotente, antes del branch de onboarding.
  await ensureWelcomeEmail(user.id, user.email, fullName);

  const [{ data: creditsRow }, { count: analisisCount }, { data: perfilRow }, { data: atr }, datosSaldo, sel, perfilPersona] = await Promise.all([
    supabase.from("user_credits").select("onboarding_completed, welcome_credit_used").eq("user_id", user.id).single(),
    supabase
      .from("analisis")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("pending_payment", false),
    // El perfil más reciente, para «Franco busca para ti:» de la bienvenida (lo editado manda).
    supabase
      .from("perfiles_inversion")
      .select("analysis_id, tipologia, comuna, modalidad, pref_tipologia, pref_comuna, pref_modalidad")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    // La puerta por la que entró (atribucion-puerta.ts): decide si el perfil le hace las dos preguntas.
    admin.from("user_attribution").select("puerta").eq("user_id", user.id).maybeSingle(),
    leerSaldo(admin, user.id),
    cargarSeleccionPagina(admin, user, { t: tSel, a: aSel }),
    leerPerfilBusqueda(admin, user.id),
  ]);
  const gratis = primerAnalisisGratis(creditsRow);
  const saldo = estadoSaldo(datosSaldo);
  // POR QUÉ NO HAY REGALO (05-nov-2026, regalo-alta.ts › motivoSinRegalo): bajo «Sin análisis», el tope que lo frenó, o el
  // correo que ya tenía cuenta (el alta de /deptos llega con `?regalo=existente`).
  const sinRegalo = saldo.tipo === "sin" ? motivoSinRegalo(regaloAlta.estado, regaloAlta.motivo) ?? (uno("regalo") === "existente" ? "existente" : null) : null;
  const informes = analisisCount ?? 0;
  const pb = perfilPersona.perfilLtr ?? perfilPersona.perfilStr ?? perfilPersona.perfil;
  const tienePerfil = informes > 0 || (perfilPersona.soloManual && pb.completo);
  const perfil: PerfilBienvenida | null = perfilRow?.analysis_id
    ? {
        analysisId: perfilRow.analysis_id as string,
        chips: {
          tipologia: (perfilRow.pref_tipologia ?? perfilRow.tipologia ?? null) as string | null,
          comuna: (perfilRow.pref_comuna ?? perfilRow.comuna ?? null) as string | null,
          modalidad: (perfilRow.pref_modalidad ?? perfilRow.modalidad) === "str" ? "str" : "ltr",
        },
      }
    : null;

  // SIN INFORMES, SIN PERFIL Y SIN SELECCIÓN: la bienvenida de quien todavía no dijo qué busca.
  if (informes === 0 && !tienePerfil && !hayDeptos(sel)) {
    return (
      <div className="min-h-screen bg-[var(--franco-bg)]">
        <ChipVeredictoTokens />
        {creditsRow?.onboarding_completed && <HeaderFranco activo="mis" sesion={{ email: user.email ?? "" }} />}
        <Bienvenida nombre={firstName || null} gratis={gratis} perfil={perfil} onboarding={!creditsRow?.onboarding_completed} saldo={lineaSaldo(saldo)} comparables={(await comparablesVivos()).texto} />
      </div>
    );
  }

  // EL TICKET DE LA CUENTA NUEVA (21-oct-2026, compra-desde-depto.ts): menos de 24 horas y sin el pack pagado. CON O SIN
  // SALDO (22-oct-2026, decisión de Fabrizio: una compra suelta no lo apaga): la oferta roja va mientras viva.
  const ticket = sel?.ticket ?? await ticketDeCuentaDisponible(admin, user);
  const puerta = esPuerta(atr?.puerta) ? atr.puerta : null;
  const pendientes = preguntasPendientes({ puerta, modalidad: perfilPersona.manual.modalidad, horizonte: pb.horizonte });
  const pildora = pildoraSaldo(saldo);
  // El mapa: los deptos de la selección —renta larga, renta corta o los dos, en el orden y con el número de las tarjetas
  // (28-oct-2026, deptosDelMapa)— y los demás que convienen con su búsqueda. Lo de renta larga decide además el aviso sin oferta.
  const itemsSel = hayDeptos(sel) ? (sel.largo?.filas ?? []).map((f) => f.reemplazo ?? f.item).filter((i) => !!i) : [];
  const enElMapa = deptosDelMapa(sel);
  // El botón dice el total de anoche en Santiago (24-oct-2026): el de /deptos, cacheado diez minutos (lib/deptos/portada.ts).
  // SIN OFERTA (26-oct-2026, lib/casa/sin-oferta.ts): con sus números no conviene ninguno en sus comunas. Se lee solo si la
  // selección no trae ya uno de sus comunas (sin `tramo`): el aviso nunca contradice a las tarjetas de abajo. «Sus comunas»
  // son las de AHORA (27-oct-2026): la selección se arma con el perfil del domingo, y quien cambió de comuna a mitad de
  // semana tiene tarjetas «propias» de una comuna que ya no busca.
  const comunasLargo = new Set((perfilPersona.perfilLtr?.comunas ?? []).map(comunaDeAviso));
  const propiaEnSeleccion = itemsSel.some((i) => !i.tramo && comunasLargo.has(comunaDeAviso(i.comuna)));
  // «Guardados» (28-oct-2026, Explorar como portal): los del corazón, con la UF para el cap rate de la comparación.
  // Con la regla de Comprar encendida para la persona (tanda 3, lugar 7): el nivel sin puntaje y el gris por el aporte de su perfil.
  // Y lo que pones al mes al plazo del perfil, el mismo de la tarjeta del mapa (16-dic-2026, decisión de Fabrizio).
  // LA REGLA DE COMPRAR, UNA SOLA VEZ POR CARGA (tanda 5, 16-dic-2026): el mismo booleano decide Guardados, el número grande, el aviso
  // sin oferta y los grises del mapa.
  const regla = await reglaEncendida(admin, user.id);
  const reglaGuardados = regla
    ? { aporte: await aporteDelPerfil(admin, user.id).catch(() => null), plazo: await plazoDelPerfil(admin, user.id).catch(() => null) }
    : null;
  const [mapa, portada, sinOferta, guardados, cfgGuia] = await Promise.all([
    enElMapa.length > 0 ? datosMapaCasa(admin, user.id, enElMapa, undefined, { regla }) : Promise.resolve(null),
    portadaDeptos(null, regla),
    propiaEnSeleccion ? Promise.resolve(null) : leerAvisoSinOferta(admin, user.id, perfilPersona.perfilLtr, new Date(), regla),
    guardadosParaCasa(admin, user.id, reglaGuardados).catch(() => []),
    leerConfigGuia(admin).catch(() => null),
  ]);
  const totalNoche = portada.noche?.convienen ?? null;
  // LA PUERTA A EXPLORAR (02-nov-2026, explorar/puerta-correos.ts): bajo la selección, la línea de los correos con el número
  // único de la noche y el enlace con los filtros de su perfil (el del primer bloque que se dibuja). Sin selección con deptos
  // la dibuja la primera selección (PrimeraSeleccion), que es la que se muestra.
  const bloques = hayDeptos(sel) ? bloquesEnOrden(sel) : [];
  const filasPuerta = bloques.flatMap((b) => b.filas.map((f) => f.reemplazo ?? f.item));
  const lineaPuerta = bloques.length > 0 ? lineaConvienen(convienenEnSeleccion(filasPuerta), totalNoche, traeAjustar(filasPuerta)) : null;
  const consultaPuerta = bloques[0]?.bloque === "corto" ? consultaExplorar(perfilPersona.perfilStr, { modalidad: "str" }) : consultaExplorar(perfilPersona.perfilLtr ?? perfilPersona.perfil, { modalidad: "ltr" });
  const lineaSel = [lineaBusqueda({ comunas: pb.comunas, dormitorios: pb.dormitorios, precioMinUf: pb.precioMinUf, precioMaxUf: pb.precioMaxUf }), lineaRenueva(pb.horizonte)].filter(Boolean).join(" · ");

  // «INFORMES REALIZADOS», plegados al final: la misma lista de siempre (archive.tsx), por fecha, con búsqueda y filtros en
  // la URL (`?q=&mod=&v=&o=&page=&group=&open=`); con un filtro puesto, la fila llega abierta.
  const params = parseParams(searchParams);
  const filtros = { userId: user.id, q: params.q || undefined, modalidad: params.mod, veredicto: params.v, origen: params.origen };
  const tope = (params.page + 1) * PAGE_SIZE;
  const [stats, planoMotor, todasMotor] = informes > 0
    ? await Promise.all([
        fetchDashboardStats(supabase, user.id),
        params.group ? Promise.resolve(null) : queryDashboardRows(supabase, { ...filtros, sort: "fecha", dir: "desc", page: 0, pageSize: tope }),
        params.group ? fetchAllUnits(supabase, filtros) : Promise.resolve(null),
      ])
    : [null, null, null];
  // CON LA REGLA DE COMPRAR (tanda 7, segunda parte): el informe creado con la regla dice en el panel su nivel, sin puntaje.
  const nivelesRegla = regla && (todasMotor || planoMotor) ? await nivelesDeRegla(admin, user.id, (todasMotor ?? planoMotor?.rows ?? []).map((r) => r.id)) : {};
  const todas = todasMotor ? conNivel(todasMotor, nivelesRegla) : null;
  const plano = planoMotor ? { ...planoMotor, rows: conNivel(planoMotor.rows, nivelesRegla) } : null;
  const agrupacion = todas ? agruparPorPropiedad(todas, params.sort, params.dir) : null;
  const itemsVisibles = agrupacion ? agrupacion.slice(0, tope) : undefined;
  const filasPagina = plano?.rows ?? [];
  const totalArchivo = todas ? todas.length : (plano?.total ?? 0);
  const hayMas = agrupacion ? (itemsVisibles?.length ?? 0) < agrupacion.length : (plano?.hasMore ?? false);
  const unidadesVisibles = itemsVisibles ? contarUnidades(itemsVisibles) : filasPagina.length;
  const groupIds = (todas ?? filasPagina).map((r) => r.ambas_group_id).filter((g): g is string => Boolean(g));
  const francoIds = (todas ?? filasPagina).filter((r) => r.de_franco).map((r) => r.id);
  const [siblings, origenes] = stats
    ? await Promise.all([fetchAmbasSiblings(supabase, user.id, groupIds), origenDeInformes(admin, user.id, francoIds)])
    : [new Map(), {}];
  const abrirInformes = ["q", "mod", "v", "o", "page", "group", "open"].some((k) => typeof searchParams[k] === "string");

  return (
    <div className="min-h-screen bg-[var(--franco-bg)]">
      <ChipVeredictoTokens />
      <FrescoAlVolver dibujadoAt={dibujadoAt} />
      <AbrirPorAncla />
      <HeaderFranco activo="mis" sesion={{ email: user.email ?? "" }} />

      <div className="mx-auto max-w-[1100px] px-4 pb-16 pt-5 sm:px-6" data-casa="pagina" data-puerta={puerta ?? undefined} style={{ fontFamily: UI }}>
        {/* 1 · el saludo y la píldora del saldo */}
        <div className="ca-cabecera">
          <p className="ca-hola">{CASA.saludo(firstName || null)}</p>
          <span className="ca-pildora" data-casa="saldo" data-saldo={saldo.tipo}>
            {pildora.texto}
            {pildora.planes && <> · <EnlaceCarga href="/pricing" data-casa="planes">{CASA.verPlanes}</EnlaceCarga></>}
          </span>
        </div>
        {sinRegalo && <p className="ca-sin-regalo" data-casa="sin-regalo" data-motivo={sinRegalo}>{SIN_REGALO_COPY[sinRegalo].titulo} {SIN_REGALO_COPY[sinRegalo].bajada}</p>}
        {/* «Nuevo análisis» como botón en la página (25-oct-2026): el header lleva «Explorar» destacado y, con sesión, deja
            «Nuevo análisis» como enlace (en el teléfono, en el menú del avatar); acá sigue a la vista. Con contorno: el
            botón negro de la pantalla es el del header. */}
        <div className="ca-acciones">
          <CtaAnalizar origen="dashboard" className="ca-boton-nuevo">{CASA.nuevoAnalisis}</CtaAnalizar>
        </div>

        {/* 2 · la oferta roja, mientras el ticket viva (con o sin saldo) */}
        {ofertaEnCasa({ ticket, saldo }) && user.created_at && <OfertaCasa cuentaCreadaAt={user.created_at} />}

        {/* 3 · «Invita a alguien», una fila */}
        <div className="ca-invita">
          <InvitaAlguien variante="fila" />
        </div>

        {/* 4 · la selección: el título, la línea del perfil, el mapa y las tarjetas */}
        <section className="ca-seccion" data-casa="seleccion">
          <h2 className="ca-t2">{CASA.seleccion.titulo}</h2>
          {lineaSel && <p className="ca-linea" data-casa="seleccion-linea">{lineaSel}</p>}
          <AvisoSinOferta aviso={sinOferta} />
          {/* EN EL PC, DOS COLUMNAS (03-nov-2026, la pasada real de Fabrizio): el mapa a la izquierda (55 %), con su píldora y
              «Explorar los N de Santiago» debajo, fijo mientras se baja por las tarjetas, que van a la derecha. En el teléfono, uno
              debajo del otro, como siempre (casa.css › .ca-dos). Sin mapa, las tarjetas a lo ancho. */}
          <div className="ca-dos" data-casa="dos-columnas" data-con-mapa={mapa ? "1" : undefined}>
            {mapa && <div className="ca-dos-mapa"><MapaCasa datos={mapa} totalNoche={totalNoche} /></div>}
            <div className="ca-dos-tarjetas"><SeleccionEnCasa sel={sel} autoAnalizar={autoAnalizar} primera={!hayDeptos(sel)} invierteV2={invierteV2} /></div>
          </div>
          <LineaPuertaExplorar linea={lineaPuerta} consulta={consultaPuerta} donde="dashboard" />
        </section>

        {/* 5 · plegados: el perfil, los guardados de Explorar y los informes */}
        <div className="ca-plegadas">
          <PerfilBusquedaCasa
            inicial={{ dormitorios: pb.dormitorios, comunas: pb.comunas, precioMaxUf: pb.precioMaxUf, precioMinUf: pb.precioMinUf, modalidad: pb.modalidad, piePct: pb.piePct, plazoAnios: pb.plazoAnios, horizonte: pb.horizonte }}
            pendientes={pendientes}
            modalidadRespondida={perfilPersona.manual.modalidad != null}
          />
          <GuardadosCasa inicial={guardados} uf={cfgGuia?.uf ?? null} />
          {stats && stats.total > 0 && (
            <FilaPlegada id="informes" titulo={CASA.informes} n={stats.total} marca="informes" abierta={abrirInformes}>
              <div className="ca-informes-cuerpo">
                {/* Comparar (30-sep-2026): con dos o más informes, lado a lado. */}
                {stats.total >= 2 && (
                  <p className="mt-2 text-right">
                    <EnlaceCarga href="/comparar" className="text-[14px] font-semibold text-[var(--franco-text)] underline underline-offset-4" data-lqs="comparar-entrada">
                      {COMPARAR.boton}
                    </EnlaceCarga>
                  </p>
                )}
                <Archive
                  rows={filasPagina}
                  items={itemsVisibles}
                  siblings={siblings}
                  total={totalArchivo}
                  hasMore={hayMas}
                  params={params}
                  stats={stats}
                  unidadesVisibles={unidadesVisibles}
                  origenes={origenes}
                  conRegla={regla}
                />
              </div>
            </FilaPlegada>
          )}
        </div>
      </div>
      <AppFooter variant="informe" />
    </div>
  );
}
