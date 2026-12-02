// ─────────────────────────────────────────────────────────────────────────────
// LA FILA DE LA NOCHE COMO AVISO Y CANDIDATO para la regla del activo (02-dic-2026): lo que usa el cron /api/cron/activo-avisos y su
// ensayo en seco (scripts/analisis/motor-nuevos/41-ensayo-activo.ts). Lo mismo que arma la noche (estandar-deptos ›
// candidatoDeEvaluacion) y el instrumento de los anexos (comun.ts › avisoDeFila, candidatoDeFila).
// ─────────────────────────────────────────────────────────────────────────────
import type { AvisoParaEvaluar, FilaEvaluacion } from "@/lib/avisos/evaluar-aviso";
import type { CandidatoGuia } from "@/lib/guia/guia-servidor";
import { getSugerencias } from "@/lib/services/market-suggestions";

export interface FilaLista { aviso_id: string; evaluado_at: string; activo_at: string | null; activo_version: string | null }
export interface FilaCompleta {
  aviso_id: string; precio_uf: number | string; comuna: string; condicion: "usado" | "nuevo"; antiguedad_anios: number; antiguedad_origen: "ficha" | "supuesta" | "nuevo";
  arriendo: FilaEvaluacion["arriendo"] | null; venta: FilaEvaluacion["venta"] | null; gastos_comunes: number | null; mediana_comuna: unknown | null;
  scraped_properties: { comuna: string | null; lat: number | string | null; lng: number | string | null; superficie_m2: number | string | null;
    dormitorios: number | null; banos: number | null; direccion: string | null; fecha_entrega: string | null; url: string | null };
}
export const COLS_FILA_ACTIVO = "aviso_id, precio_uf, comuna, condicion, antiguedad_anios, antiguedad_origen, arriendo, venta, gastos_comunes, mediana_comuna, scraped_properties!inner(comuna, lat, lng, superficie_m2, dormitorios, banos, direccion, fecha_entrega, url)";

/** La fila como aviso y como candidato de la guía: lo mismo que arma la noche (estandar-deptos › candidatoDeEvaluacion). */
export function avisoYCandidato(f: FilaCompleta): { aviso: AvisoParaEvaluar; candidato: CandidatoGuia } {
  const sp = f.scraped_properties;
  const aviso: AvisoParaEvaluar = {
    id: f.aviso_id, comuna: sp.comuna ?? f.comuna, lat: Number(sp.lat), lng: Number(sp.lng), precioUF: Number(f.precio_uf),
    m2: Number(sp.superficie_m2), dormitorios: Number(sp.dormitorios), banos: Number(sp.banos), condicion: f.condicion,
    direccion: sp.direccion ?? null, fechaEntrega: sp.fecha_entrega ?? null, antiguedadAnios: f.antiguedad_origen === "ficha" ? f.antiguedad_anios : null,
  };
  const candidato: CandidatoGuia = {
    avisoId: aviso.id, distanciaM: 0, comuna: aviso.comuna, lat: aviso.lat, lng: aviso.lng, m2: aviso.m2, dormitorios: aviso.dormitorios,
    banos: aviso.banos || 1, condicion: aviso.condicion, direccion: aviso.direccion, fechaEntrega: aviso.fechaEntrega, url: sp.url,
    precioUF: aviso.precioUF, antiguedadAnios: aviso.antiguedadAnios, antiguedadOrigen: f.antiguedad_origen,
    arriendo: f.arriendo, venta: f.venta, gastosComunes: f.gastos_comunes, medianaComuna: f.mediana_comuna ?? null,
  } as CandidatoGuia;
  return { aviso, candidato };
}


/** El valor del radio en UF: la venta usada cerca. Usados: la que la noche guardó si salió del radio (como el anexo 6). Nuevos: la
 *  de usados a 800 m, en vivo (solo lectura). */
export async function radioDeFila(f: FilaCompleta, aviso: AvisoParaEvaluar, uf: number): Promise<number | null> {
  if (f.condicion === "usado") {
    const v = f.venta as { fuente?: string; precioM2UF?: number } | null;
    return v?.fuente === "radio" && typeof v.precioM2UF === "number" ? v.precioM2UF * aviso.m2 : null;
  }
  if (!Number.isFinite(aviso.lat) || !aviso.lat) return null;
  const s = await getSugerencias(aviso.comuna, aviso.m2, aviso.dormitorios, aviso.precioUF, aviso.lat, aviso.lng, 800, "venta", "usado").catch(() => null);
  return s && s.source === "radio" && typeof s.precioM2 === "number" ? (s.precioM2 / uf) * aviso.m2 : null;
}
