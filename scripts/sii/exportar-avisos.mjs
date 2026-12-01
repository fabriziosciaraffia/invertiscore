// SII FASE 0 parte 2 — exporta los avisos de venta activos y su evaluación a un CSV local.
// Solo lectura (GET al API de Supabase, paginado por id de a 1.000 por el tope de PostgREST).
// No escribe en la base. No toca scraped_properties_precios.
//
// Uso:
//   node --env-file=.env.local scripts/sii/exportar-avisos.mjs <carpeta-salida>
// Las credenciales se leen del entorno al ejecutar; no se imprimen.
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const out = process.argv[2];
if (!url || !key || !out) {
  console.error("Falta NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY o la carpeta de salida.");
  process.exit(1);
}
mkdirSync(out, { recursive: true });
const headers = { apikey: key, Authorization: `Bearer ${key}` };

async function todo(tabla, select, filtros, orden) {
  const filas = [];
  const pagina = 1000;
  for (let desde = 0; ; desde += pagina) {
    const q = `${url}/rest/v1/${tabla}?select=${select}${filtros}&order=${orden}.asc`;
    const r = await fetch(q, { headers: { ...headers, Range: `${desde}-${desde + pagina - 1}` } });
    if (!r.ok) throw new Error(`${tabla}: HTTP ${r.status}`);
    const lote = await r.json();
    filas.push(...lote);
    if (lote.length < pagina) break;
  }
  return filas;
}

function csv(filas, cols) {
  const esc = (v) => {
    if (v === null || v === undefined) return "";
    const s = String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(","), ...filas.map((f) => cols.map((c) => esc(f[c])).join(","))].join("\n");
}

const colsAv = ["id", "comuna", "condicion", "moneda", "precio", "superficie_m2", "dormitorios", "lat", "lng", "antiguedad"];
const avisos = await todo(
  "scraped_properties",
  colsAv.join(","),
  "&is_active=eq.true&type=eq.venta",
  "id",
);
writeFileSync(join(out, "avisos_venta_activos.csv"), csv(avisos, colsAv));

const colsEv = ["aviso_id", "precio_uf", "comuna", "condicion", "antiguedad_anios", "antiguedad_origen"];
const evals = await todo("avisos_evaluados", colsEv.join(","), "", "aviso_id");
writeFileSync(join(out, "avisos_evaluados.csv"), csv(evals, colsEv));

console.log(`avisos de venta activos: ${avisos.length}; evaluados: ${evals.length}`);
