// ─────────────────────────────────────────────────────────────────────────────
// LA MARCA «f.» SIN FONDO (asesoría e2, 30-nov-2026, pedido de Fabrizio: «el wordmark "F." sin fondo negro»). La «f» del wordmark
// (Source Serif 4 Bold, la letra que el contrato de diseño reserva para la marca) y el punto en Signal Red, sobre lo que haya detrás: la
// barra con degradado del mapa en el teléfono, la de Mi perfil de inversión y el botón negro de Franco. Reemplaza al ícono cuadrado.
// ─────────────────────────────────────────────────────────────────────────────
export function MarcaF({ tamano = 28, color = "#FFFFFF" }: { tamano?: number; color?: string }) {
  return (
    <span className="font-heading" aria-hidden="true" data-marca="f"
      style={{ display: "inline-flex", alignItems: "baseline", fontSize: tamano, fontWeight: 700, lineHeight: 1, color, letterSpacing: "-0.02em" }}>
      f<span style={{ color: "var(--signal-red, #C8323C)", marginLeft: "0.02em" }}>.</span>
    </span>
  );
}
