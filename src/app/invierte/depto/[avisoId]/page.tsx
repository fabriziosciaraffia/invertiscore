import { notFound, redirect } from "next/navigation";
import { createServiceClient } from "@/lib/supabase/service";
import { URL_INVIERTE } from "@/lib/invierte-v2/destino";
import { DEPTO_COPY } from "@/lib/invierte-v2/depto-flujo";
import { leerPaginaDepto } from "@/lib/invierte-v2/depto-pagina-servidor";
import { METADATA_FLUJO, sesionYAcceso } from "@/lib/invierte-v2/paginas";
import { MarcoInvierte } from "@/components/invierte-v2/MarcoInvierte";
import { VistaDepto } from "@/components/invierte-v2/VistaDepto";
import { barraDeptoVa } from "@/lib/franco-conversa/depto/barra-servidor";
import { BarraDeptoPerezosa } from "@/components/franco/BarraDeptoPerezosa";
import { cabeceraDepto, VOLVER_COPY } from "@/lib/franco-conversa/depto/bienvenida";
import { codigosDeAvisos } from "@/lib/explorar/codigo-servidor";

// LA PÁGINA DE UN DEPTO (etapa 3, B1, 21-nov-2026; láminas 4.1 y 4.2): a donde lleva la tarjeta de la base. Solo para sus deptos
// elegidos; otro depto (o uno que dejó de estar entre los suyos) vuelve a /invierte, que decide. Sin acceso: 404. Lo que dibuja vive
// en VistaDepto (la misma que muestra /dev/invierte-v2/depto con datos de muestra).
export const dynamic = "force-dynamic";
export const metadata = METADATA_FLUJO;

export default async function DeptoPage({ params }: { params: { avisoId: string } }) {
  const { user, acceso } = await sesionYAcceso();
  if (!user || !acceso) notFound();
  const p = await leerPaginaDepto(createServiceClient(), user.id, decodeURIComponent(params.avisoId));
  if (!p) redirect(URL_INVIERTE);
  // FRANCO DENTRO DEL DEPTO (parte 1, 06-dic-2026): la barra, en los dispositivos habilitados (el interruptor del chat). No en un depto
  // que no avanzó: ahí la página es otra.
  const conBarra = p.etapa !== "no_avanza" && (await barraDeptoVa(user.id));
  // El código del depto en la cabecera de la hoja de Franco (el identificador, 11-dic-2026).
  const codigo = conBarra ? (await codigosDeAvisos(createServiceClient(), [p.avisoId]).catch(() => ({} as Record<string, number>)))[p.avisoId] ?? null : null;
  return (
    <MarcoInvierte volver={null} pantalla="depto" layout="contenido" cabecera={DEPTO_COPY.cabecera} pc={{ sesionEmail: user.email ?? null, invierte: "inversion" }} miInversion>
      <VistaDepto p={p} />
      {conBarra && <BarraDeptoPerezosa depto={{ aviso: p.avisoId }} info={{ cabecera: cabeceraDepto({ comuna: p.ficha?.comuna ?? p.datos.comuna ?? null, dormitorios: p.datos.dormitorios ?? p.ficha?.dormitorios ?? null, banos: p.datos.banos ?? p.ficha?.banos ?? null, precioUF: p.ficha?.cifras.publicadoUF ?? p.datos.precioUF ?? null, codigo }), veredicto: p.datos.veredicto ?? null, volver: VOLVER_COPY.depto }} />}
    </MarcoInvierte>
  );
}
