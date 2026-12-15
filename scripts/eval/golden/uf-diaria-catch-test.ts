// ─────────────────────────────────────────────────────────────────────────────
// TIER UF-DIARIA (14-dic-2026; 0 tokens, sin red ni base). `uf_diaria` se sembró una vez (hasta el 09-dic-2026) y nadie la
// seguía llenando. Desde ahora update-market escribe la fila del día y rellena los días que falten (`src/lib/uf-diaria.ts`).
// Fija:
//   §1 el tramo: del día siguiente al último guardado hasta hoy (día de Chile), con tope hacia atrás; nada si ya está al día;
//   §2 las filas: la fecha del BCCh (DD-MM-AAAA) bien leída, solo dentro del tramo, solo valores plausibles;
//   §3 la escritura: solo inserta lo que falta (ignoreDuplicates, nunca pisa), una segunda corrida el mismo día no trae ni
//      escribe nada, y una falla o un formato ilegible del BCCh se avisa sin escribir;
//   §4 el cableado: update-market llama al relleno y su error viaja al correo; nadie más escribe en uf_diaria.
//
// Mutaciones verificadas en rojo (14-dic-2026, cada una revertida): U-a el tramo empieza en el último guardado (lo repite) ·
// U-b sin tope hacia atrás · U-c la fecha leída como MM-DD · U-d sin guarda de plausibilidad · U-e el upsert pisa
// (ignoreDuplicates false) · U-f el formato ilegible se calla · U-g update-market sin el relleno · U-h el error fuera del correo.
//
// Solo:  node --env-file=.env.local --import tsx scripts/eval/golden/uf-diaria-catch-test.ts
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import * as U from "../../../src/lib/uf-diaria";
import type { RespuestaBCCH } from "../../../src/lib/bcch";

const RAIZ = join(__dirname, "../../..");
const leer = (p: string) => readFileSync(join(RAIZ, p), "utf8");
const sinComentarios = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "").replace(/\s\/\/ .*$/gm, "");

function sbFalso(ultimo: string | null) {
  const upserts: Array<{ filas: unknown[]; opts: unknown }> = [];
  const sb = {
    from(t: string) {
      if (t !== "uf_diaria") throw new Error(`tabla inesperada ${t}`);
      const q = {
        select: () => q, order: () => q, limit: () => q,
        maybeSingle: async () => ({ data: ultimo ? { fecha: ultimo } : null, error: null }),
        upsert: async (filas: unknown[], opts: unknown) => { upserts.push({ filas, opts }); return { error: null }; },
      };
      return q;
    },
  } as unknown as SupabaseClient;
  return { sb, upserts };
}

function obsDe(desde: string, hasta: string, valor = (i: number) => (41400 + i).toFixed(2)): RespuestaBCCH {
  const obs = [];
  for (let t = Date.parse(`${desde}T12:00:00Z`), i = 0; t <= Date.parse(`${hasta}T12:00:00Z`); t += 864e5, i++) {
    const [a, m, d] = new Date(t).toISOString().slice(0, 10).split("-");
    obs.push({ value: valor(i), statusCode: "OK", indexDateString: `${d}-${m}-${a}` });
  }
  return { obs };
}

export async function runUfDiariaTier(): Promise<{ hard: number }> {
  console.log("\n─── TIER UF-DIARIA (la UF de cada día: update-market la escribe y rellena lo que falta · 0 tokens) ───");
  const fallas: string[] = [];
  const F = (m: string) => fallas.push(m);

  // §1 el tramo
  const t1 = U.tramoFaltante("2026-12-09", "2026-12-14");
  if (t1?.desde !== "2026-12-10" || t1?.hasta !== "2026-12-14") F(`§1 tras el 09-dic hasta el 14 el tramo es ${JSON.stringify(t1)}, no 10..14`);
  if (U.tramoFaltante("2026-12-14", "2026-12-14") !== null) F("§1 con la tabla al día igual hay tramo");
  const t2 = U.tramoFaltante("2025-01-01", "2026-12-14");
  const dias2 = t2 ? (Date.parse(t2.hasta) - Date.parse(t2.desde)) / 864e5 + 1 : 0;
  if (dias2 !== U.DIAS_MAX_RELLENO) F(`§1 sin tope hacia atrás: ${dias2} días con la tabla un año atrás`);
  const t3 = U.tramoFaltante(null, "2026-12-14");
  if (!t3 || t3.hasta !== "2026-12-14") F("§1 con la tabla vacía no rellena");
  if (U.diaChile(new Date("2026-12-15T02:00:00Z")) !== "2026-12-14") F("§1 el día no es el de Chile (02:00 UTC del 15 es el 14 en Chile)");

  // §2 las filas
  if (U.fechaDeObs("10-12-2026") !== "2026-12-10" || U.fechaDeObs("2026-12-10") !== "2026-12-10" || U.fechaDeObs("12/10/2026") !== null) F("§2 la fecha del BCCh se lee mal");
  const filas = U.filasDelTramo([
    { value: "41395.10", indexDateString: "09-12-2026" },   // fuera del tramo
    { value: "41401,50", indexDateString: "10-12-2026" },   // coma decimal
    { value: "4140150", indexDateString: "11-12-2026" },    // ×100: implausible
    { value: "41403.00", indexDateString: "12-12-2026" },
    { value: "41403.00", indexDateString: "12-12-2026" },   // repetida
  ], { desde: "2026-12-10", hasta: "2026-12-14" });
  if (filas.map((f) => f.fecha).join(",") !== "2026-12-10,2026-12-12") F(`§2 las filas del tramo son ${filas.map((f) => f.fecha).join(",")}, no 10 y 12`);
  if (filas[0]?.valor !== 41401.5 || filas.some((f) => f.fuente !== "bcch")) F("§2 el valor o la fuente de la fila salen mal");

  // §3 la escritura
  {
    const { sb, upserts } = sbFalso("2026-12-09");
    const pedidos: string[] = [];
    const r = await U.rellenarUfDiaria(sb, "2026-12-14", async (s, d, h) => { pedidos.push(`${s} ${d} ${h}`); return obsDe(d, h); });
    if (pedidos.join("|") !== `${U.SERIE_UF} 2026-12-10 2026-12-14`) F(`§3 pide al BCCh ${pedidos.join("|")}`);
    if (r.rellenadas !== 5 || r.error) F(`§3 rellenó ${r.rellenadas} (${r.error ?? ""}), no 5`);
    const o = upserts[0]?.opts as { onConflict?: string; ignoreDuplicates?: boolean } | undefined;
    if (upserts.length !== 1 || o?.onConflict !== "fecha" || o?.ignoreDuplicates !== true) F(`§3 la escritura no es solo-insertar por fecha: ${JSON.stringify(o)}`);
    if (r.ufHoy !== 41404) F(`§3 la UF de hoy sale ${r.ufHoy}`);
  }
  {
    const { sb, upserts } = sbFalso("2026-12-14");
    let llamadas = 0;
    const r = await U.rellenarUfDiaria(sb, "2026-12-14", async (_s, d, h) => { llamadas++; return obsDe(d, h); });
    if (llamadas || upserts.length || r.rellenadas) F("§3 una segunda corrida el mismo día vuelve a traer o escribir");
  }
  {
    const { sb, upserts } = sbFalso("2026-12-09");
    const r = await U.rellenarUfDiaria(sb, "2026-12-14", async () => ({ obs: null, error: "BCCh http 503 (tras 3 intentos)" }));
    if (upserts.length || !/http 503/.test(r.error ?? "")) F(`§3 una falla del BCCh escribe o se calla (${r.error})`);
  }
  {
    const { sb, upserts } = sbFalso("2026-12-09");
    const r = await U.rellenarUfDiaria(sb, "2026-12-14", async () => ({ obs: [{ value: "41400", statusCode: "OK", indexDateString: "2026/12/10" }] }));
    if (upserts.length || !r.error) F("§3 un formato ilegible del BCCh se calla");
  }

  // §4 el cableado
  const um = sinComentarios(leer("src/app/api/data/update-market/route.ts"));
  if (!/import \{ rellenarUfDiaria \} from "@\/lib\/uf-diaria";/.test(um) || !/const ufDiaria = await rellenarUfDiaria\(supabase\);/.test(um)) F("§4 update-market no rellena uf_diaria");
  if (!/const errors = \[[^\]]*results\.uf_diaria\?\.error[^\]]*\]/.test(um)) F("§4 el error de uf_diaria no viaja al correo");
  const escritores: string[] = [];
  const recorrer = (dir: string) => {
    for (const n of readdirSync(join(RAIZ, dir))) {
      const p = `${dir}/${n}`;
      if (statSync(join(RAIZ, p)).isDirectory()) recorrer(p);
      else if (/\.tsx?$/.test(n) && /from\(.uf_diaria.\)\s*\.(insert|upsert|update|delete)\(/.test(leer(p))) escritores.push(p);
    }
  };
  recorrer("src");
  if (escritores.join(",") !== "src/lib/uf-diaria.ts") F(`§4 escriben en uf_diaria: ${escritores.join(", ") || "nadie"}`);

  if (fallas.length) {
    for (const f of fallas) console.log(`  ✗ ${f}`);
    return { hard: fallas.length };
  }
  console.log("  ✓ UF-DIARIA · el tramo que falta, las filas del BCCh, solo insertar, la falla avisada y el cableado en update-market");
  return { hard: 0 };
}

if (require.main === module) {
  runUfDiariaTier().then((r) => process.exit(r.hard ? 1 : 0));
}
