// /dev/invierte-v2/perfil (02-dic-2026, etapa 1 bis): el perfil de inversión de Invierte con datos de muestra, para revisar en pantalla
// «¿Dónde buscamos?» de quien eligió «Cerca del metro» en el chat (el cuarto chip solo le aparece a esa persona), sin cuentas ni escrituras.
//   ?donde=cerca (por defecto) | comuna | convenga | metro
// Gate en el servidor: dev y previews de Vercel sí; producción, 404.
import { notFound } from "next/navigation";
import { MarcoInvierte } from "@/components/invierte-v2/MarcoInvierte";
import { PerfilForm } from "@/components/invierte-v2/PerfilForm";
import { DONDES, PERFIL_COPY, type Donde } from "@/lib/invierte-v2/perfil";

export const dynamic = "force-dynamic";

export default function PerfilDemo({ searchParams }: { searchParams: { donde?: string } }) {
  if (process.env.NODE_ENV === "production" && process.env.VERCEL_ENV !== "preview") notFound();
  const donde: Donde = (DONDES as readonly string[]).includes(searchParams.donde ?? "") ? (searchParams.donde as Donde) : "cerca";
  return (
    <MarcoInvierte volver="/invierte" pantalla="perfil" layout="formulario" cabecera={PERFIL_COPY.titulo} pc={{ sesionEmail: "muestra@ejemplo.cl", invierte: true }} miInversion>
      <PerfilForm inicial={{
        comunas: ["Pedro Aguirre Cerda", "Estación Central"], donde, deEntrada: "Pedro Aguirre Cerda", dePerfil: ["Estación Central"], pieSugeridoUF: 900,
        objetivo: "arriendo", preocupaciones: ["no_arriende"], preaprobado: "no", montoPreaprobadoUF: null, pieTiene: null, rentaCLP: 3_500_000,
        otrasCuotasCLP: 0, noDiceRenta: false, puedeSubirPreaprobacion: true,
      }} />
    </MarcoInvierte>
  );
}
