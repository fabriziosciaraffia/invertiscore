import type { Metadata } from "next";
import Link from "next/link";
import { HeaderFranco } from "@/components/chrome/HeaderFranco";
import { AppFooter } from "@/components/chrome/AppFooter";
import LeverageSection from "@/components/leverage-section";
import { CtaAnalizar } from "@/components/CtaAnalizar";
import { TIEMPO_ANALISIS } from "@/lib/stats";

export const metadata: Metadata = {
  title: "Aprende a invertir en departamentos",
  description:
    "Guías prácticas para invertir en departamentos en Chile: rentabilidad, flujo de caja, plusvalía y apalancamiento. Explicado claro, con números reales, sin humo.",
  alternates: { canonical: "/aprende" },
};

export default function AprendePage() {
  return (
    <div className="min-h-screen bg-[var(--franco-bg)]">
      <HeaderFranco />

      {/* Page title */}
      <div className="max-w-[640px] mx-auto px-6 pt-16 md:pt-24 pb-10">
        <h1 className="font-ui font-bold text-3xl md:text-4xl text-[var(--franco-text)]">
          Aprende
        </h1>
        <p className="font-body text-[15px] text-[var(--franco-text-secondary)] mt-3">
          Guías prácticas para invertir en departamentos en Chile
        </p>
      </div>

      {/* Article card */}
      <div className="max-w-[640px] mx-auto px-6 pb-12">
        <Link
          href="#articulo-apalancamiento"
          className="block rounded-2xl border border-[var(--franco-border)] bg-[var(--franco-card)] p-6 hover:border-[var(--franco-border-hover)] transition-colors"
        >
          <p className="font-mono text-[9px] text-[#C8323C] uppercase tracking-[0.1em] mb-2">
            GUÍA
          </p>
          <h2 className="font-ui font-bold text-lg text-[var(--franco-text)]">
            ¿Por qué invertir en un depto que pierde plata cada mes?
          </h2>
          <p className="font-body text-[13px] text-[var(--franco-text-secondary)] mt-2 leading-relaxed">
            El flujo negativo no es toda la historia. Entiende cómo el apalancamiento transforma $24M en $80M+ de patrimonio en 10 años.
          </p>
        </Link>
      </div>

      {/* Article content */}
      <div id="articulo-apalancamiento">
        <LeverageSection />
      </div>

      {/* Bottom CTA */}
      <div className="bg-[var(--franco-card)] border-t border-[var(--franco-border)] py-14 text-center px-6">
        <p className="font-ui font-bold text-xl text-[var(--franco-text)] mb-2">
          ¿Quieres saber si tu depto vale la pena?
        </p>
        <p className="font-body text-sm text-[var(--franco-text-secondary)] mb-6">
          Ingresa los datos y Franco te dice la verdad {TIEMPO_ANALISIS}.
        </p>
        <CtaAnalizar origen="aprende"
          className="inline-block bg-[var(--franco-text)] text-[var(--franco-card)] font-body text-[15px] font-semibold px-8 py-3.5 rounded-lg hover:opacity-90 transition-opacity"
        >
          Analiza gratis →
        </CtaAnalizar>
      </div>

      {/* Footer */}
      <AppFooter variant="rich" />
    </div>
  );
}
