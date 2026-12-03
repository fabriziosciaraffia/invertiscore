// ─────────────────────────────────────────────────────────────────────────────
// LA FOTO DIARIA DE LA REGLA DEL ACTIVO (02-dic-2026). Solo lectura. activo_comparacion_diaria guarda totales y avisos_evaluados se
// sobrescribe cada noche, así que para saber POR QUÉ un aviso cambió de nivel de una noche a otra hace falta la foto de sus insumos:
// el nivel y el g de empate que dejó el cron, y lo que entra a la regla —precio, arriendo guardado, cap de la celda, UF y valor del
// medio—. Se saca una vez por día, después del cron de las 05:10 UTC; 46-estabilidad-activo.ts compara fotos consecutivas.
// Salida: scripts/analisis/motor-nuevos/out/45-foto-<fecha UTC>.json
// ─────────────────────────────────────────────────────────────────────────────
import { writeFileSync } from "node:fs";
import { fmt, leerConfig, paginar } from "./comun";
import { createServiceClient } from "../../../src/lib/supabase/service";
import { arriendoDeFila } from "../../../src/lib/activo/regla-activo";
import { capsMemo, usadosPorComuna } from "../../../src/lib/activo/caps-celda";

export interface FotoAviso {
  id: string; cond: "usado" | "nuevo"; comuna: string; nivel: string | null; veredicto20: string | null; g: number | null;
  precio: number; arriendo: number | null; cap: number | null; valorMedio: number | null; testigo: string | null;
  evaluadoAt: string | null; activoAt: string | null;
}
export interface Foto { fecha: string; sacadaAt: string; uf: number; tasa: number; avisos: FotoAviso[] }

async function main() {
  const sb = createServiceClient();
  const cfg = await leerConfig(sb);
  const capDe = capsMemo(await usadosPorComuna(sb), cfg.uf);
  type Cruda = { aviso_id: string; condicion: "usado" | "nuevo"; comuna: string; precio_uf: number | string; arriendo: never; veredicto_20: string | null;
    nivel_activo: string | null; g_empate: number | string | null; valor_medio_uf: number | string | null; valor_medio_testigo: string | null;
    evaluado_at: string | null; activo_at: string | null; scraped_properties: { comuna: string | null; dormitorios: number | null } };
  const filas = await paginar<Cruda>((a, b) =>
    sb.from("avisos_evaluados").select("aviso_id, condicion, comuna, precio_uf, arriendo, veredicto_20, nivel_activo, g_empate, valor_medio_uf, valor_medio_testigo, evaluado_at, activo_at, scraped_properties!inner(comuna, dormitorios)")
      .eq("scraped_properties.type", "venta").eq("scraped_properties.is_active", true).order("aviso_id", { ascending: true }).range(a, b) as never);
  const num = (v: number | string | null) => (v == null ? null : Number(v));
  const avisos: FotoAviso[] = filas.map((f) => ({
    id: f.aviso_id, cond: f.condicion, comuna: f.scraped_properties.comuna ?? f.comuna, nivel: f.nivel_activo, veredicto20: f.veredicto_20,
    g: num(f.g_empate), precio: Number(f.precio_uf), arriendo: arriendoDeFila(f.arriendo), cap: capDe(f.comuna, Number(f.scraped_properties.dormitorios)),
    valorMedio: num(f.valor_medio_uf), testigo: f.valor_medio_testigo, evaluadoAt: f.evaluado_at, activoAt: f.activo_at,
  }));
  const ahora = new Date();
  const foto: Foto = { fecha: ahora.toISOString().slice(0, 10), sacadaAt: ahora.toISOString(), uf: cfg.uf, tasa: cfg.tasa, avisos };
  const archivo = `scripts/analisis/motor-nuevos/out/45-foto-${foto.fecha}.json`;
  writeFileSync(archivo, JSON.stringify(foto));
  console.log(`foto ${foto.fecha}: ${fmt(avisos.length)} avisos · con nivel ${fmt(avisos.filter((a) => a.nivel).length)} · UF ${fmt(cfg.uf)} · ${archivo}`);
}
main().catch((e) => { console.error(e); process.exit(1); });
