// /dev/mi-perfil (15-dic-2026): Mi perfil de inversión con un perfil de muestra, para revisar la pantalla sin cuentas ni escrituras
// (la barra fija de abajo con el aviso de cookies sin responder, entre otras cosas). Sin deptos: la lista de deptos sale del universo
// del mapa y aquí no se lee nada. Gate en el servidor: dev y previews de Vercel sí; producción, 404.
import { notFound } from "next/navigation";
import type { MiPerfil } from "@/lib/asesoria/mi-perfil-servidor";
import { VistaMiPerfil } from "@/app/explorar/perfil/vista";

export const dynamic = "force-dynamic";

const MUESTRA: MiPerfil = {
  tipo: "rentista", topeUF: 4500, plazo: 30, preaprobado: "tramite", deptos: [],
  mejora: { pie: { tipo: "tope", masUF: 400, topeUF: 4900 }, aporte: null, lugar: "en tus comunas", otraRenta: null, preaprobacion: true },
  banco: [], tipoRenta: "contrato", lupa: null, avisos: [], conveniencia: null, interesNuevos: false, soloNuevos: null,
};

export default function DevMiPerfil() {
  if (process.env.NODE_ENV === "production" && process.env.VERCEL_ENV !== "preview") notFound();
  return <VistaMiPerfil m={MUESTRA} />;
}
