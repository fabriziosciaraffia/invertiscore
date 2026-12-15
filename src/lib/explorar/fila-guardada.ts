// ─────────────────────────────────────────────────────────────────────────────
// LA FILA GUARDADA DE UN AVISO QUE SALIÓ (15-dic-2026; abrir-aviso-servidor.ts la lee). Puro, pero del servidor: tipologiaDe vive junto
// a lecturas de la base, y abrir-aviso.ts lo carga también el navegador. Lo fija el tier ENLACES-MAPA §1c.
// ─────────────────────────────────────────────────────────────────────────────
import { tipologiaDe } from "@/lib/lo-que-sigue/perfil";
import type { DeptoCompartido } from "./compartir";

/** LOS PARECIDOS SIN INFORME (15-dic-2026, decisión de Fabrizio): un aviso que salió del mapa pierde su evaluación, pero su fila sigue
 *  guardada en la base (solo lectura). De ahí salen la comuna, la tipología, los m², las coordenadas y el precio (en UF; si venía en
 *  pesos, con la UF del día): con eso la hoja «ya no está» ofrece parecidos también a quien no tiene informe. Sin comuna, nada. */
export interface FilaGuardadaAviso { comuna?: unknown; dormitorios?: unknown; banos?: unknown; superficie_m2?: unknown; precio?: unknown; moneda?: unknown; lat?: unknown; lng?: unknown }
export function deptoDeFilaGuardada(f: FilaGuardadaAviso | null | undefined, uf: number | null): DeptoCompartido | null {
  if (!f) return null;
  const num = (v: unknown) => (v == null || v === "" ? NaN : Number(v));
  const comuna = typeof f.comuna === "string" && f.comuna.trim() ? f.comuna.trim() : null;
  if (!comuna) return null;
  const dorm = Math.max(0, Math.round(num(f.dormitorios) || 0));
  const precio = num(f.precio), moneda = typeof f.moneda === "string" ? f.moneda.trim().toUpperCase() : "";
  const precioUF = !(precio > 0) ? 0 : moneda === "UF" ? precio : moneda === "CLP" && uf && uf > 0 ? precio / uf : 0;
  const lat = num(f.lat), lng = num(f.lng);
  return { comuna, tipologia: tipologiaDe(dorm, f.banos), m2: Math.round(num(f.superficie_m2) || 0), precioUF: Math.round(precioUF), dormitorios: dorm, lat: Number.isFinite(lat) ? lat : null, lng: Number.isFinite(lng) ? lng : null };
}
