// ─────────────────────────────────────────────────────────────────────────────
// LA COLUMNA DEL VEREDICTO EN LAS INSCRIPCIONES DE /admin/invierte (tanda 8 de la regla de Comprar, 16-dic-2026, decisión de Fabrizio).
//   · Apagada o en prueba: exactamente lo de hoy, el veredicto y el puntaje que se guardaron al inscribirse («Comprar · 84»).
//   · Encendida para todos (`reglaEnLosMensajes`, como los correos): el nivel de hoy del depto, sin puntaje («Comprar», «Ajustar»,
//     «No conviene»; un Ajustar sin precio objetivo o con rebaja sobre 15 % es «No conviene», como en el mapa). Sin nivel de hoy (un
//     nuevo, o un depto que ya no está en la noche), el veredicto guardado, también sin puntaje.
// Pura: la página lee los niveles (`nivelesPorId`) solo con la regla encendida.
// ─────────────────────────────────────────────────────────────────────────────
import { etiquetaVeredicto } from "@/lib/veredicto-etiqueta";
import type { NivelActivo } from "@/lib/activo/regla-activo";
import { veredictoParaElegir } from "./correos";
import { etiquetaRegla } from "./tarjeta";

export function celdaVeredictoInscripcion(
  f: { veredicto: string | null; score: number | null },
  regla: boolean,
  nivel?: { nivel: NivelActivo; rebajaPct: number | null },
): string {
  if (!regla) return `${f.veredicto ? etiquetaVeredicto(f.veredicto, "frase") : "—"}${f.score != null ? ` · ${f.score}` : ""}`;
  return etiquetaRegla(nivel ? veredictoParaElegir(nivel.nivel, nivel.rebajaPct) : f.veredicto) ?? "—";
}
