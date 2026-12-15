// ─────────────────────────────────────────────────────────────────────────────
// El correo del día del lado del servidor (16-oct-2026; las reglas en del-dia.ts). Una fila de `semanal_selecciones` con
// `tipo` = 'del_dia' por cuenta nueva de /deptos, encolada al nacer la cuenta. Cada vuelta (la primera en el momento,
// las siguientes el cron correo-del-dia cada 10 minutos) arma su selección con la MISMA preparación del semanal —su
// perfil manual, el origen sintético, sus comunas y las vecinas, los negociables— y chequea las fichas dentro del cupo
// compartido; cuando se arma (o pasa la hora), manda el correo una sola vez y queda como el semanal de esa semana.
// ─────────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from "@supabase/supabase-js";
import { captureApiError, reportarFalloQuery } from "@/lib/observabilidad";
import { capturarServidor, uuidDeterminista } from "@/lib/posthog-servidor";
import { leerPerfilBusqueda } from "@/lib/perfil-busqueda-servidor";
import { leerSaldo } from "@/lib/casa-saldo";
import { nombreReal } from "@/lib/welcome";
import { sendSemanalEmail } from "@/lib/email";
import { correoSemanal, correoSemanalVacio, textoBusca } from "@/lib/email/correo-semanal";
import { regaloAltaVivo } from "@/lib/regalo-alta-servidor";
import { diaChile } from "@/lib/regalo-alta";
import { enlacesSemanal, itemDe, prepararSeleccion, type ItemSemanal, type PresupuestoFichas } from "./semanal-servidor";
import { leerConfigGuia } from "./guia-servidor";
import { prepararSeleccionStr } from "./semanal-str-servidor";
import { estadoDeFila, type EstadoBloque } from "./semanal-str";
import { elegirSemanal, MEMORIA_SEMANAL_MS, ordenFijo, REGLA_CORTA } from "./semanal";
import { chequearPublicacion, MEMORIA_PUBLICACION_MS, type EstadoPublicacion } from "./publicacion";
import { almacenPublicacion, bajarFicha } from "./ficha-servidor";
import { claveEdificio } from "./ficha-anio";
import type { Candidato } from "./semanal-candidatos";
import type { Evaluado } from "./seleccion";
import { cuandoSeVio, diaRelativo, esCuentaNueva, LECTURAS_POR_VUELTA_DEL_DIA, pasoDelDia, REGLA_DEL_DIA } from "./del-dia";
import { textoRenueva } from "./renovacion";
import { convienenEnSeleccion, traeAjustar } from "@/lib/explorar/puerta-correos";
import { puertaExplorarCorreo } from "@/lib/explorar/puerta-correos-servidor";
import { correoConRegla } from "@/lib/regla-comprar/correos";

const RUTA = "lib/guia/del-dia";

export interface FilaDelDia {
  id: string;
  user_id: string;
  token: string;
  armada_at: string;
  intentos: number;
  /** Lo que la fila ya tiene (23-oct-2026, el orden fijo): cada vuelta respeta el orden de lo que la pantalla mostró. */
  items?: ItemSemanal[] | null;
  items_str?: ItemSemanal[] | null;
}

export const COLUMNAS_DEL_DIA = "id, user_id, token, armada_at, intentos, items, items_str";

/** Encola el correo del día de una cuenta nueva (una fila por cuenta y día). Devuelve la fila, o null si no se pudo. */
export async function encolarDelDia(admin: SupabaseClient, userId: string, ahora: Date = new Date()): Promise<FilaDelDia | null> {
  const semana = diaChile(ahora);
  const { data, error } = await admin.from("semanal_selecciones")
    .insert({ user_id: userId, semana, tipo: "del_dia", estado: "pendiente", items: [], armada_at: ahora.toISOString() })
    .select(COLUMNAS_DEL_DIA).maybeSingle();
  if (data) return data as FilaDelDia;
  // Ya tenía una fila ese día (la cuenta se registró dos veces, o la del semanal): no se duplica.
  if ((error as { code?: string } | null)?.code !== "23505") reportarFalloQuery(error, { ruta: RUTA, operacion: "encolar", userId });
  const { data: previa } = await admin.from("semanal_selecciones").select(COLUMNAS_DEL_DIA).eq("user_id", userId).eq("semana", semana).eq("tipo", "del_dia").maybeSingle();
  return (previa as FilaDelDia | null) ?? null;
}

/** El chequeo del día: la memoria de 24 horas y el cupo de la vuelta. Con `soloMemoria`, lo que ya se vio en la semana. */
function publicadoDelDia(admin: SupabaseClient, presupuesto: PresupuestoFichas, soloMemoria: boolean) {
  const almacen = almacenPublicacion(admin);
  return async (c: Candidato): Promise<EstadoPublicacion> => {
    const r = await chequearPublicacion({ id: c.avisoId, url: c.url, edificio: claveEdificio(c) }, "guia", almacen, bajarFicha, {
      sinLeer: soloMemoria || presupuesto.bloqueada || presupuesto.lecturas >= LECTURAS_POR_VUELTA_DEL_DIA,
      memoriaMs: soloMemoria ? MEMORIA_SEMANAL_MS : MEMORIA_PUBLICACION_MS,
    });
    presupuesto.lecturas += r.lectura?.gets ?? 0;
    if (r.lectura?.leida && r.lectura.motivo === "bloqueo") presupuesto.bloqueada = true;
    return r.estado;
  };
}

type Elegidos = { items: Array<{ c: Candidato; ev: Evaluado; tramo: string }>; estado: EstadoBloque };
/** Los elegidos como ítems, EN EL ORDEN FIJO de lo que la fila ya mostraba (23-oct-2026, semanal.ts › ordenFijo). */
const aItems = (g: Elegidos, previos: ItemSemanal[] | null | undefined): ItemSemanal[] =>
  ordenFijo(previos, g.items.map(({ c, ev, tramo }) => ({ ...itemDe(c, ev), ...(tramo === "vecina" || tramo === "negociar" ? { tramo } : {}) })));

/**
 * Una vuelta del correo del día. «espera»: faltó cupo y todavía hay tiempo (la vuelta siguiente sigue); «enviada»: salió
 * (con deptos o el vacío); «descartada»: se dio de baja, o la cuenta no tiene correo.
 */
export async function procesarDelDia(
  admin: SupabaseClient,
  fila: FilaDelDia,
  cfg: { uf: number; tasa: number },
  sitio: string,
  presupuesto: PresupuestoFichas,
  ahora: Date = new Date(),
): Promise<"enviada" | "espera" | "descartada" | "ya" | "fallida"> {
  const pp = await leerPerfilBusqueda(admin, fila.user_id);
  const descartar = async () => {
    await admin.from("semanal_selecciones").update({ estado: "descartada" }).eq("id", fila.id).is("enviada_at", null);
    return "descartada" as const;
  };
  if (pp.semanalBajaAt) return descartar();
  const [prep, prepStr] = await Promise.all([
    prepararSeleccion(admin, fila.user_id, cfg, { perfilLeido: pp, delDia: true }),
    prepararSeleccionStr(admin, fila.user_id, cfg, pp),
  ]);
  if (prep.tipo === "baja") return descartar();
  const elegir = async (soloMemoria: boolean): Promise<{ largo: Elegidos | null; corto: Elegidos | null }> => {
    const publicado = publicadoDelDia(admin, presupuesto, soloMemoria);
    const largo = prep.tipo === "lista"
      ? await elegirSemanal(prep.p.candidatos, prep.p.evaluar, publicado, prep.p.respaldo, REGLA_DEL_DIA, undefined, prep.p.confirmar)
      : null;
    const corto = prepStr?.tipo === "lista"
      ? await elegirSemanal(prepStr.p.candidatos, prepStr.p.evaluar, publicado, prepStr.p.respaldo, REGLA_CORTA)
      : null;
    return { largo, corto };
  };
  // LA ZONA FALLIDA (02-nov-2026, semanal-str.ts › esZonaFallidaStr): si la zona de renta corta falló dos veces, ese bloque no
  // va —ni título ni texto— y no cuenta para el estado (el elegido de renta corta se descarta: `corto` queda null). Con deptos
  // de renta larga, sale ella sola; si no, la vuelta espera (la cola reintenta) y, al final de las vueltas, este correo no
  // sale: nunca vacío por una falla nuestra. Se mira después de cada elección, porque las vecinas se leen tarde.
  const zonaFallida = (): string[] => (prepStr?.tipo === "lista" ? prepStr.p.zonasFallidas() : []);
  const sinZona = () => zonaFallida().length > 0;
  const sinCortoSiFalla = (x: Awaited<ReturnType<typeof elegir>>) => (sinZona() ? { ...x, corto: null } : x);
  let g = sinCortoSiFalla(await elegir(false));
  const conLargoConDeptos = (x: typeof g) => (x.largo?.items.length ?? 0) > 0;
  const estadoDe = (x: typeof g) => estadoDeFila(
    x.largo?.estado ?? (pp.perfilLtr ? "sin_match" : null),
    sinZona() ? null : x.corto?.estado ?? (prepStr ? "sin_match" : null),
  );
  const minutos = (ahora.getTime() - Date.parse(fila.armada_at)) / 60_000;
  const paso = pasoDelDia({ estado: sinZona() && !conLargoConDeptos(g) ? "pendiente" : estadoDe(g), minutos, vueltas: fila.intentos + 1 });
  // EL ORDEN FIJO (23-oct-2026): el orden que ya vio la persona es el que la fila tiene AHORA —la pantalla escribe los de la
  // noche (rellenarDeLaNoche) después de que la cola encoló y mientras esta vuelta corre—, no el que traía al encolarse. Visto
  // en el QA en WebKit: la primera vuelta partía con la fila vacía y mandaba el correo con los deptos 3 y 4 al revés.
  const { data: actual } = await admin.from("semanal_selecciones").select("items, items_str").eq("id", fila.id).maybeSingle();
  const previos = {
    largo: ((actual?.items ?? fila.items ?? null) as ItemSemanal[] | null),
    corto: ((actual?.items_str ?? fila.items_str ?? null) as ItemSemanal[] | null),
  };
  const columnas = (x: typeof g) => ({
    items: x.largo ? aItems(x.largo, previos.largo) : [],
    items_str: x.corto ? aItems(x.corto, previos.corto) : [],
    estado_str: sinZona() ? "pendiente" as const : x.corto ? x.corto.estado : prepStr ? "sin_match" : null,
    combinacion: prep.tipo === "lista" ? prep.p.combo : null,
    perfil: prep.tipo === "lista" ? prep.p.perfil : pp.perfilLtr,
    origen_analysis_id: prep.tipo === "lista" ? prep.p.origen.analysisId : null,
    combinacion_str: !sinZona() && prepStr?.tipo === "lista" ? prepStr.p.combo : null,
    perfil_str: prepStr?.tipo === "lista" ? prepStr.p.perfil : prepStr?.perfil ?? null,
    origen_str_analysis_id: !sinZona() && prepStr?.tipo === "lista" ? prepStr.p.origen.analysisId : null,
    variante: "tarjetas",
  });
  if (paso === "esperar") {
    const { error } = await admin.from("semanal_selecciones").update({ ...columnas(g), intentos: fila.intentos + 1 }).eq("id", fila.id).is("enviada_at", null);
    reportarFalloQuery(error, { ruta: RUTA, operacion: "esperar", userId: fila.user_id });
    return "espera";
  }
  // Se copó el cupo y pasó la hora: sale con lo que ya se vio publicado (el prechequeo de la noche u otra lectura).
  if (paso === "enviar_lo_visto") g = await elegir(true);
  g = sinCortoSiFalla(g);
  // Se acabaron las vueltas con la zona fallando y sin deptos de renta larga: este correo no sale (saldría vacío, diciendo
  // que no hubo deptos cuando fue una falla nuestra). Queda un error en Sentry con quién y qué comuna.
  if (sinZona() && !conLargoConDeptos(g)) {
    const comunas = zonaFallida();
    captureApiError(new Error(`correo del día sin enviar: la zona de renta corta de ${comunas.join(", ")} siguió fallando`), {
      ruta: RUTA, operacion: "del-dia-renta-corta-sin-envio", userId: fila.user_id, tags: { comunas: comunas.join(",") }, extra: { comunas },
    });
    return descartar();
  }
  return enviarDelDia(admin, fila, { ...columnas(g), estado: estadoDe(g) }, sitio, ahora, paso === "enviar_lo_visto");
}

interface ColumnasDelDia {
  items: ItemSemanal[];
  items_str: ItemSemanal[];
  estado_str: EstadoBloque | "sin_match" | null;
  combinacion: { piePct: number; plazoAnios: number } | null;
  perfil: unknown;
  origen_analysis_id: string | null;
  combinacion_str: { piePct: number; plazoAnios: number } | null;
  perfil_str: unknown;
  origen_str_analysis_id: string | null;
  variante: string;
  estado: EstadoBloque;
}

/** Manda el correo del día una sola vez (la fila se toma antes de mandar; si Resend falla, se suelta) y mide. */
async function enviarDelDia(
  admin: SupabaseClient,
  fila: FilaDelDia,
  col: ColumnasDelDia,
  sitio: string,
  ahora: Date,
  loVisto: boolean,
): Promise<"enviada" | "descartada" | "ya" | "fallida"> {
  const { data: u } = await admin.auth.admin.getUserById(fila.user_id);
  const user = u?.user;
  if (!user?.email) {
    await admin.from("semanal_selecciones").update({ estado: "descartada" }).eq("id", fila.id).is("enviada_at", null);
    return "descartada";
  }
  const { estado, ...guardar } = col;
  const { data: tomada } = await admin.from("semanal_selecciones").update({ ...guardar, estado: "enviada", enviada_at: ahora.toISOString(), intentos: fila.intentos + 1 })
    .eq("id", fila.id).is("enviada_at", null).select("id");
  if ((tomada?.length ?? 0) !== 1) return "ya";

  const deptos = col.combinacion ? col.items : [];
  const cortos = col.combinacion_str ? col.items_str : [];
  const ids = [...deptos, ...cortos].map((d) => d.avisoId);
  const [{ data: pubs }, regaloVence, saldo] = await Promise.all([
    ids.length ? admin.from("publicacion_avisos").select("chequeado_at").in("aviso_id", ids).eq("estado", "publicado") : Promise.resolve({ data: [] as Array<{ chequeado_at: string }> }),
    regaloAltaVivo(admin, fila.user_id, ahora),
    leerSaldo(admin, fila.user_id),
  ]);
  // «Publicados al [hora]»: el chequeo más antiguo de lo que va en el correo.
  const masAntiguo = ((pubs ?? []) as Array<{ chequeado_at: string }>).map((p) => p.chequeado_at).sort()[0] ?? null;
  const enlaces = enlacesSemanal(sitio, fila.token);
  const nombre = nombreReal(user.user_metadata);
  const n = deptos.length + cortos.length;
  const perfil = col.perfil as Parameters<typeof textoBusca>[0] | null;
  const perfilStr = col.perfil_str as Parameters<typeof textoBusca>[0] | null;
  // La puerta a Explorar (02-nov-2026, explorar/puerta-correos.ts): con deptos, con los filtros del perfil del primer bloque;
  // vacío, a la vista global.
  const conDeptos = n > 0 && !!masAntiguo;
  const explorar = await puertaExplorarCorreo(conDeptos
    ? { baseClic: enlaces.boton, de: "del_dia", n: convienenEnSeleccion([...deptos, ...cortos]), regla: correoConRegla(deptos), conAjustar: traeAjustar(deptos), perfil: col.combinacion ? perfil : perfilStr, combo: col.combinacion ?? col.combinacion_str, modalidad: col.combinacion ? "ltr" : "str" }
    : { baseClic: enlaces.boton, de: "del_dia_vacio", n: 0 });
  const correo = conDeptos
    ? correoSemanal({
        variante: "tarjetas",
        nombre,
        busca: perfil ? textoBusca(perfil) : "",
        piePct: (col.combinacion ?? col.combinacion_str)!.piePct,
        plazoAnios: (col.combinacion ?? col.combinacion_str)!.plazoAnios,
        deptos: deptos.map((d) => ({ ...d, url: enlaces.depto(d.avisoId) })),
        largo: !!col.combinacion,
        corto: col.combinacion_str && perfilStr ? {
          deptos: cortos.map((d) => ({ ...d, url: enlaces.depto(d.avisoId) })),
          busca: textoBusca(perfilStr), piePct: col.combinacion_str.piePct, plazoAnios: col.combinacion_str.plazoAnios,
        } : null,
        saldo: saldo.plan ? null : saldo.disponibles,
        conRegalo: false,
        regaloAltaVence: regaloVence,
        renueva: textoRenueva(),
        presentacion: true,
        // «revisados hoy» solo si el chequeo más antiguo fue hoy (05-nov-2026, del-dia.ts › diaRelativo).
        delDia: { publicadosAl: cuandoSeVio(masAntiguo, ahora), dia: diaRelativo(masAntiguo, ahora) },
        urlBoton: enlaces.boton,
        urlTres: enlaces.tres,
        urlBaja: enlaces.baja,
        explorar,
      })
    : correoSemanalVacio({ nombre, presentacion: true, urlPerfil: enlaces.perfil, urlBaja: enlaces.baja, delDia: true, regaloAltaVence: regaloVence, explorar });
  const r = await sendSemanalEmail(user.email, correo, fila.user_id, enlaces.baja, conDeptos ? "del_dia" : "del_dia_vacio");
  if (!r.ok) {
    await admin.from("semanal_selecciones").update({ estado: "pendiente", enviada_at: null }).eq("id", fila.id);
    return "fallida";
  }
  await admin.from("semanal_selecciones").update({ resend_id: r.id, publicados_al: conDeptos ? masAntiguo : null, ...(conDeptos ? {} : { items: [], items_str: [] }) }).eq("id", fila.id);
  void capturarServidor({
    event: "correo_del_dia_enviado", distinctId: fila.user_id, uuid: uuidDeterminista(`correo_del_dia:${fila.id}`),
    properties: { n: conDeptos ? n : 0, lo_visto: loVisto, minutos: Math.round((ahora.getTime() - Date.parse(fila.armada_at)) / 60_000), con_regalo: !!regaloVence, estado },
  }).catch(() => {});
  return "enviada";
}

/**
 * TODA CUENTA NUEVA, POR CUALQUIER PUERTA (20-oct-2026): su correo del día en cola, con la primera vuelta en el momento
 * (las siguientes, el cron correo-del-dia cada 10 minutos). Lo llaman las puertas que crean cuenta —/api/deptos/alta,
 * el reclamo después del código (banner, guía, /entrar), /auth/callback (Google y el enlace del correo) y el ticket del
 * pack—; una cuenta de antes (MINUTOS_CUENTA_NUEVA) no se encola, y una fila del día ya existente no se duplica. Las
 * cuentas de prueba siguen el mismo camino (28-oct-2026): el correo no les llega porque lo frena enviarCorreo, no porque
 * se les quite la fila. Devuelve la fila, o null si no corresponde o no se pudo. Nunca lanza: quien lo llama está en
 * medio de un registro.
 */
export async function encolarPrimeraSeleccion(
  admin: SupabaseClient,
  user: { id: string; created_at?: string | null },
  /** `antes` (25-oct-2026, el alta rápida de /deptos): la primera vuelta espera esto antes de correr —el alta reserva la
   *  fila antes de responder y suelta la vuelta después, cuando el perfil ya está escrito—. */
  deps: {
    sitio: string; enSegundoPlano: (p: Promise<unknown>) => void; ruta: string; antes?: Promise<unknown>;
    /** La vuelta del correo del día; por defecto, procesarDelDia. El tier CUENTAS-PRUEBA la reemplaza. */
    vuelta?: (fila: FilaDelDia) => Promise<unknown>;
  },
  ahora: Date = new Date(),
): Promise<FilaDelDia | null> {
  try {
    if (!esCuentaNueva(user.created_at, ahora)) return null;
    const fila = await encolarDelDia(admin, user.id, ahora);
    if (!fila) return null;
    // Ya hubo una vuelta (la cuenta pasó por dos puertas en el mismo registro): no se repite.
    if (fila.intentos > 0) return fila;
    const vuelta = deps.vuelta ?? (async (f: FilaDelDia) => procesarDelDia(admin, f, await leerConfigGuia(admin), deps.sitio, { lecturas: 0, bloqueada: false }));
    deps.enSegundoPlano((async () => {
      try {
        if (deps.antes) await deps.antes;
        // La cuenta de prueba también (28-oct-2026, decisión de Fabrizio): su fila, su selección y sus botones son los de una
        // real; lo único que no le llega es el correo, y eso lo decide enviarCorreo (correo-destino.ts).
        await vuelta(fila);
      } catch (e) {
        captureApiError(e, { ruta: deps.ruta, operacion: "primera-vuelta", userId: user.id });
      }
    })());
    return fila;
  } catch (e) {
    captureApiError(e, { ruta: deps.ruta, operacion: "encolar-primera-seleccion", userId: user.id });
    return null;
  }
}

/**
 * LA PRIMERA SELECCIÓN EN PANTALLA (20-oct-2026): mientras el correo del día todavía no chequeó fichas, la pantalla muestra
 * los mejores de la evaluación de anoche; para que «Analizar este» valga desde ya —la ruta valida el aviso por el token de
 * la selección—, esos deptos quedan escritos en la fila pendiente del día, con la combinación y el perfil con que se
 * eligieron. Solo sobre una fila pendiente, sin enviar y todavía vacía: si la cola ya armó o mandó, no se pisa nada.
 * Devuelve true si escribió.
 */
export async function rellenarDeLaNoche(
  admin: SupabaseClient,
  fila: { id: string; intentos: number },
  col: { items: ItemSemanal[]; combinacion: { piePct: number; plazoAnios: number }; perfil: unknown; origenAnalysisId: string | null },
): Promise<boolean> {
  if (col.items.length === 0) return false;
  const { data, error } = await admin.from("semanal_selecciones")
    .update({ items: col.items, combinacion: col.combinacion, perfil: col.perfil, origen_analysis_id: col.origenAnalysisId, variante: "tarjetas" })
    .eq("id", fila.id).eq("estado", "pendiente").eq("intentos", fila.intentos).is("enviada_at", null).eq("items", "[]")
    .select("id");
  reportarFalloQuery(error, { ruta: RUTA, operacion: "rellenar-de-la-noche" });
  return (data?.length ?? 0) === 1;
}

/** Las filas del día por mandar, las más antiguas primero. */
export async function delDiaPendientes(admin: SupabaseClient, tope = 50): Promise<FilaDelDia[]> {
  const { data, error } = await admin.from("semanal_selecciones").select(COLUMNAS_DEL_DIA)
    .eq("tipo", "del_dia").eq("estado", "pendiente").is("enviada_at", null).order("armada_at").limit(tope);
  if (error) throw new Error(`del día: ${error.message}`);
  return (data ?? []) as FilaDelDia[];
}
