// /dev/mi-perfil (15-dic-2026; los casos del paso 4, 17-dic-2026): Mi perfil de inversión con perfiles de muestra, para revisar la
// pantalla sin cuentas ni escrituras. `?caso=` elige uno: «medias» (a medias, sin aporte), «completo» (con aporte), «aprobada» (con
// preaprobación aprobada y vigente), «sin-deptos» (ningún depto calza), «sin-tope» y «sin-pie». El chip del tipo de perfil: «completo» es Primer paso, «aprobada»
// Rentista; «a medias» no lo tiene (objetivo pendiente). Las cifras del tope salen de la misma
// cuenta que usa la página (cuentasDelTope) con una tasa y una UF fijas; los deptos son avisos reales con cifras de muestra. La página no lee la base (las fotos sí, por su ruta). Gate en el
// servidor: dev y previews de Vercel sí; producción, 404.
import { notFound } from "next/navigation";
import type { MiPerfil } from "@/lib/asesoria/mi-perfil-servidor";
import { cuentasDelTope } from "@/lib/asesoria/mi-perfil-cuentas";
import { VistaMiPerfil } from "@/app/explorar/perfil/vista";

export const dynamic = "force-dynamic";

const MERCADO = { tasaPct: 4.5, uf: 39_600 };
const PERFIL = { rentaCLP: 3_000_000, tipoRenta: "contrato" as const, pieUF: 720, edad: 37 };
// Avisos reales (de los informes de las cuentas de QA, los mismos de /dev/mis-deptos), para que la foto de la calle se vea; las cifras
// son las de la lámina 16a.
const TRES: MiPerfil["tres"] = [
  { id: "65035bbc-0b95-4042-86be-689070136644", comuna: "Ñuñoa", lugar: "Av. Grecia", dormitorios: 2, banos: 2, m2: 54, precioUF: 2900, flujo: -95_000 },
  { id: "c2784d5c-a8f1-47ea-bcde-a762f31decb7", comuna: "San Miguel", lugar: "Metro San Miguel", dormitorios: 2, banos: 1, m2: 50, precioUF: 2650, flujo: -72_000 },
  { id: "074f3973-ca68-49f5-9f7c-5aa8e05f6345", comuna: "Estación Central", lugar: "Barrio Universitario", dormitorios: 1, banos: 1, m2: 36, precioUF: 2100, flujo: -38_000 },
];

function caso(c: string): MiPerfil {
  const tope = cuentasDelTope(PERFIL, 3010, MERCADO);
  const base: MiPerfil = {
    estado: "con_tope", tope, aprobada: false, dentro: 214, urlAlcanzan: "/explorar?h=3010&solo=1",
    aporte: null, tipoRenta: "contrato", rentaCLP: PERFIL.rentaCLP, pieUF: PERFIL.pieUF, preaprobado: "no", tasaPct: MERCADO.tasaPct,
    // A medias: el objetivo sigue pendiente y no dijo su experiencia, así que no hay chip del tipo de perfil.
    tipoPerfil: null,
    tres: TRES,
    noConviene: [
      { k: "caro", precioUF: 4000, poneCLP: 280_000, aporte: null, topeUF: 3010 },
      { k: "rinde", dormitorios: 1, comuna: "Las Condes", rindePct: 3.6 },
    ],
    mejoras: [{ k: "pie", masUF: 100, deptos: 40, topeUF: 3090 }, { k: "preaprobacion" }],
  };
  if (c === "completo") return { ...base, aporte: 110_000, tipoPerfil: "primer_paso", noConviene: [{ ...base.noConviene[0], aporte: 110_000 } as MiPerfil["noConviene"][number], base.noConviene[1]] };
  if (c === "aprobada") {
    const t = cuentasDelTope(PERFIL, 3400, MERCADO);
    return { ...base, aporte: 110_000, tipoPerfil: "rentista", tope: t, aprobada: true, preaprobado: "tengo", dentro: 287, urlAlcanzan: "/explorar?h=3400&solo=1", mejoras: [{ k: "pie", masUF: 100, deptos: 31, topeUF: 3500 }] };
  }
  if (c === "sin-deptos") return { ...base, aporte: 0, dentro: 0, tres: [], noConviene: [], mejoras: [{ k: "pie", masUF: 100, deptos: 0, topeUF: 3090 }, { k: "preaprobacion" }] };
  if (c === "sin-tope") return { ...base, estado: "sin_tope", tope: null, dentro: null, urlAlcanzan: null, rentaCLP: null, tres: [], noConviene: [], mejoras: [] };
  if (c === "sin-pie") return { ...base, estado: "sin_pie", tope: null, dentro: null, urlAlcanzan: null, pieUF: 0, tres: [], noConviene: [], mejoras: [] };
  return base;
}

export default function DevMiPerfil({ searchParams }: { searchParams: { caso?: string } }) {
  if (process.env.NODE_ENV === "production" && process.env.VERCEL_ENV !== "preview") notFound();
  return <VistaMiPerfil m={caso(searchParams.caso ?? "medias")} />;
}
