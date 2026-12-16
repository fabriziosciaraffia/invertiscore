import type { Metadata } from "next";
import { HeaderFranco } from "@/components/chrome/HeaderFranco";
import { AppFooter } from "@/components/chrome/AppFooter";
import { CtaAnalizar } from "@/components/CtaAnalizar";

export const metadata: Metadata = {
  title: "Sobre Franco",
  description:
    "Qué es Franco: análisis independiente de inversión inmobiliaria en Chile, sin conflictos de interés. Franco gana cuando decides bien, no cuando compras.",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-[var(--franco-bg)]">
      <HeaderFranco />

      {/* Content */}
      <main className="max-w-[640px] mx-auto px-6 py-16 md:py-24">
        <h1 className="font-ui font-bold text-3xl md:text-4xl text-[var(--franco-text)]">
          Sobre Franco
        </h1>

        <div className="mt-8 space-y-6 font-body text-[15px] text-[var(--franco-text)] leading-relaxed">
          <p>
            Franco nació de una frustración: los números de una cotización no cuentan la historia completa.
          </p>
          <p>
            Somos una herramienta independiente de análisis de inversión inmobiliaria en Chile. Nuestro modelo es simple: ganamos cuando tú decides bien, no cuando compras.
          </p>
          <p>
            Usamos datos públicos del Banco Central, SII e información de mercado para mostrarte los números reales — sin maquillaje, sin conflictos de interés.
          </p>
          <p className="text-[var(--franco-text-secondary)]">
            Franco es un proyecto de refranco.ai — real estate en su estado más franco.
          </p>
        </div>

        <div className="mt-12">
          <CtaAnalizar origen="about"
            className="inline-block bg-[var(--franco-text)] text-[var(--franco-card)] font-body text-[15px] font-semibold px-8 py-3.5 rounded-lg hover:opacity-90 transition-opacity"
          >
            Analizar un departamento →
          </CtaAnalizar>
        </div>
      </main>

      {/* Footer */}
      <AppFooter variant="rich" />
    </div>
  );
}
