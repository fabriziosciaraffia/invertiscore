// /dev/regla-comprar (tanda 3 de la regla de Comprar, 13-dic-2026): la tarjeta del mapa, la lista, la comparación y Guardados CON LA REGLA
// ENCENDIDA, con datos armados. Es el camino para revisarlas sin la fila config.regla_comprar (que no existe) y sin tocar producción: no
// lee la base ni escribe nada. Un caso por URL, `?caso=`: dentro · siete · gris · gris-todos · sobra · ajustar · ajustar-sin · no · comparar · comparar-mismo · compartido-comprar · compartido-ajustar · compartido-caido · como-se-calcula (tanda 5) · t6-seleccion · t6-guia · t6-invierte (tanda 6) · t7-comprar · t7-ajustar · t7-por-poco · t7-no · t7-no-15 · t7-freno · t7-cambio · t7-renta-corta · t7-apagada (tanda 7, el informe) · t7-panel (el panel, las tarjetas y la vista previa; la imagen en /dev/regla-comprar/og) · franco-margen · franco-margen-sobra · franco-margen-15 (el margen)
// · lista · guardados · apagada (la tarjeta de hoy, para comparar). Tanda 4 (Franco): franco · franco-20 · franco-mismo · franco-ninguno · franco-apagada. Las cifras
// son de muestra, no de un aviso real.
// Gate en el servidor: dev y previews de Vercel sí; producción, 404 (como /dev/guardados).
import { notFound } from "next/navigation";
import { DemoRegla } from "./demo";
import { DemoFranco } from "./franco";
import { DemoTanda6 } from "./tanda6";
import { DemoTanda7 } from "./tanda7";
import { DemoPanelT7 } from "./panel-t7";
import { DemoTanda9 } from "./tanda9";
import "@/app/explorar/asesoria/asesoria.css";
import "@/app/explorar/explorar.css";
import "@/app/dashboard/casa.css";

export const dynamic = "force-dynamic";

export default function ReglaComprarDemo({ searchParams }: { searchParams: { caso?: string; ms?: string } }) {
  if (process.env.NODE_ENV === "production" && process.env.VERCEL_ENV !== "preview") notFound();
  const caso = searchParams.caso ?? "dentro";
  if (caso.startsWith("franco")) return <DemoFranco caso={caso} />;
  if (caso.startsWith("t6-")) return <DemoTanda6 caso={caso} />;
  if (caso === "t7-panel") return <DemoPanelT7 />;
  if (caso.startsWith("t7-")) return <DemoTanda7 caso={caso} />;
  // Tanda 9 (16-dic-2026): la tasa del mapa en la tarjeta (t9-hoy · t9-30 · t9-20 · t9-20-espera · t9-guardados).
  if (caso.startsWith("t9-")) return <DemoTanda9 caso={caso} ms={searchParams.ms != null && Number.isFinite(Number(searchParams.ms)) ? Number(searchParams.ms) : null} />;
  return <DemoRegla caso={caso} />;
}
