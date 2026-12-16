// ─────────────────────────────────────────────────────────────────────────────
// LA IMAGEN PARA COMPARTIR UN INFORME (1200 × 630), sacada de /api/og (tanda 7 de la regla de Comprar, segunda parte, 15-dic-2026) para
// que la misma pieza se dibuje desde la ruta pública (con la fila) y desde /dev/regla-comprar/og (con los casos t7, sin leer la base).
// Con la regla: «El veredicto de Franco», el nivel y el titular de la portada, sin el Franco Score. Sin ella, la de siempre.
// ─────────────────────────────────────────────────────────────────────────────
import { ImageResponse } from "next/og";
import { fmtPct } from "@/components/analysis/utils";
import { COMPARTIR_REGLA, nivelVisible, titularRegla, type ReglaInforme } from "@/lib/regla-comprar/informe";

export interface DatosImagenInforme {
  creador: string | null;
  nombre: string;
  comuna: string;
  score: number;
  verdict: string;
  verdictColor: string;
  flujo: number | null | undefined;
  rent: number | null | undefined;
  regla: ReglaInforme | null;
}

export function imagenInforme(datos: DatosImagenInforme): ImageResponse {
  return new ImageResponse(elementoImagenInforme(datos), { width: 1200, height: 630 });
}

/** El elemento de la imagen (lo que ImageResponse convierte en PNG). */
export function elementoImagenInforme({ creador, nombre, comuna, score, verdict, verdictColor, flujo, rent, regla }: DatosImagenInforme) {
  return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          width: "1200px",
          height: "630px",
          backgroundColor: "#0F0F0F",
          color: "#FAFAF8",
          padding: "60px",
          fontFamily: "sans-serif",
        }}
      >
        {/* Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%" }}>
          <div style={{ display: "flex", fontSize: "24px", opacity: 0.5 }}>refranco.ai</div>
          {creador ? (
            <div style={{ display: "flex", fontSize: "20px", opacity: 0.6 }}>
              Análisis de {creador}
            </div>
          ) : null}
        </div>

        {/* Score */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            flex: 1,
          }}
        >
          {regla ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
              <div style={{ display: "flex", fontSize: "14px", letterSpacing: "3px", opacity: 0.5, marginBottom: "8px", textTransform: "uppercase" as const }}>
                {COMPARTIR_REGLA.rotulo}
              </div>
              <div data-og="regla" style={{ display: "flex", fontSize: "96px", fontWeight: "bold", lineHeight: 1, color: nivelVisible(regla) === "No conviene" ? "#C8323C" : "#FAFAF8" }}>
                {COMPARTIR_REGLA.nivel[nivelVisible(regla)]}
              </div>
              <div style={{ display: "flex", fontSize: "28px", marginTop: "16px", maxWidth: "960px", textAlign: "center" as const, justifyContent: "center" }}>{titularRegla(regla)}</div>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
              <div style={{ display: "flex", fontSize: "14px", letterSpacing: "3px", opacity: 0.5, marginBottom: "8px", textTransform: "uppercase" as const }}>
                Franco Score
              </div>
              <div style={{ display: "flex", fontSize: "120px", fontWeight: "bold", lineHeight: 1 }}>{score}</div>
              <div style={{ display: "flex", fontSize: "28px", fontWeight: "bold", color: verdictColor, marginTop: "8px", letterSpacing: "2px" }}>
                {verdict}
              </div>
            </div>
          )}
          <div style={{ display: "flex", fontSize: "24px", marginTop: "16px", opacity: 0.8 }}>{nombre}</div>
        </div>

        {/* Footer metrics */}
        <div style={{ display: "flex", justifyContent: "center", gap: "60px", opacity: 0.7 }}>
          {flujo != null ? (
            <div style={{ display: "flex", fontSize: "18px" }}>
              Flujo: {flujo >= 0 ? "+" : ""}{Math.round(flujo / 1000)}K/mes
            </div>
          ) : null}
          {rent != null ? (
            <div style={{ display: "flex", fontSize: "18px" }}>Rent: {fmtPct(rent, 1)}</div>
          ) : null}
          <div style={{ display: "flex", fontSize: "18px" }}>{comuna}</div>
        </div>
      </div>
  );
}
