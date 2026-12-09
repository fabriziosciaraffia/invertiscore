"use client";

// ─────────────────────────────────────────────────────────────────────────────
// LO QUE EL INFORME COMPRADO MUESTRA ARRIBA (rediseño G, 08-dic-2026, archivo aprobado › «el informe comprado muestra las fotos y lo
// que ve Franco»). Los mismos componentes de la página del depto en Mis deptos: las fotos con flechas y la tarjeta azul «Lo que ve
// Franco» (tres líneas y «Ver todo lo que Franco notó»). Sin la revisión todavía (el tope del día la dejó para la mañana, o se está
// haciendo), la línea del archivo: «Todavía no reviso este depto en detalle. Te aviso aquí cuando lo tenga.». Nunca pide una revisión
// desde el navegador: la trae el servidor (revision-compra-servidor.ts › revisionDelInforme) y solo a quien compró el informe.
// ─────────────────────────────────────────────────────────────────────────────
import type { LecturaFranco } from "@/lib/invierte-v2/lectura-franco";
import { REVISION_COPY } from "@/lib/franco-conversa/depto/revision-compra";
import { FotosDepto } from "@/components/invierte-v2/FotosDepto";
import { LoQueVeFrancoDepto } from "@/components/invierte-v2/LoQueVeFrancoDepto";
import "@/components/invierte-v2/invierte-v2.css";

export function RevisionInforme({ avisoId, fotos, lectura }: { avisoId: string; fotos: number; lectura: LecturaFranco | null }) {
  return (
    <section className="mb-6 flex flex-col gap-3" data-franco-revision={lectura ? "lista" : "pendiente"}>
      {fotos > 0 && <FotosDepto avisoId={avisoId} n={fotos} clase="fr-informe-fotos" />}
      {lectura && lectura.corta?.length
        ? <LoQueVeFrancoDepto avisoId={avisoId} lectura={lectura} />
        : <p className="rounded-2xl border border-[var(--franco-border)] bg-[#E6EDF6] px-4 py-3 text-sm text-[#0F0F0F]" data-franco-revision-texto="pendiente">{REVISION_COPY.pendiente}</p>}
    </section>
  );
}
