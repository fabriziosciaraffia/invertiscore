import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { captureApiError } from "@/lib/observabilidad";
import { capturarServidor, uuidDeterminista } from "@/lib/posthog-servidor";
import { esPuerta } from "@/lib/atribucion-puerta";
import { primerosDeLaCuenta } from "@/lib/deptos/primeros-servidor";
import { reglaEncendida } from "@/lib/regla-comprar/interruptor";
import { nivelesPorId } from "@/lib/regla-comprar/nivel-servidor";
import { itemConNivelDeHoy } from "@/lib/regla-comprar/correos";
import { ticketDeCuentaDisponible } from "@/lib/lo-que-sigue/ticket-cuenta-servidor";
import { datosMapaCasa } from "@/lib/casa/mapa-casa-servidor";
import { clasePinDeItem, MAPA_CASA_PC, MAPA_DENTRO_PC } from "@/lib/casa/mapa-casa";
import { portadaDeptos } from "@/lib/deptos/portada";
import { leerPerfilBusqueda } from "@/lib/perfil-busqueda-servidor";
import { consultaExplorar } from "@/lib/explorar/puerta-correos-filtros";

// GET /api/deptos/primeros (16-oct-2026, la puerta B; 20-oct-2026, todas las puertas): los primeros deptos de la cuenta
// con sesión, para «Estás dentro» al terminar (lib/deptos/primeros-servidor.ts). Mientras el correo del día revisa fichas,
// `revisando` y la pantalla vuelve a preguntar.
// LA MEDICIÓN (20-oct-2026): `primera_seleccion_vista` una vez por cuenta (uuid determinista), con la puerta por la que
// entró —la fijada en el servidor; si todavía no está, la candidata que manda el navegador (`?puerta=`)—, cuántos deptos
// vio y de dónde salieron. Es el paso entre el registro y el primer análisis del panel de activación.
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "sin-sesion" }, { status: 401 });
  const admin = createServiceClient();
  try {
    // El ticket de la cuenta nueva (21-oct-2026, lib/guia/compra-desde-depto.ts): el precio del pack en el aviso sin saldo.
    const [leidos, ticket, regla] = await Promise.all([primerosDeLaCuenta(admin, user.id), ticketDeCuentaDisponible(admin, user), reglaEncendida(admin, user.id).catch(() => false)]);
    // CON LA REGLA PARA LA PERSONA (tanda 6, punto 5): cada depto con su nivel de hoy, sin puntaje (lo guardado no cambia).
    const niveles = regla && leidos.items.length > 0 ? await nivelesPorId(admin, leidos.items.map((i) => i.avisoId)) : null;
    const r = niveles ? { ...leidos, items: leidos.items.map((i) => itemConNivelDeHoy(i, niveles.get(i.avisoId))) } : leidos;
    const sp = new URL(request.url).searchParams;
    const candidata = sp.get("puerta");
    // «Estás dentro» (24-oct-2026, `mapa=1`): el mapa quieto de la selección, solo los pines rojos numerados. La casa
    // (28-oct-2026, `mapa=casa`): el del dashboard para el respaldo de la noche —con los grises, la píldora y el botón con
    // el total de Santiago—, numerado como las tarjetas.
    const pideMapa = sp.get("mapa");
    const conDeptos = r.faltan.length === 0 && r.items.length > 0;
    const conMapa = (pideMapa === "1" || pideMapa === "casa") && conDeptos;
    // LA PUERTA A EXPLORAR (02-nov-2026, explorar/puerta-correos.ts): con deptos, el número único de la noche (el mismo del botón
    // del mapa de la casa) y los filtros de su perfil para el enlace de la línea bajo la selección.
    const [mapa, portada, perfil] = await Promise.all([
      // En el PC, la imagen al tamaño de su columna (03-nov-2026): la de «Estás dentro» (más angosta) o la del dashboard.
      conMapa ? datosMapaCasa(admin, user.id, r.items.map((i) => ({ avisoId: i.avisoId, comuna: i.comuna, clase: clasePinDeItem(i) })), undefined, { grises: pideMapa === "casa", pc: pideMapa === "casa" ? MAPA_CASA_PC : MAPA_DENTRO_PC }).catch(() => null) : Promise.resolve(null),
      conDeptos ? portadaDeptos() : Promise.resolve(null),
      conDeptos ? leerPerfilBusqueda(admin, user.id).catch(() => null) : Promise.resolve(null),
    ]);
    const totalNoche = portada?.noche?.convienen ?? null;
    const explorar = perfil ? consultaExplorar(perfil.perfilLtr ?? perfil.perfil, { combo: r.combinacion, modalidad: "ltr" }) : null;
    void (async () => {
      const { data: atr } = await admin.from("user_attribution").select("puerta").eq("user_id", user.id).maybeSingle();
      const puerta = esPuerta(atr?.puerta) ? atr.puerta : esPuerta(candidata) ? candidata : null;
      await capturarServidor({
        event: "primera_seleccion_vista", distinctId: user.id, uuid: uuidDeterminista(`primera_seleccion:${user.id}`),
        properties: { puerta, n: r.items.length, fuente: r.fuente, faltan: r.faltan.length, con_regalo: !!r.regaloVence, minutos_desde_alta: user.created_at ? Math.round((Date.now() - Date.parse(user.created_at)) / 60_000) : null },
      });
    })().catch(() => {});
    return NextResponse.json({ ...r, ticket, cuentaCreadaAt: ticket ? (user.created_at ?? null) : null, mapa, totalNoche, explorar }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    captureApiError(e, { ruta: "GET /api/deptos/primeros", operacion: "primeros", userId: user.id });
    return NextResponse.json({ error: "interno" }, { status: 500 });
  }
}
