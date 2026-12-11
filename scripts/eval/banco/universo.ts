// El universo sintético del banco: el MISMO de FRANCO-BASE (franco-base-catch-test.ts › universo), copiado porque ese archivo importa
// componentes de pantalla que tsx no carga fuera de Next. Si cambia allá, cambia acá: el banco no depende de cifras de la noche.
import type { Candidato, PlazoMascara } from "../../../src/lib/asesoria/aporte";
import { METRO_STATIONS } from "../../../src/lib/metro-stations";
import type { Ctx } from "../../../src/lib/franco-conversa/base/decidir";
import type { RindeComunas } from "../../../src/lib/franco-conversa/rinde-comunas";

export const UF = 39_700;
export const TASA = 4.1;
const est = (n: string) => METRO_STATIONS.find((s) => s.name === n)!;
function depto(id: string, comuna: string, lat: number, lng: number, dorm: number, precioUF: number, cap: number, flujoPos: boolean, score: number): Candidato {
  const m2 = dorm === 0 ? 30 : dorm === 1 ? 40 : dorm === 2 ? 58 : 78;
  const flujo: Record<PlazoMascara, number | null> = { 30: flujoPos ? 25_000 : -160_000, 25: flujoPos ? 5_000 : -190_000, 20: -230_000, 15: -320_000 };
  return { id, comuna, lat, lng, dormitorios: dorm, precioUF, m2, n: 12, score, arriendo: Math.round((cap * precioUF * UF) / 12), flujo, comprar: { 30: true, 25: true, 20: true, 15: true } };
}
export function universo(): Candidato[] {
  const out: Candidato[] = [];
  const mq = est("Manquehue");
  for (let i = 0; i < 36; i++) {
    const dorm = i < 14 ? 2 : 1;
    out.push(depto(`mq-${String(i + 1).padStart(2, "0")}`, "Las Condes", mq.lat - 0.0012 + (Math.floor(i / 6) * 0.0024) / 5, mq.lng - 0.0012 + ((i % 6) * 0.0024) / 5, dorm, (dorm === 2 ? 4200 : 3300) + i * 20, 0.046 + (i % 5) * 0.001, false, 60 + (i % 10)));
  }
  const ll = est("Los Leones");
  const cLL = { lat: ll.lat - 0.0015, lng: ll.lng - 0.004 };
  const preciosLL = [2500, 2700, 2900, 3100, 3400, 3500, 3600, 3700, 3800, 3900];
  preciosLL.forEach((p, i) => out.push(depto(`ll-${String(i + 1).padStart(2, "0")}`, "Providencia", cLL.lat - 0.0008 + (Math.floor(i / 4) * 0.0016) / 2, cLL.lng - 0.0008 + ((i % 4) * 0.0016) / 3, 2, p, 0.054 + (i % 3) * 0.001, i < 2, 65 + i)));
  const ir = est("Irarrázaval");
  for (let i = 0; i < 15; i++) {
    const dorm = [1, 2, 3][i % 3];
    const cap = 0.055 + (i % 5) * 0.002;
    out.push(depto(`nu-${String(i + 1).padStart(2, "0")}`, "Ñuñoa", ir.lat - 0.003 + (Math.floor(i / 5) * 0.006) / 2, ir.lng - 0.0005 - (i % 5) * 0.0008, dorm, 1900 + dorm * 200 + i * 30, cap, cap >= 0.06, 62 + i));
  }
  return out;
}
/** EL UNIVERSO DEL PERFIL QUE DEJA FUERA (tanda 6): el de siempre más deptos baratos en Santiago centro, para un tope bajo (UF 1.590):
 *  cerca de Santa Lucía le alcanzan todos, cerca de La Moneda algunos, cerca de Inés de Suárez uno, y cerca de Los Leones ninguno. Solo lo
 *  usa la situación «el mapa con un perfil que deja fuera deptos»: las otras siguen con su universo. */
export function universoTope(): Candidato[] {
  const out = universo();
  const sl = est("Santa Lucía");
  [1180, 1250, 1320, 1390, 1440, 1500, 1540, 1580].forEach((p, i) => out.push(depto(`sl-${i + 1}`, "Santiago", sl.lat - 0.0008 + (Math.floor(i / 4) * 0.0016), sl.lng + 0.0012 + (i % 4) * 0.0005, 1, p, 0.062 + (i % 3) * 0.002, true, 70 + i)));
  const lm = est("La Moneda");
  [1310, 1450, 1560, 1880, 2150, 2420].forEach((p, i) => out.push(depto(`lm-${i + 1}`, "Santiago", lm.lat - 0.0006 + (Math.floor(i / 3) * 0.0012), lm.lng - 0.0016 - (i % 3) * 0.0005, i < 3 ? 1 : 2, p, 0.06 + (i % 3) * 0.002, i < 3, 66 + i)));
  const is = est("Inés de Suárez");
  [1520, 2600, 2750].forEach((p, i) => out.push(depto(`is-${i + 1}`, "Providencia", is.lat + 0.0012 + i * 0.0004, is.lng - 0.0004, i === 0 ? 1 : 2, p, 0.058, i === 0, 68 + i)));
  return out;
}
export const ctxTope = (): Ctx => ({ ...ctxBanco(), universo: universoTope() });
/** EL UNIVERSO DE COMPARAR DOS COMUNAS (tanda 8, láminas 18 y 18a): el del perfil que deja fuera más cuatro comunas baratas, nueve deptos
 *  cada una (el rinde de una zona pide MIN_RINDE_ZONA = 8). La Florida y Macul como en la lámina: los mismos precios (el típico empata) y
 *  rinden 5,7 % y 5,6 % (La Florida rinde un poco más); San Miguel y San Joaquín, idénticas (empatan en todo). Con tope UF 1.590 les
 *  alcanzan todos. Solo lo usa la situación «comparación de dos zonas abierta». */
export function universoZonas(): Candidato[] {
  const out = universoTope();
  const precios = [1380, 1400, 1420, 1450, 1480, 1500, 1520, 1550, 1580];
  const comuna = (nombre: string, clave: string, base: string, cap: number) => {
    const s = est(base);
    precios.forEach((p, i) => out.push(depto(`${clave}-${i + 1}`, nombre, s.lat - 0.004 + (i % 3) * 0.003, s.lng - 0.004 + Math.floor(i / 3) * 0.003, 1 + (i % 2), p, cap, true, 66)));
  };
  comuna("La Florida", "lf", "Bellavista de La Florida", 0.057);
  comuna("Macul", "mc", "Macul", 0.056);
  comuna("San Miguel", "sm", "San Miguel", 0.06);
  comuna("San Joaquín", "sj", "San Joaquín", 0.06);
  return out;
}
export const ctxZonas = (): Ctx => ({ ...ctxBanco(), universo: universoZonas() });
export const nuevos = () => [0, 1, 2, 3, 4].map((i) => ({ lat: est("Irarrázaval").lat + 0.001 * i, lng: est("Irarrázaval").lng - 0.001, comuna: "Ñuñoa" }));
/** Lo que rinde cada comuna para la duda (tanda 3b, punto 5): el universo del banco tiene dos comunas con mediana; la ruta recibe las de
 *  todo Santiago (rindeComunas sobre el universo del día). Cifras de muestra, con la forma de RindeComunas. */
export const RINDE_BANCO: Pick<RindeComunas, "porComuna"> = { porComuna: {
  "Estación Central": { capRatePct: 6.8, convienen: 412 }, Santiago: { capRatePct: 6.4, convienen: 1310 }, Independencia: { capRatePct: 6.2, convienen: 298 },
  "Ñuñoa": { capRatePct: 5.9, convienen: 116 }, "Las Condes": { capRatePct: 4.8, convienen: 36 }, Providencia: { capRatePct: null, convienen: 10 } } };
export const ctxBanco = (): Ctx => ({ universo: universo(), uf: UF, tasaPct: TASA, puntoMuertoS: 40, nuevos: nuevos(), rinde: RINDE_BANCO });
