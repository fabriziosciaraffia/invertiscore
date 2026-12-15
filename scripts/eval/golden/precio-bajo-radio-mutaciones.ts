// ─────────────────────────────────────────────────────────────────────────────
// LAS MUTACIONES DEL TIER PRECIO-BAJO-RADIO (11-dic-2026). Cada una copia las migraciones y src a una carpeta temporal, rompe una sola
// cosa ahí y exige que el tier salga ROJO con el invariante esperado; al final, la copia sin mutar tiene que salir VERDE (si no, el
// rojo no prueba nada). No toca el repo. No corre en el QUICK: es el acta ejecutable del tier.
// Solo:  node --import tsx scripts/eval/golden/precio-bajo-radio-mutaciones.ts
// ─────────────────────────────────────────────────────────────────────────────
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runPrecioBajoRadioTier, predicado, predicadoAlternativas } from "./precio-bajo-radio-catch-test";

const RAIZ = join(__dirname, "..", "..", "..");
const MIG = "supabase/migrations/20261214_avisos_precio_bajo_radio.sql";
const ESPEJO = "src/lib/avisos/precio-bajo-radio.ts";
const P = predicado(0.6, 10);
const MIG_ALT = "supabase/migrations/20261215_alternativas_precio_bajo_radio.sql";
// ⚠ ACTA (15-dic-2026, merge de master): la regla de Comprar (20261216_regla_comprar_2_*, aplicada el 13-dic-2026) volvió a crear ocho
// de estas funciones con un argumento más. Sus últimas definiciones viven ahí: las mutaciones de esas funciones apuntan a esos archivos
// (mutar 20261214 o 20261215 ya no cambia la definición vigente y daba verde).
const REGLA_MAPA_TODOS = "supabase/migrations/20261216_regla_comprar_2_1_explorar_mapa_todos.sql";
const REGLA_MAPA = "supabase/migrations/20261216_regla_comprar_2_2_explorar_mapa.sql";
const REGLA_PINES = "supabase/migrations/20261216_regla_comprar_2_3_a_2_5_pines_negociar_universo.sql";
const REGLA_DEPTOS = "supabase/migrations/20261216_regla_comprar_2_6_a_2_8_deptos_asesoria.sql";
const REGLA_ALT = "supabase/migrations/20261216_regla_comprar_2_9_a_2_11_alternativas_publicadores.sql";
const PA = predicadoAlternativas(0.6, 10);
const VIEJO_ALT = "and not (coalesce((ev.venta->>'precioM2UF')::numeric, 0) > 0 and ev.precio_uf / c_sp.superficie_m2 < 0.65 * (ev.venta->>'precioM2UF')::numeric)";

/** Aplica `fn` solo al texto de una función de la migración (desde su CREATE hasta el siguiente). */
function enFuncion(s: string, nombre: string, fn: (t: string) => string): string {
  const ini = s.indexOf(`CREATE OR REPLACE FUNCTION public.${nombre}(`);
  if (ini < 0) throw new Error(`no está ${nombre}`);
  const sig = s.indexOf("CREATE OR REPLACE FUNCTION public.", ini + 10);
  const lista = s.indexOf("-- La lista interna", ini);
  const fin = sig >= 0 ? sig : lista >= 0 ? lista : s.length;
  const nuevo = fn(s.slice(ini, fin));
  if (nuevo === s.slice(ini, fin)) throw new Error(`la mutación no cambió nada en ${nombre}`);
  return s.slice(0, ini) + nuevo + s.slice(fin);
}
const reemplazo = (a: string, b: string) => (t: string) => {
  if (!t.includes(a)) throw new Error(`no está «${a.slice(0, 60)}»`);
  return t.replace(a, b);
};
const sinLinea = (t: string) => t.split("\n").filter((l) => l.trim() !== P).join("\n");

type Mutacion = { n: string; que: string; espera: RegExp; hacer: (raiz: string) => void };
const editar = (raiz: string, rel: string, fn: (s: string) => string) => {
  const p = join(raiz, rel);
  const s = readFileSync(p, "utf8").replace(/\r\n/g, "\n");
  const t = fn(s);
  if (t === s) throw new Error(`la mutación no cambió ${rel}`);
  writeFileSync(p, t);
};

const MUTACIONES: Mutacion[] = [
  { n: "M1", que: "borrar el predicado de explorar_mapa_todos", espera: /^1 · explorar_mapa_todos\/4/, hacer: (r) => editar(r, REGLA_MAPA_TODOS, (s) => enFuncion(s, "explorar_mapa_todos", sinLinea)) },
  { n: "M2", que: "borrar el predicado de inmediato_candidatos (consulta dinámica)", espera: /^1 · inmediato_candidatos\/6/, hacer: (r) => editar(r, MIG, (s) => enFuncion(s, "inmediato_candidatos", sinLinea)) },
  {
    n: "M3", que: "una migración posterior redefine deptos_conteo sin el predicado", espera: /^1 · deptos_conteo\/6 \(20261299_mutacion\.sql\)/,
    hacer: (r) => {
      const s = readFileSync(join(r, MIG), "utf8").replace(/\r\n/g, "\n");
      const ini = s.indexOf("CREATE OR REPLACE FUNCTION public.deptos_conteo(");
      const fin = s.indexOf("$function$;", s.indexOf("$function$", ini) + 10) + "$function$;".length;
      writeFileSync(join(r, "supabase/migrations/20261299_mutacion.sql"), sinLinea(s.slice(ini, fin)) + "\n");
    },
  },
  { n: "M4", que: "0.6 → 0.65 en explorar_pines", espera: /^1 · explorar_pines\/8/, hacer: (r) => editar(r, REGLA_PINES, (s) => enFuncion(s, "explorar_pines", reemplazo("ae.precio_uf < 0.6 *", "ae.precio_uf < 0.65 *"))) },
  { n: "M5", que: ">= 10 → >= 5 en deptos_candidatos", espera: /^1 · deptos_candidatos\/9/, hacer: (r) => editar(r, REGLA_DEPTOS, (s) => enFuncion(s, "deptos_candidatos", reemplazo("0) >= 10 and", "0) >= 5 and"))) },
  {
    n: "M6", que: "`) is not true` → `not (...)` en guia_candidatos", espera: /^3 · guia_candidatos\/10/,
    hacer: (r) => editar(r, MIG, (s) => enFuncion(s, "guia_candidatos", reemplazo(P, P.replace("and (coalesce", "and not (coalesce").replace(") is not true", ")")))),
  },
  { n: "M7", que: "PRECIO_BAJO_RADIO_FACTOR = 0.65 en el espejo", espera: /^4 · la vista/, hacer: (r) => editar(r, ESPEJO, reemplazo("PRECIO_BAJO_RADIO_FACTOR = 0.6;", "PRECIO_BAJO_RADIO_FACTOR = 0.65;")) },
  { n: "M8", que: "`<` → `<=` en precioBajoRadio", espera: /^5 · precioBajoRadio\(n 10, razón 0,60 exacta\)/, hacer: (r) => editar(r, ESPEJO, reemplazo("if (!(p < PRECIO_BAJO_RADIO_FACTOR", "if (!(p <= PRECIO_BAJO_RADIO_FACTOR")) },
  {
    n: "M9", que: "el predicado afuera de la subconsulta del cupo en semanal_candidatos_str", espera: /^6 · semanal_candidatos_str/,
    hacer: (r) => {
      const afuera = reemplazo("  where x.rn <= por_celda\n", `  where x.rn <= por_celda\n  ${P}\n`);
      editar(r, MIG, (s) => enFuncion(s, "semanal_candidatos_str", (t) => afuera(sinLinea(t))));
    },
  },
  { n: "M10", que: "sin el revoke de la vista", espera: /^7 · la vista .* no revoca/, hacer: (r) => editar(r, MIG, reemplazo("revoke all on public.avisos_precio_bajo_radio from anon, authenticated;", "")) },
  {
    n: "M11", que: "explorar_negociar renombrada en todas las migraciones (el extractor no la encuentra)", espera: /^2 · no encontré la definición vigente de explorar_negociar/,
    hacer: (r) => {
      const dir = join(r, "supabase/migrations");
      let cambio = false;
      for (const a of readdirSync(dir)) {
        const s = readFileSync(join(dir, a), "utf8");
        if (s.includes("public.explorar_negociar(")) { writeFileSync(join(dir, a), s.split("public.explorar_negociar(").join("public.explorar_negociar_x(")); cambio = true; }
      }
      if (!cambio) throw new Error("no había explorar_negociar");
    },
  },
  { n: "M12", que: "el predicado solo en un comentario en explorar_mapa", espera: /^1 · explorar_mapa\/5/, hacer: (r) => editar(r, REGLA_MAPA, (s) => enFuncion(s, "explorar_mapa", reemplazo(`      ${P}\n`, `      -- ${P}\n`))) },
  {
    n: "M13", que: "una llamada de src a deptos_conteo sin plazo (la sobrecarga vieja)", espera: /^1 · deptos_conteo\/5 queda fuera/,
    hacer: (r) => writeFileSync(join(r, "src/lib/mutacion-precio-bajo-radio.ts"), 'export const x = (admin: any) => admin.rpc("deptos_conteo", { comunas: [], dorms: [] });\n'),
  },
  { n: "M14", que: "0.6 → 0.65 en invierte_alternativas", espera: /^8 · invierte_alternativas\/8 \(20261216_regla_comprar_2_9/, hacer: (r) => editar(r, REGLA_ALT, reemplazo("ev.precio_uf < 0.6 *", "ev.precio_uf < 0.65 *")) },
  {
    n: "M15", que: "una migración posterior vuelve invierte_alternativas al corte viejo (0,65 sin mínimo)", espera: /^8 · invierte_alternativas\/8 \(20261299_mutacion\.sql\) sigue con el corte viejo/,
    hacer: (r) => {
      const s = readFileSync(join(r, REGLA_ALT), "utf8").replace(/\r\n/g, "\n");
      const ini = s.indexOf("CREATE OR REPLACE FUNCTION public.invierte_alternativas(");
      if (ini < 0 || !s.includes(PA)) throw new Error("no está invierte_alternativas con el predicado");
      writeFileSync(join(r, "supabase/migrations/20261299_mutacion.sql"), s.slice(ini).replace(PA, VIEJO_ALT));
    },
  },
  { n: "M16", que: ">= 10 → >= 5 en invierte_alternativas", espera: /^8 · invierte_alternativas\/8/, hacer: (r) => editar(r, REGLA_ALT, reemplazo("0) >= 10 and (ev.venta", "0) >= 5 and (ev.venta")) },
];

function copia(): string {
  const raiz = mkdtempSync(join(tmpdir(), "pbr-"));
  cpSync(join(RAIZ, "supabase", "migrations"), join(raiz, "supabase", "migrations"), { recursive: true });
  cpSync(join(RAIZ, "src"), join(raiz, "src"), { recursive: true, filter: (p) => !/node_modules/.test(p) });
  return raiz;
}

async function main() {
  let malas = 0;
  const base = copia();
  const v = await runPrecioBajoRadioTier(base, true);
  rmSync(base, { recursive: true, force: true });
  if (v.hard) { console.log(`✗ la copia SIN mutar sale roja (${v.fallas.join(" | ")}): las mutaciones no probarían nada`); process.exit(1); }
  console.log("✓ copia sin mutar: VERDE");
  for (const m of MUTACIONES) {
    const raiz = copia();
    try {
      m.hacer(raiz);
      const r = await runPrecioBajoRadioTier(raiz, true);
      const ok = r.fallas.some((f) => m.espera.test(f));
      if (!ok) malas++;
      console.log(`${ok ? "✓ ROJO" : "✗ NO CAZA"} ${m.n} · ${m.que} → ${r.hard} falla(s)${ok ? "" : ` (esperaba ${m.espera}; dio: ${r.fallas.slice(0, 3).join(" | ") || "verde"})`}`);
      if (ok) console.log(`      ${r.fallas.find((f) => m.espera.test(f))}`);
    } catch (e) {
      malas++;
      console.log(`✗ ${m.n} · ${m.que}: la mutación no se pudo aplicar (${(e as Error).message})`);
    } finally {
      rmSync(raiz, { recursive: true, force: true });
    }
  }
  console.log(malas ? `\n✗ ${malas} mutación(es) sin cazar` : `\n✓ las ${MUTACIONES.length} mutaciones salen rojas con el invariante esperado`);
  process.exit(malas ? 1 : 0);
}
main();
