// /dev/regla-comprar/og?caso=t7-… (tanda 7, segunda parte): LA IMAGEN PARA COMPARTIR de los casos t7, la misma pieza que /api/og
// (lib/og/imagen-informe.tsx) con el aviso de muestra y su regla. No lee la base. `?caso=…&apagada=1`: la imagen de siempre, para comparar.
// Gate: dev y previews de Vercel sí; producción, 404 (como /dev/regla-comprar).
import { imagenInforme } from "@/lib/og/imagen-informe";
import { etiquetaVeredicto } from "@/lib/veredicto-etiqueta";
import { readVeredicto } from "@/lib/results-helpers";
import type { Veredicto } from "@/lib/types";
import { informeDeMuestra } from "../muestra-t7";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (process.env.NODE_ENV === "production" && process.env.VERCEL_ENV !== "preview") return new Response("Not found", { status: 404 });
  const { searchParams } = new URL(request.url);
  const caso = searchParams.get("caso") ?? "t7-ajustar";
  const { results, regla, comuna } = informeDeMuestra(caso);
  const veredicto = (readVeredicto(results as Parameters<typeof readVeredicto>[0]) ?? "AJUSTA SUPUESTOS") as Veredicto;
  return imagenInforme({
    creador: null,
    nombre: `Depto de muestra en ${comuna}`,
    comuna,
    score: results?.score ?? 0,
    verdict: etiquetaVeredicto(veredicto, "banda"),
    verdictColor: veredicto === "COMPRAR" ? "#B0BEC5" : "#C8323C",
    flujo: results?.metrics?.flujoNetoMensual,
    rent: results?.metrics?.rentabilidadBruta,
    regla: searchParams.get("apagada") ? null : regla,
  });
}
