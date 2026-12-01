// SII FASE 0 parte 2 — exporta los avisos de venta activos y su evaluación a un CSV local.
// Solo lectura, paginada con .order("id").range(desde, …) por el tope de 1.000 filas de PostgREST.
// No escribe en la base. No toca scraped_properties_precios.
//
// Uso:
//   node --env-file=.env.local scripts/sii/exportar-avisos.mjs <carpeta-salida>
// Las credenciales se leen del entorno al ejecutar; no se imprimen.
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const out = process.argv[2];
if (!url || !key || !out) {
  console.error("Falta NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY o la carpeta de salida.");
  process.exit(1);
}
mkdirSync(out, { recursive: true });
const sb = createClient(url, key, { auth: { persistSession: false } });
const PAGINA = 1000;

function csv(filas, cols) {
  const esc = (v) => {
    if (v === null || v === undefined) return "";
    const s = String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(","), ...filas.map((f) => cols.map((c) => esc(f[c])).join(","))].join("\n");
}

const colsAv = ["id", "comuna", "condicion", "moneda", "precio", "superficie_m2", "dormitorios", "lat", "lng", "antiguedad"];
const avisos = [];
for (let desde = 0; ; desde += PAGINA) {
  const { data, error } = await sb
    .from("scraped_properties")
    .select(colsAv.join(","))
    .eq("is_active", true)
    .eq("type", "venta")
    .order("id")
    .range(desde, desde + PAGINA - 1);
  if (error) throw new Error(`avisos: ${error.message}`);
  avisos.push(...data);
  if (data.length < PAGINA) break;
}
writeFileSync(join(out, "avisos_venta_activos.csv"), csv(avisos, colsAv));

const colsEv = ["aviso_id", "precio_uf", "comuna", "condicion", "antiguedad_anios", "antiguedad_origen"];
const evals = [];
for (let desde = 0; ; desde += PAGINA) {
  const { data, error } = await sb
    .from("avisos_evaluados")
    .select(colsEv.join(","))
    .order("aviso_id")
    .range(desde, desde + PAGINA - 1);
  if (error) throw new Error(`evaluaciones: ${error.message}`);
  evals.push(...data);
  if (data.length < PAGINA) break;
}
writeFileSync(join(out, "avisos_evaluados.csv"), csv(evals, colsEv));

// El año del edificio leído de la ficha (para validar la unión con el catastro).
const colsAn = ["aviso_id", "anio"];
const anios = [];
for (let desde = 0; ; desde += PAGINA) {
  const { data, error } = await sb.from("anios_edificio").select(colsAn.join(",")).order("aviso_id").range(desde, desde + PAGINA - 1);
  if (error) throw new Error(`años: ${error.message}`);
  anios.push(...data);
  if (data.length < PAGINA) break;
}
writeFileSync(join(out, "anios_edificio.csv"), csv(anios, colsAn));

console.log(`avisos de venta activos: ${avisos.length}; evaluados: ${evals.length}; años de ficha: ${anios.length}`);
