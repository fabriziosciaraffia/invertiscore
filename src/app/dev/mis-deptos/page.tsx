// /dev/mis-deptos (15-dic-2026): Mis deptos con filas de muestra (las de las láminas 21 y 21a), para revisar sin cuentas ni escrituras.
//   ?caso=informes (lámina 21: solo informes, uno que ya salió del mapa) · ?caso=mezcla (lámina 21a: una orden que le toca a la persona
//   y dos informes, con pestañas) · ?caso=franco (una orden que lleva Franco: sin botón) · ?caso=largo (nombres y montos largos).
//   La comparación (lámina 15a): ?caso=comparar-dos · comparar-tres · comparar-fuera (uno que ya salió del mapa) · comparar-corta (renta
//   corta) · comparar-orden (uno con orden y otro sin orden: la fila «Precio para ofertar»). Pasan por filasAComparar, como la página.
// Las filas pasan por filasMisDeptos, la misma función que la lectura real. Gate en el servidor: dev y previews de Vercel sí; producción, 404.
import { notFound } from "next/navigation";
import { filasMisDeptos, type FilaInforme, type FilaOrden } from "@/lib/mis-deptos/mis-deptos";
import { VistaMisDeptos } from "@/app/mis-deptos/vista";
import { filasAComparar } from "@/lib/mis-deptos/comparar-mis";

export const dynamic = "force-dynamic";

// Avisos reales (de los informes de las cuentas de QA), para que la foto de la calle se vea; las cifras y los códigos son los de las láminas.
const REALES: Record<number, string> = {
  69173: "65035bbc-0b95-4042-86be-689070136644", 69571: "c2784d5c-a8f1-47ea-bcde-a762f31decb7", 48213: "00a46e5a-9e6c-4bed-9f04-fd12b9741e08",
  51907: "e9fef7a3-41e3-4084-8b2c-248c31569fae", 50211: "074f3973-ca68-49f5-9f7c-5aa8e05f6345", 70001: "eaae8cc7-20a9-40eb-bf3f-4aefac468ce9",
  812345: "5dc3b9d9-0b0c-428f-be1d-e6fd82cf252d", 812346: "00488114-2648-448e-9d94-f7344a9bf3f5",
};
const id = (n: number) => REALES[n] ?? `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const inf = (n: number, p: Partial<FilaInforme>): FilaInforme => ({
  tipo: "informe", avisoId: id(n), modalidad: "larga", informeId: `10000000-0000-4000-8000-${String(n).padStart(12, "0")}`, creado: "2026-12-01T12:00:00Z",
  comuna: "Ñuñoa", lugar: null, codigo: n, dormitorios: 2, banos: 1, m2: 50, veredicto: "comprar", publicado: true,
  cifras: { precioUF: 3000, arriendo: 700_000, rindePct: 7, alMes: 50_000 }, ...p,
});
const orden = (n: number, p: Partial<FilaOrden>): FilaOrden => ({
  tipo: "orden", avisoId: id(n), modalidad: "larga", informeId: null, comuna: "Providencia", lugar: "Pedro de Valdivia", codigo: n, dormitorios: 1, banos: 1, m2: 38,
  veredicto: "comprar", publicado: true, cifras: { precioUF: 2773, arriendo: null, rindePct: null, alMes: 40_000 },
  estado: { chip: "Te toca a ti", tono: "ciruela", titulo: "Haz tu oferta" },
  camino: { actual: 2, total: 6, pasos: ["hecho", "tuyo", "pendiente", "pendiente", "pendiente", "pendiente"], nombre: "Haz tu oferta" }, ...p,
});

const CASOS = {
  informes: () => filasMisDeptos([
    inf(69173, { creado: "2026-12-09T12:00:00Z", comuna: "Ñuñoa", lugar: "Chile España", dormitorios: 3, banos: 2, m2: 90, veredicto: "ajustar", cifras: { precioUF: 6401, arriendo: 1_300_000, rindePct: 6.3, alMes: -120_000 } }),
    inf(69571, { creado: "2026-12-08T12:00:00Z", comuna: "Santiago", lugar: "Parque O'Higgins", dormitorios: 2, m2: 41, cifras: { precioUF: 1350, arriendo: 420_000, rindePct: 9.6, alMes: 90_000 } }),
    inf(48213, { comuna: "Providencia", lugar: "Pedro de Valdivia", dormitorios: 1, m2: 38, publicado: false, cifras: { precioUF: 2773, arriendo: 560_000, rindePct: 6.2, alMes: 20_000 } }),
  ], []),
  mezcla: () => filasMisDeptos([
    inf(48213, { comuna: "Providencia", lugar: "Pedro de Valdivia", dormitorios: 1, m2: 38 }),
    inf(51907, { creado: "2026-12-09T12:00:00Z", comuna: "San Miguel", lugar: "Lo Vial", dormitorios: 4, banos: 3, m2: 110, veredicto: "ajustar", cifras: { precioUF: 6501, arriendo: 1_100_000, rindePct: 5.2, alMes: -300_000 } }),
    inf(50211, { comuna: "Santiago", lugar: "Parque Almagro", dormitorios: 2, banos: 2, m2: 52, cifras: { precioUF: 1992, arriendo: 520_000, rindePct: 8.1, alMes: 60_000 } }),
    inf(70001, { modalidad: "corta", comuna: "Santiago", lugar: "Bellas Artes", dormitorios: 1, m2: 35, cifras: { precioUF: 2400, arriendo: 900_000, rindePct: 11.4, alMes: 150_000 } }),
  ], [orden(48213, {})]),
  franco: () => filasMisDeptos([
    inf(50211, { comuna: "Santiago", lugar: "Parque Almagro", dormitorios: 2, banos: 2, m2: 52 }),
  ], [orden(48213, { estado: { chip: "Franco está en eso", tono: "gris", titulo: "Oferta presentada" }, camino: { actual: 2, total: 6, pasos: ["hecho", "franco", "pendiente", "pendiente", "pendiente", "pendiente"], nombre: "Oferta presentada" } })]),
  largo: () => filasMisDeptos([
    inf(812345, { comuna: "Pedro Aguirre Cerda", lugar: "Avenida Departamental con Club Hípico", dormitorios: 5, banos: 4, m2: 214, veredicto: "no", cifras: { precioUF: 24_999, arriendo: 3_200_000, rindePct: 4.1, alMes: -1_850_000 } }),
    inf(812346, { comuna: "Estación Central", lugar: "Universidad de Santiago", dormitorios: 3, banos: 2, m2: 72, publicado: false }),
  ], []),
} as const;

// Los de la lámina 15a: Pedro de Valdivia y Parque Almagro.
const pdv = (p: Partial<FilaInforme> = {}) => inf(48213, { comuna: "Providencia", lugar: "Pedro de Valdivia", dormitorios: 2, banos: 2, m2: 54, cifras: { precioUF: 2990, arriendo: 620_000, rindePct: 6.6, alMes: 25_000 }, ...p });
const alm = (p: Partial<FilaInforme> = {}) => inf(50211, { comuna: "Santiago", lugar: "Parque Almagro", dormitorios: 2, banos: 2, m2: 52, cifras: { precioUF: 2650, arriendo: 560_000, rindePct: 7.1, alMes: 5_113 }, ...p });
const informeDe = (n: number) => `10000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const COMPARAR: Record<string, () => { filas: ReturnType<typeof filasMisDeptos>; ids: string[] }> = {
  "comparar-dos": () => ({ filas: filasMisDeptos([pdv(), alm()], []), ids: [informeDe(48213), informeDe(50211)] }),
  "comparar-tres": () => ({
    filas: filasMisDeptos([pdv(), alm(), inf(69173, { comuna: "Ñuñoa", lugar: "Chile España", dormitorios: 3, banos: 2, m2: 90, veredicto: "ajustar", cifras: { precioUF: 6401, arriendo: 1_300_000, rindePct: 6.3, alMes: -120_000 } })], []),
    ids: [informeDe(48213), informeDe(50211), informeDe(69173)],
  }),
  "comparar-fuera": () => ({ filas: filasMisDeptos([pdv({ publicado: false }), alm()], []), ids: [informeDe(48213), informeDe(50211)] }),
  "comparar-corta": () => ({
    filas: filasMisDeptos([
      inf(70001, { modalidad: "corta", comuna: "Santiago", lugar: "Bellas Artes", dormitorios: 1, m2: 35, cifras: { precioUF: 2400, arriendo: 900_000, rindePct: 11.4, alMes: 150_000 } }),
      inf(69571, { modalidad: "corta", comuna: "Santiago", lugar: "Parque O'Higgins", dormitorios: 1, m2: 33, cifras: { precioUF: 1350, arriendo: 610_000, rindePct: 13.9, alMes: 95_000 } }),
    ], []),
    ids: [informeDe(70001), informeDe(69571)],
  }),
  "comparar-orden": () => ({
    filas: filasMisDeptos([pdv(), alm()], [orden(48213, { comuna: "Providencia", lugar: "Pedro de Valdivia", dormitorios: 2, banos: 2, m2: 54, oferta: { tipo: "monto", uf: 2650 } })]),
    ids: [informeDe(48213), informeDe(50211)],
  }),
};

export default function MisDeptosDemo({ searchParams }: { searchParams: { caso?: string } }) {
  if (process.env.NODE_ENV === "production" && process.env.VERCEL_ENV !== "preview") notFound();
  const cmp = searchParams.caso ? COMPARAR[searchParams.caso] : undefined;
  if (cmp) {
    const { filas, ids } = cmp();
    return <VistaMisDeptos filas={filas} comparar={filasAComparar(filas, ids)} />;
  }
  const caso = (searchParams.caso && searchParams.caso in CASOS ? searchParams.caso : "informes") as keyof typeof CASOS;
  return <VistaMisDeptos filas={CASOS[caso]()} />;
}
