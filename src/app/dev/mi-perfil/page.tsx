// /dev/mi-perfil (15-dic-2026; láminas 22 a 22e, paso 6, 18-dic-2026): Mi perfil de inversión con filas de muestra de inv_perfiles, para
// revisar la pantalla sin cuentas ni escrituras. Cada caso pasa por la MISMA función que arma la página en el servidor (armarMiPerfil), con
// una tasa y una UF fijas y un universo chico de muestra; los 3 son avisos reales (de los informes de las cuentas de QA) para que la foto de
// la calle se vea. `?caso=`: «completo», «medias» (falta lo que recibe), «faltan» (con tope, sin aporte ni preaprobación dicha), «aprobada»
// (preaprobación aprobada y vigente), «dicha» (dijo «Sí» sin documento), «aporte-cero», «cerca» y «lejos» (no alcanza), «sin-credito»
// (las deudas dejan el tope en cero), «deudas-igual», «edad-igual» y «renta2» (Para afinar). La página no lee la base (las fotos sí, por su
// ruta). «haria» y «haria-medias»: «Lo que haría Franco» con sus razones (lámina 23). Gate en el servidor: dev y previews de Vercel sí; producción, 404.
import { notFound } from "next/navigation";
import type { Candidato } from "@/lib/asesoria/aporte";
import { armarMiPerfil, type MiPerfil } from "@/lib/asesoria/mi-perfil-armar";
import type { AprobadaVigente } from "@/lib/invierte-v2/puente-perfil";
import { VistaMiPerfil } from "@/app/explorar/perfil/vista";
import type { HojaId } from "@/app/explorar/perfil/vista-mi-perfil";
import type { TemaMiPerfil } from "@/lib/asesoria/mi-perfil-temas";

export const dynamic = "force-dynamic";

const MERCADO = { tasaPct: 4.5, uf: 39_600 };
const DETALLE: Record<string, { lugar: string; banos: number; codigo: number }> = {
  "65035bbc-0b95-4042-86be-689070136644": { lugar: "Av. Grecia", banos: 2, codigo: 48213 },
  "c2784d5c-a8f1-47ea-bcde-a762f31decb7": { lugar: "Metro San Miguel", banos: 1, codigo: 51877 },
  "074f3973-ca68-49f5-9f7c-5aa8e05f6345": { lugar: "Barrio Universitario", banos: 1, codigo: 39402 },
};
let n = 0;
const cand = (id: string, comuna: string, dormitorios: number, m2: number, precioUF: number, flujo: number, score: number): Candidato => ({
  id, comuna, lat: -33.40 - (n++) * 0.01, lng: -70.60 - n * 0.01, dormitorios, precioUF, m2, n: 20, score, arriendo: Math.round((precioUF * 39_600 * 0.05) / 12 / 1000) * 1000,
  flujo: { 30: flujo, 25: flujo - 40_000, 20: flujo - 90_000, 15: flujo - 160_000 }, comprar: { 30: true, 25: true, 20: false, 15: false },
});
// Un universo chico de muestra: los 3 reales y otros que convienen, de UF 2.100 a UF 4.800.
const UNIVERSO: Candidato[] = [
  cand("65035bbc-0b95-4042-86be-689070136644", "Ñuñoa", 2, 54, 2900, -95_000, 82),
  cand("c2784d5c-a8f1-47ea-bcde-a762f31decb7", "San Miguel", 2, 50, 2650, -72_000, 80),
  cand("074f3973-ca68-49f5-9f7c-5aa8e05f6345", "Estación Central", 1, 36, 2100, 38_000, 78),
  ...Array.from({ length: 9 }, (_, i) => cand(`muestra-${i}`, ["Ñuñoa", "San Miguel", "Santiago"][i % 3], 2, 55, 3200 + i * 180, -140_000 - i * 20_000, 70)),
];
// «Lo que haría Franco» (lámina 23, parte A): con el universo chico no hay grupos de 15, así que el bloque no sale. `?caso=haria` usa un
// universo de muestra más grande en Ñuñoa y Macul, donde los de un dormitorio rinden 5,4 % y los de dos 4,6 %, y algunos piden más de lo que
// pondría; `?caso=haria-medias`, uno donde solo la plata separa (una tipología y una comuna).
const candR = (id: string, comuna: string, dormitorios: number, precioUF: number, rinde: number, flujo: number, score: number): Candidato => ({
  ...cand(id, comuna, dormitorios, dormitorios === 1 ? 34 : 52, precioUF, flujo, score), arriendo: Math.round((precioUF * MERCADO.uf * rinde) / 12 / 1000) * 1000,
});
const UNIVERSO_HARIA: Candidato[] = [
  ...UNIVERSO,
  ...Array.from({ length: 40 }, (_, i) => candR(`haria-1d-${i}`, i % 2 ? "Macul" : "Ñuñoa", 1, 2000 + i * 15, 0.054, i % 5 ? -60_000 : -160_000, 75)),
  ...Array.from({ length: 40 }, (_, i) => candR(`haria-2d-${i}`, i % 2 ? "Macul" : "Ñuñoa", 2, 2500 + i * 15, 0.046, i % 4 ? -90_000 : -180_000, 72)),
];
const UNIVERSO_MEDIAS: Candidato[] = [
  ...UNIVERSO,
  ...Array.from({ length: 30 }, (_, i) => candR(`medias-${i}`, "Ñuñoa", 2, 2400 + i * 15, 0.05, i % 3 ? -70_000 : -200_000, 74)),
];
// Las dos formas nuevas (revisión de Claude, 19-dic-2026): `?caso=haria-ampliar` busca solo en Las Condes, con 13 que convienen y vecinas que
// suman; `?caso=haria-sindonde`, donde convenga, con una tipología clara y tres comunas que rinden distinto (la línea informativa).
const UNIVERSO_AMPLIAR: Candidato[] = [
  ...UNIVERSO,
  ...Array.from({ length: 13 }, (_, i) => candR(`amp-lc-${i}`, "Las Condes", 2, 2600 + i * 20, 0.045, -120_000, 70)),
  ...Array.from({ length: 70 }, (_, i) => candR(`amp-nu-${i}`, "Ñuñoa", 2, 2300 + i * 10, 0.048, -90_000, 72)),
  ...Array.from({ length: 57 }, (_, i) => candR(`amp-pr-${i}`, "Providencia", 1, 2400 + i * 10, 0.047, -100_000, 71)),
];
const UNIVERSO_SINDONDE: Candidato[] = [
  ...UNIVERSO,
  ...Array.from({ length: 30 }, (_, i) => candR(`sd-1d-${i}`, i % 2 ? "Santiago" : "San Miguel", 1, 1900 + i * 15, 0.056, i % 4 ? -50_000 : -170_000, 74)),
  ...Array.from({ length: 30 }, (_, i) => candR(`sd-2d-${i}`, i % 2 ? "Ñuñoa" : "Macul", 2, 2400 + i * 15, 0.046, i % 3 ? -90_000 : -190_000, 72)),
];
const DICHO = { dicho: { experiencia: true, donde: true, renta: true, pie: true, preaprobado: true }, chips: { montos: { edad: 37 } } };
/** Una fila de muestra de inv_perfiles, completa: los seis datos dichos. */
const FILA: Record<string, unknown> = {
  experiencia: "primera", donde: "comuna", comunas: ["Ñuñoa", "San Miguel", "Estación Central"], renta_liquida_clp: 3_000_000, tipo_renta: "contrato", pie_uf: 720,
  aporte_mensual_clp: 110_000, preaprobado: "no", objetivo: "arriendo", rango_edad: null, otras_cuotas_clp: null, tope_supuestos: DICHO,
};
const APROBADA: AprobadaVigente = { montoUF: 3400, banco: "Banco de muestra", vigenteHasta: "2027-03-01" };

function armar(fila: Record<string, unknown>, aprob: AprobadaVigente | null = null, universo: Candidato[] = UNIVERSO): MiPerfil {
  const m = armarMiPerfil(fila, { m: MERCADO, aprob, enRevision: false, universo, revisados: 19_231 });
  return { ...m, tres: m.tres.map((d) => ({ ...d, lugar: DETALLE[d.id]?.lugar ?? null, banos: DETALLE[d.id]?.banos ?? null, codigo: DETALLE[d.id]?.codigo ?? null })) };
}

function caso(c: string): MiPerfil {
  const conDicho = (d: Record<string, boolean>) => ({ ...DICHO, dicho: d });
  if (c === "haria") return armar({ ...FILA, comunas: ["Ñuñoa", "Macul"], pie_uf: 900 }, null, UNIVERSO_HARIA);
  if (c === "haria-ampliar") return armar({ ...FILA, comunas: ["Las Condes"], pie_uf: 900 }, null, UNIVERSO_AMPLIAR);
  if (c === "haria-sindonde") return armar({ ...FILA, donde: "convenga", comunas: [], pie_uf: 900 }, null, UNIVERSO_SINDONDE);
  if (c === "haria-medias") return armar({ ...FILA, comunas: ["Ñuñoa"], pie_uf: 900 }, null, UNIVERSO_MEDIAS);
  if (c === "medias") return armar({ ...FILA, renta_liquida_clp: null, experiencia: null, aporte_mensual_clp: null, tope_supuestos: conDicho({ donde: true, pie: true }) });
  if (c === "faltan") return armar({ ...FILA, aporte_mensual_clp: null, tope_supuestos: conDicho({ experiencia: true, donde: true, renta: true, pie: true }) });
  if (c === "aprobada") return armar({ ...FILA, pie_uf: 2000, preaprobado: "tengo" }, APROBADA);
  if (c === "dicha") return armar({ ...FILA, preaprobado: "tengo" });
  if (c === "aporte-cero") return armar({ ...FILA, aporte_mensual_clp: 0 });
  if (c === "cerca") return armar({ ...FILA, pie_uf: 420 });
  if (c === "lejos") return armar({ ...FILA, pie_uf: 150 });
  // «Avísame cuando me alcance» sin comunas (parte E): busca cerca del metro.
  if (c === "cerca-metro") return armar({ ...FILA, pie_uf: 420, donde: "metro", comunas: [] });
  if (c === "sin-credito") return armar({ ...FILA, pie_uf: 2000, otras_cuotas_clp: 1_200_000 });
  if (c === "deudas-igual") return armar({ ...FILA, otras_cuotas_clp: 250_000 });
  if (c === "edad-igual") return armar({ ...FILA, tope_supuestos: { ...DICHO, chips: { montos: { edad: 30 } } } });
  if (c === "renta2") return armar({ ...FILA, pie_uf: 2000, otras_cuotas_clp: 0, tope_supuestos: { ...DICHO, compra: "dos", renta2CLP: 1_000_000, tipoRenta2: "contrato" } });
  return armar(FILA);
}

// `?abierta=` abre una fila (experiencia, donde, renta, pie, aporte, preaprobado, deudas, renta2, edad) y `?hoja=` una hoja, para las capturas.
// `?aviso=activo` dibuja «Avísame cuando me alcance» ya pedido (parte E, 19-dic-2026); `?aviso=semanal`, además con la línea de quien ya
// recibía el semanal («Tu correo semanal usa desde ahora este perfil.»).
export default function DevMiPerfil({ searchParams }: { searchParams: { caso?: string; abierta?: string; hoja?: string; calculando?: string; frase?: string; aviso?: string } }) {
  if (process.env.NODE_ENV === "production" && process.env.VERCEL_ENV !== "preview") notFound();
  const m = caso(searchParams.caso ?? "completo");
  return <VistaMiPerfil m={searchParams.aviso === "activo" ? { ...m, aviso: "activo" } : searchParams.aviso === "semanal" ? { ...m, aviso: "activo", avisoSemanal: true } : m} inicial={{ abierta: searchParams.abierta, hoja: searchParams.hoja as HojaId | undefined, calculando: searchParams.calculando === "1", frase: ["pie", "banco", "tres", "plan"].includes(searchParams.frase ?? "") ? (searchParams.frase as TemaMiPerfil) : undefined }} />;
}
