// ─────────────────────────────────────────────────────────────────────────────
// LAS COLUMNAS DE LA VISTA DE COMPARAR (13-dic-2026: salió de comparar-mapa-vista.tsx para que el banco pruebe la MISMA función que dibuja
// la vista, sin cargar el componente). De los pines marcados a las columnas, con lo que dice la tarjeta de cada uno; las cifras de los No
// conviene, cuando hay cuenta, las completa antes conCifrasDelServidor (comparar-mapa.ts).
// ─────────────────────────────────────────────────────────────────────────────
import { capRatePct } from "./explorar";
import { claseDePin, esNegociado, type PinNegociado } from "./capa-negociar";
import type { PinMapa } from "./portal";
import { nombresComparar, type DeptoCmpMapa } from "./comparar-mapa";

/** De los pines marcados a las columnas, con las mismas condiciones en todas (los flujos ya vienen al plazo de la comparación). */
export function columnasComparar(pines: readonly PinMapa[], o: { uf: number | null; flujo: (p: PinMapa) => number | null; lugar: (p: PinMapa) => string | null; codigos?: Readonly<Record<string, number>> }): DeptoCmpMapa[] {
  // Con el código de cada uno (el identificador, 11-dic-2026): «La Moneda · F-48213».
  const nombres = nombresComparar(pines.map((p) => ({ avisoId: p.avisoId, lugar: o.lugar(p), comuna: p.comuna, tipologia: p.tipologia, precioUF: p.precioUF, codigo: o.codigos?.[p.avisoId] ?? null })));
  return pines.map((p) => {
    const clase = claseDePin(p);
    const neg = esNegociado(p) ? (p as PinNegociado).neg.p : null;
    return { avisoId: p.avisoId, nombre: nombres[p.avisoId], dormitorios: p.dormitorios, m2: p.m2, banos: p.banos, precioUF: p.precioUF, arriendo: p.arriendo, rindePct: capRatePct(p.arriendo, p.precioUF, o.uf), flujo: o.flujo(p), clase, score: p.score, convieneDesdeUF: neg };
  });
}
