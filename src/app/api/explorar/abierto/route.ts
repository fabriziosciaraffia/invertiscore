import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import { captureApiError } from "@/lib/observabilidad";
import { COMUNAS_DISPONIBLES } from "@/lib/comunas-disponibles";
import { PIE_ABIERTO, PLAZO_ABIERTO, sinCifras } from "@/lib/explorar/abierto";
import { conRegla, respuestaUniverso, universoYCapaCalculados } from "@/lib/explorar/portal-servidor";
import { sinCifrasNegociados } from "@/lib/explorar/capa-negociar";
import { respuestaDeLaNoche } from "@/lib/explorar/portal-cache";
import { reglaDelPedido, reglaPedidaDe } from "@/lib/regla-comprar/interruptor";
import { parteDelPedido } from "@/lib/explorar/url-noche";

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/explorar/abierto?m=ltr|str[&c=Ñuñoa] (29-oct-2026, la puerta E): el universo del mapa SIN CUENTA. Siempre con pie
// el financiamiento por defecto, 20 % y 30 años (decisión de Fabrizio: sin cuenta, pie y plazo piden registro); la modalidad sí se elige.
//   · SIN CIFRAS: el flujo y el arriendo no viajan (abierto.ts › sinCifras). De ellos salen el flujo, el cap rate y la
//     cuota, que sin cuenta se ven borrosos con un relleno fijo.
//   · Arriendo tradicional: todo Gran Santiago, de la misma caché de diez minutos que con cuenta, y en el MISMO PEDIDO los
//     − Ajustar que llegan a Comprar negociando, sin cifras (03-nov-2026: se ven de entrada, con y sin cuenta).
//   · Renta corta: de a una comuna (el navegador las pide de a una), calculada y guardada 24 horas como con cuenta.
// Es lo mismo para todos: la respuesta se guarda en el CDN diez minutos. Por eso es OTRA RUTA y no /api/explorar sin sesión:
// la de la cuenta trae las cifras y es privada.
// ─────────────────────────────────────────────────────────────────────────────
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const COMUNAS_OK = new Set<string>(COMUNAS_DISPONIBLES as readonly string[]);
const CACHE = "public, max-age=300, s-maxage=600, stale-while-revalidate=600";

export async function GET(request: Request) {
  const sp = new URL(request.url).searchParams;
  const modalidad = sp.get("m") === "str" ? "str" : "ltr";
  const q = { modalidad, pie: PIE_ABIERTO, plazo: PLAZO_ABIERTO } as const;
  try {
    if (modalidad === "ltr") {
      // La noche del sello de la página que pide (`s`): el CDN la guarda por URL, así que cada sello es una entrada aparte.
      // EL PEDIDO PARTIDO (26-nov-2026): sin `parte`, ✓ Comprar y − Ajustar; con `parte=no`, los No conviene. Cada uno, su entrada del CDN.
      // Sin sesión (lugar 19): la regla sin persona —en «prueba» sigue apagada; solo «encendida» la muestra a todos—.
      const regla = await reglaDelPedido(createServiceClient(), null, reglaPedidaDe(sp.get("r")));
      return NextResponse.json(await respuestaDeLaNoche(PIE_ABIERTO, PLAZO_ABIERTO, { sinCifras: true, sello: sp.get("s"), parte: parteDelPedido(sp), ...conRegla(regla) }), { headers: { "Cache-Control": CACHE } });
    }
    const comuna = (sp.get("c") ?? "").trim();
    if (!COMUNAS_OK.has(comuna)) return NextResponse.json({ error: "comunas" }, { status: 400 });
    const cuenta = { calculados: 0, ms: 0 };
    // Las tres clases (25-nov-2026, el mapa con todos los deptos), sin cifras: el color y el precio, nada más.
    const t = await universoYCapaCalculados(createServiceClient(), { ...q, comunas: [comuna] }, new Date(), cuenta, { conCapa: true });
    const r = respuestaUniverso(t.pines, { ...q, comunas: [comuna] }, cuenta, t.negociados, t.noConviene);
    return NextResponse.json({
      ...r, universo: sinCifras(r.universo), ...(r.negociados ? { negociados: sinCifrasNegociados(r.negociados) } : {}), ...(r.noConviene ? { noConviene: sinCifras(r.noConviene) } : {}),
    }, { headers: { "Cache-Control": CACHE } });
  } catch (e) {
    captureApiError(e, { ruta: "GET /api/explorar/abierto", operacion: "universo", extra: { modalidad } });
    return NextResponse.json({ error: "interno" }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
