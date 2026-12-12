// ─────────────────────────────────────────────────────────────────────────────
// LA REGLA NUEVA DE COMPRAR · 01 · EL UNIVERSO (12-dic-2026; medición pedida por Fabrizio, docs/motor/regla-comprar-medicion.md).
// Solo lectura. Arma el universo del mapa de hoy y lo guarda en un JSON local (fuera del repo):
//   · USADOS: exactamente los avisos que dibuja el mapa, leídos de la misma función (explorar_mapa_todos, pie 20 y pie 30, todas
//     las comunas, ventana semanal). Ya trae fuera el arriendo sospechoso, el precio bajo el radio y los despublicados.
//   · NUEVOS: el mapa no los dibuja (explorar_mapa_todos pide condicion distinta de 'nuevo'); se leen con los mismos filtros, salvo
//     la condición y la ventana semanal (la obra nueva se relee con otro ritmo: el 12-dic solo 15 de 1.401 estaban en la ventana).
// Para cada aviso, las columnas de la noche y las de la regla del activo de avisos_evaluados. Toda lectura va paginada (.range +
// .order) o por listas de 100 ids. No escribe en ninguna tabla.
// Uso: node --env-file=.env.local --import tsx scripts/analisis/regla-comprar/01-universo.ts <salida.json>
// ─────────────────────────────────────────────────────────────────────────────
import { writeFileSync } from "node:fs";
import { createServiceClient } from "../../../src/lib/supabase/service";
import { COMUNAS_DISPONIBLES } from "../../../src/lib/comunas-disponibles";
import { comunaDeAviso } from "../../../src/lib/guia/semanal-candidatos";
import { VENTANA_SEMANAL_DIAS } from "../../../src/lib/guia/semanal";
import { precioBajoRadio } from "../../../src/lib/avisos/precio-bajo-radio";

const PAGINA = 1000;
const LOTE_IDS = 100;
export const COLS_AE = "aviso_id, precio_uf, comuna, condicion, arriendo, venta, gastos_comunes, contribuciones, veredicto_20, score_20, flujo_20, veredicto_30, score_30, flujo_30, negociar_20, negociar_30, g_empate, tir_sin_deuda_g1, valor_medio_uf, valor_medio_testigo, g_pesimista, g_normal, nivel_activo, rebaja_comprar_pct, rebaja_sobre_15, activo_version, activo_at, evaluado_at, arriendo_sospechoso";

export interface FilaUniverso {
  id: string; comuna: string; condicion: "usado" | "nuevo"; m2: number; dormitorios: number;
  enMapa20: boolean; enMapa30: boolean; ae: Record<string, unknown>;
}

async function main() {
  const salida = process.argv[2];
  if (!salida) throw new Error("falta la ruta de salida");
  const sb = createServiceClient();
  const comunas = [...(COMUNAS_DISPONIBLES as readonly string[])].map(comunaDeAviso);
  const desde = new Date(Date.now() - VENTANA_SEMANAL_DIAS * 864e5).toISOString().replace("Z", "");

  // USADOS: la función del mapa, con pie 20 y con pie 30 (devuelve un solo jsonb: no la corta el tope de 1.000 filas).
  const mapa = new Map<string, { comuna: string; m2: number; dormitorios: number; p20: boolean; p30: boolean }>();
  for (const pie of [20, 30]) {
    const { data, error } = await sb.rpc("explorar_mapa_todos", { comunas, desde, pie });
    if (error) throw new Error(`explorar_mapa_todos ${pie}: ${error.message}`);
    for (const f of (data ?? []) as unknown[][]) {
      const id = String(f[0]);
      const x = mapa.get(id) ?? { comuna: String(f[1]), m2: Number(f[4]), dormitorios: Number(f[5]), p20: false, p30: false };
      if (pie === 20) x.p20 = true; else x.p30 = true;
      mapa.set(id, x);
    }
  }
  console.log(`usados en el mapa: ${mapa.size}`);

  // NUEVOS: los avisos activos de venta, nuevos, en las comunas del mapa, con coordenadas, sin la ventana (paginado por id).
  const nuevos = new Map<string, { comuna: string; m2: number; dormitorios: number }>();
  for (let off = 0; ; off += PAGINA) {
    const { data, error } = await sb.from("scraped_properties").select("id, comuna, superficie_m2, dormitorios")
      .eq("type", "venta").eq("is_active", true).eq("condicion", "nuevo").in("comuna", comunas)
      .not("lat", "is", null).not("lng", "is", null).order("id", { ascending: true }).range(off, off + PAGINA - 1);
    if (error) throw new Error(`nuevos: ${error.message}`);
    for (const r of (data ?? []) as { id: string; comuna: string; superficie_m2: number; dormitorios: number }[]) nuevos.set(r.id, { comuna: r.comuna, m2: Number(r.superficie_m2), dormitorios: Number(r.dormitorios) });
    if (!data || data.length < PAGINA) break;
  }
  // Los despublicados que la ficha marcó (paginado).
  const despublicados = new Set<string>();
  for (let off = 0; ; off += PAGINA) {
    const { data, error } = await sb.from("publicacion_avisos").select("aviso_id").eq("estado", "despublicado").order("aviso_id", { ascending: true }).range(off, off + PAGINA - 1);
    if (error) throw new Error(`publicacion_avisos: ${error.message}`);
    for (const r of (data ?? []) as { aviso_id: string }[]) despublicados.add(r.aviso_id);
    if (!data || data.length < PAGINA) break;
  }

  const leer = async (ids: string[]) => {
    const out = new Map<string, Record<string, unknown>>();
    for (let k = 0; k < ids.length; k += LOTE_IDS) {
      const { data, error } = await sb.from("avisos_evaluados").select(COLS_AE).in("aviso_id", ids.slice(k, k + LOTE_IDS)).order("aviso_id").limit(LOTE_IDS);
      if (error) throw new Error(`avisos_evaluados: ${error.message}`);
      for (const r of (data ?? []) as unknown as Record<string, unknown>[]) out.set(String(r.aviso_id), r);
    }
    return out;
  };

  const filas: FilaUniverso[] = [];
  const aeUsados = await leer([...mapa.keys()]);
  for (const [id, x] of mapa) {
    const ae = aeUsados.get(id);
    if (ae) filas.push({ id, comuna: x.comuna, condicion: "usado", m2: x.m2, dormitorios: x.dormitorios, enMapa20: x.p20, enMapa30: x.p30, ae });
  }
  const aeNuevos = await leer([...nuevos.keys()]);
  let fueraNuevos = 0;
  for (const [id, x] of nuevos) {
    const ae = aeNuevos.get(id);
    // Los mismos filtros que el mapa: con evaluación, con arriendo, sin arriendo sospechoso, sin precio bajo el radio, no despublicado.
    const ok = ae && ae.arriendo != null && ae.arriendo_sospechoso !== true && ae.veredicto_20 != null && !despublicados.has(id)
      && !precioBajoRadio(Number(ae.precio_uf), x.m2, (ae.venta ?? null) as never);
    if (!ok) { fueraNuevos++; continue; }
    filas.push({ id, comuna: x.comuna, condicion: "nuevo", m2: x.m2, dormitorios: x.dormitorios, enMapa20: false, enMapa30: false, ae: ae! });
  }
  console.log(`nuevos con los filtros del mapa: ${filas.length - aeUsados.size} (fuera por los filtros: ${fueraNuevos})`);
  writeFileSync(salida, JSON.stringify({ leidoAt: new Date().toISOString(), desde, filas }));
  console.log(`escrito ${salida}: ${filas.length} filas`);
}

main().catch((e) => { console.error(e); process.exit(1); });
