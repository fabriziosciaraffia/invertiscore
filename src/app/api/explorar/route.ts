import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { captureApiError } from "@/lib/observabilidad";
import { COMUNAS_DISPONIBLES } from "@/lib/comunas-disponibles";
import { PIE_POR_DEFECTO, PLAZO_POR_DEFECTO, tasaElegidaDe } from "@/lib/deptos/estandar";
import { PIES_EXPLORAR, PLAZOS_EXPLORAR } from "@/lib/explorar/explorar";
import { universoDeLaNoche as esDeLaNoche } from "@/lib/explorar/portal";
import { conRegla, respuestaUniverso, universoYCapaCalculados } from "@/lib/explorar/portal-servidor";
import { clasesReglaDeLaNoche, respuestaDeLaNoche } from "@/lib/explorar/portal-cache";
import { reglaDelPedido, reglaPedidaDe } from "@/lib/regla-comprar/interruptor";
import { parteDelPedido } from "@/lib/explorar/url-noche";
import { almacenDeConfig, esRecalculoEnEspera, TurnosRecalculo } from "@/lib/explorar/turnos-recalculo";

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/explorar?m=ltr&p=20&z=25[&c=Ñuñoa][&s=sello] (28-oct-2026, Explorar como portal): el universo del mapa para una modalidad,
// un pie y un plazo, compacto (portal.ts › UniversoCompacto). Los filtros de comuna, tipología, precio, flujo, fecha y zona
// se aplican en el navegador, al instante.
//   · Arriendo tradicional con un pie y un plazo de la noche: TODO Gran Santiago, de la caché de diez minutos (es el mismo
//     para todos). `c` no se mira. Con pie 20 % o 30 % a 30 años, en el MISMO PEDIDO los − Ajustar que llegan a Comprar
//     negociando (03-nov-2026: se ven de entrada; portal-cache.ts › respuestaDeLaNoche).
//   · Cualquier otro pie o plazo, o renta corta: las comunas de `c` (el navegador las pide de a una, para ir mostrando),
//     calculadas en el momento y guardadas 24 horas. En renta larga, desde el 04-nov-2026, también los − Ajustar de esas comunas
//     (el descuento mínimo a Comprar con esa combinación, mismo tope de la noche), en `negociados`.
// Solo con sesión. NO ESCRIBE NADA de la persona —explorar no toca el perfil ni gasta—; lo calculado queda en `combos`.
// ─────────────────────────────────────────────────────────────────────────────
export const dynamic = "force-dynamic";
// Una comuna grande en una combinación nueva (Santiago, ~6.000 avisos) se calculó en 9 s en producción (24-oct-2026).
export const maxDuration = 60;

const COMUNAS_OK = new Set<string>(COMUNAS_DISPONIBLES as readonly string[]);
/** Comunas por pedido en una combinación calculada (el navegador pide de a una). */
const MAX_COMUNAS_POR_PEDIDO = 3;

export async function GET(request: Request) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "sin-sesion" }, { status: 401 });
  const sp = new URL(request.url).searchParams;
  const modalidad = sp.get("m") === "str" ? "str" : "ltr";
  const pie = Number(sp.get("p") ?? PIE_POR_DEFECTO), plazo = Number(sp.get("z") ?? PLAZO_POR_DEFECTO);
  if (!(PIES_EXPLORAR as readonly number[]).includes(pie) || !(PLAZOS_EXPLORAR as readonly number[]).includes(plazo)) return NextResponse.json({ error: "combinacion" }, { status: 400 });
  // La tasa elegida (30-oct-2026, `ta`): una de la lista; otro valor es «la de hoy». Con ella nada sale de la noche.
  const tasa = tasaElegidaDe(sp.get("ta"));
  if (sp.get("ta") != null && tasa == null) return NextResponse.json({ error: "tasa" }, { status: 400 });
  const q = { modalidad, pie, plazo, tasa } as const;
  try {
    // LA REGLA DE COMPRAR (tanda 3, 13-dic-2026): solo en renta larga y solo si vale para esta persona (interruptor.ts). Apagada, el
    // pedido y la respuesta son los de antes.
    const regla = modalidad === "ltr" ? await reglaDelPedido(createServiceClient(), user.id, reglaPedidaDe(sp.get("r"))) : false;
    if (esDeLaNoche(q)) {
      // La misma forma que lo calculado (RespuestaUniverso): el universo va en `universo`, con su propia tabla de comunas.
      // La noche del sello de la página que pide (`s`), la misma que contó el primer pintado (portal-cache.ts › nocheExplorar).
      // EL PEDIDO PARTIDO (26-nov-2026): sin `parte`, ✓ Comprar y − Ajustar; con `parte=no`, los No conviene.
      return NextResponse.json(await respuestaDeLaNoche(pie, plazo, { sello: sp.get("s"), parte: parteDelPedido(sp), ...conRegla(regla) }), { headers: { "Cache-Control": "private, max-age=300" } });
    }
    const comunas = Array.from(new Set((sp.get("c") ?? "").split(",").map((x) => x.trim()).filter((c) => COMUNAS_OK.has(c))));
    if (comunas.length === 0 || comunas.length > MAX_COMUNAS_POR_PEDIDO) return NextResponse.json({ error: "comunas" }, { status: 400 });
    const admin = createServiceClient();
    const cuenta = { calculados: 0, ms: 0 };
    // EL TOPE Y EL FUSIBLE (04-nov-2026, después de la caída de la base): si hay algo que calcular, un turno de los dos del sitio;
    // lo calculado se guarda dentro del turno, antes de responder (turnos-recalculo.ts). Sin turno: 503 «ocupado» o «pausado».
    // Desde el 25-nov-2026 también en renta corta: todo Ajustar que se ve trae su «Conviene desde UF X» (decisiones 2 y 10).
    const conCapa = true;
    const turnos = new TurnosRecalculo(almacenDeConfig(admin));
    // Con la regla, la clase de cada usado sale de la noche con la regla (no depende de la combinación): lo calculado da lo que se pone al mes.
    const clasesRegla = regla ? await clasesReglaDeLaNoche(pie) : null;
    const { pines, negociados, noConviene } = await universoYCapaCalculados(admin, { ...q, comunas }, new Date(), cuenta, { conCapa, turnos, quien: user.id, ...(clasesRegla ? { clasesRegla } : {}) });
    return NextResponse.json(respuestaUniverso(pines, { ...q, comunas }, cuenta, negociados, noConviene), { headers: { "Cache-Control": "private, max-age=300" } });
  } catch (e) {
    if (esRecalculoEnEspera(e)) return NextResponse.json({ error: e.motivo }, { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "3" } });
    captureApiError(e, { ruta: "GET /api/explorar", operacion: "universo", userId: user.id, extra: { modalidad, pie, plazo, tasa } });
    return NextResponse.json({ error: "interno" }, { status: 500 });
  }
}
