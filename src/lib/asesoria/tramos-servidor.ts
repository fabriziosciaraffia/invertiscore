// ─────────────────────────────────────────────────────────────────────────────
// LAS MARCAS DE LOS PIES MENORES (Parte A, 01-dic-2026): de cada aviso evaluado, si es Comprar con pie 15 % (marca 1) y con pie 10 %
// (marca 2), a 30 años (columnas veredicto_15 / veredicto_10 de la noche; no las de los plazos cortos, que son pie 20 % a 15 años). Paginado (PostgREST corta
// en 1.000) y en memoria de la instancia una hora, como el universo: cambian una vez por noche.
// ─────────────────────────────────────────────────────────────────────────────
import { createServiceClient } from "@/lib/supabase/service";
import { MARCA_10, MARCA_15 } from "./financiamiento";

const PAGINA = 1000;
const VIDA_MS = 3_600_000;
let memo: { t: number; m: Map<string, number> } | null = null;
let enCurso: Promise<Map<string, number>> | null = null;

async function leer(): Promise<Map<string, number>> {
  const sb = createServiceClient();
  const m = new Map<string, number>();
  for (let desde = 0; ; desde += PAGINA) {
    const { data, error } = await sb.from("avisos_evaluados").select("aviso_id, veredicto_15, veredicto_10")
      .or("veredicto_15.eq.COMPRAR,veredicto_10.eq.COMPRAR").order("aviso_id").range(desde, desde + PAGINA - 1);
    if (error) throw new Error(`marcas de los pies menores: ${error.message}`);
    for (const f of data ?? []) m.set(String(f.aviso_id), (f.veredicto_15 === "COMPRAR" ? MARCA_15 : 0) | (f.veredicto_10 === "COMPRAR" ? MARCA_10 : 0));
    if ((data ?? []).length < PAGINA) break;
  }
  return m;
}

export function marcasPiesMenores(): Promise<Map<string, number>> {
  if (memo && Date.now() - memo.t < VIDA_MS) return Promise.resolve(memo.m);
  if (!enCurso) {
    enCurso = leer().then((m) => { memo = { t: Date.now(), m }; return m; }).finally(() => { enCurso = null; });
    enCurso.catch(() => undefined);
  }
  return memo ? Promise.resolve(memo.m) : enCurso;
}
