// ─────────────────────────────────────────────────────────────────────────────
// TANDA 9 DE LA REGLA DE COMPRAR (16-dic-2026): cuánto tarda la cifra con la tasa elegida. SOLO LECTURA: flujosConTasa (la cuenta de la
// tarjeta con tasa y plazo del perfil) para 1 y 3 deptos, y para el universo de Franco y de los grises. No usa turnos (que escriben en
// config) ni guarda combos. Uso: node --env-file=.env.local --import tsx scripts/analisis/regla-comprar/10-mide-tasa.ts
// ─────────────────────────────────────────────────────────────────────────────
import { createClient } from "@supabase/supabase-js";
import { flujosConTasa } from "../../../src/lib/regla-comprar/tasa-servidor";
import { COMUNAS_DISPONIBLES } from "../../../src/lib/comunas-disponibles";
import { comunaDeAviso } from "../../../src/lib/guia/semanal-candidatos";
import { desdeVigente } from "../../../src/lib/avisos/ventana-lectura-servidor";
async function main() {
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  const { data: d0 } = await admin.from("avisos_evaluados").select("evaluado_at").order("evaluado_at", { ascending: false }).limit(1);
  const { data, error } = await admin.rpc("asesoria_candidatos", { p_comunas: [...(COMUNAS_DISPONIBLES as readonly string[])].map(comunaDeAviso), p_desde: await desdeVigente(admin as never), p_tope: null, p_regla: true });
  if (error) throw error;
  const ids = (data as Array<[string]>).map((f) => f[0]);
  console.log("universo de la regla:", ids.length, "deptos (última evaluación", d0?.[0]?.evaluado_at, ")");
  for (const n of [1, 3]) {
    const ms: number[] = [];
    for (let i = 0; i < 5; i++) { const t = Date.now(); await flujosConTasa(admin as never, ids.slice(i * 3, i * 3 + n), { pie: 20, plazo: 20, tasa: 4.5 }); ms.push(Date.now() - t); }
    console.log(`tarjeta con ${n} depto(s): ${ms.join(", ")} ms`);
  }
  const t = Date.now();
  const r = await flujosConTasa(admin as never, ids, { pie: 20, plazo: 20, tasa: 4.5 });
  const v = Object.values(r);
  console.log(`universo: ${Date.now() - t} ms; con cifra ${v.filter((x) => x != null).length} de ${v.length}`);
}
main().catch((e) => { console.error(e); process.exit(1); });
