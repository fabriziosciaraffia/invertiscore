import { createClient } from "@supabase/supabase-js";
import { readVeredicto } from "@/lib/results-helpers";
import { veredictoDeBanda } from "@/lib/gate-veredicto-hallazgo";
import { etiquetaVeredicto } from "@/lib/veredicto-etiqueta";
import type { Veredicto } from "@/lib/types";
import { puntajeDe, resultadosPorId } from "@/lib/analysis/resultados-del-informe";
import { getUFValue } from "@/lib/uf";
import { reglaVisibleDeFila } from "@/lib/regla-comprar/compartir-servidor";
import { imagenInforme } from "@/lib/og/imagen-informe";

// En Node, no en edge (05-nov-2026): el puntaje sale del mismo recálculo que el informe (resultados-del-informe.ts), que
// corre el motor. El runtime edge está deprecado en Vercel.

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");

  if (!id) {
    return new Response("Missing id", { status: 400 });
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const { data } = await supabase
    .from("analisis")
    .select("nombre, score, comuna, creator_name, results, pending_payment, user_id")
    .eq("id", id)
    .single();

  // Pendiente de pago (04-nov-2026, lib/informe-bloqueado.ts): sin puntaje ni veredicto en la vista previa.
  if (!data || (data as { pending_payment?: boolean | null }).pending_payment === true) {
    return new Response("Not found", { status: 404 });
  }

  // CON LA REGLA DE COMPRAR (tanda 7, segunda parte): el nivel de la regla y el titular de la portada, sin el Franco Score. El rojo, solo
  // para No conviene (regla del rojo).
  const regla = await reglaVisibleDeFila(supabase, { user_id: (data as { user_id?: string | null }).user_id ?? null, regla: (data.results as { regla?: unknown } | null)?.regla });
  // EL PUNTAJE DE LA PORTADA (05-nov-2026): el mismo recálculo que el informe, no la columna del día en que se creó.
  const delInforme = await resultadosPorId(id, await getUFValue());
  const score = puntajeDe(delInforme?.results) ?? (data.score || 0);
  // Goal 10a (07-sep-2026): el veredicto sale de results.veredicto (el del motor, con
  // gates), no de umbrales sobre el score (los viejos 75/40 ni siquiera eran los del
  // motor). Sin results, la banda del score con los umbrales del motor. Etiqueta única.
  const veredicto = readVeredicto(data.results as Parameters<typeof readVeredicto>[0]) ?? (veredictoDeBanda(score) as Veredicto);
  const verdict = etiquetaVeredicto(veredicto, "banda");
  const verdictColor = veredicto === "COMPRAR" ? "#B0BEC5" : "#C8323C";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const results = (delInforme?.results ?? data.results) as any;
  const flujo = results?.metrics?.flujoNetoMensual;
  const rent = results?.metrics?.rentabilidadBruta;

  return imagenInforme({ creador: data.creator_name ?? null, nombre: data.nombre, comuna: data.comuna, score, verdict, verdictColor, flujo, rent, regla });
}
