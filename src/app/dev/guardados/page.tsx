// /dev/guardados (11-dic-2026, avisos mal publicados): la fila «Guardados» del dashboard con dos deptos de muestra, para revisar sin
// cuentas ni escrituras cómo se ve el guardado con el precio por revisar. El primero lleva las cifras del F-10711 de la noche del
// 08-dic-2026 (Santiago, 5D2B, 147 m², UF 3.981, Comprar 87; UF 27,1/m² contra UF 50,7/m² de 154 ventas en su radio: la marca); el segundo, el depto de /dev/popups.
// Las filas salen de guardadoDeFilas, la misma función que la lectura real. «Quitar» llama a la ruta y sin sesión no hace nada.
// Gate en el servidor: dev y previews de Vercel sí; producción, 404.
import { notFound } from "next/navigation";
import { guardadoDeFilas } from "@/lib/explorar/guardados";
import { GuardadosCasa } from "@/app/dashboard/guardados-casa";
import "@/app/dashboard/casa.css";

export const dynamic = "force-dynamic";

const FILAS = [
  { avisoId: "00000000-0000-4000-8000-000000010711", comuna: "Santiago", m2: 147, tipologia: "5D2B", activo: true, informeId: null, resumen: null,
    evaluacion: { precioUF: 3981, veredicto: "COMPRAR", score: 87, flujo: 300_637, arriendo: 1_103_000, venta: { precioM2UF: 50.7, n: 154 } } },
  { avisoId: "00000000-0000-4000-8000-000000048213", comuna: "Providencia", m2: 46, tipologia: "2D1B", activo: true, informeId: null, resumen: null,
    evaluacion: { precioUF: 3275, veredicto: "COMPRAR", score: 88, flujo: 88_363, arriendo: 720_000, venta: { precioM2UF: 74.1, n: 61 } } },
];

export default function GuardadosDemo() {
  if (process.env.NODE_ENV === "production" && process.env.VERCEL_ENV !== "preview") notFound();
  return (
    <main style={{ minHeight: "100dvh", padding: 16, maxWidth: 720, margin: "0 auto" }} data-demo-guardados="1">
      <p style={{ fontSize: 13, opacity: 0.6 }}>/dev/guardados</p>
      <GuardadosCasa inicial={FILAS.map(guardadoDeFilas)} uf={39_600} />
    </main>
  );
}
