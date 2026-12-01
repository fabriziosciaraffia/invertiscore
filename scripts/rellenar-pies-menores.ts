// ─────────────────────────────────────────────────────────────────────────────
// El relleno de una vez de los pies menores (01-dic-2026, Parte A: el financiamiento sobre 80 %): a cada fila de avisos_evaluados, sus
// columnas veredicto/score/flujo _15 y _10 —pie 15 % y 10 % a 30 años, tasa de mercado—, con la sonda y lo que la fila ya resolvió
// (estandar-deptos.ts › evaluarPiesMenores). Sin consultas en vivo ni fichas: lee la fila y el aviso (RPC estandar25_filas, la misma de
// los otros rellenos), calcula y escribe POR TANDAS, una fila por pedido con varios a la vez, y solo si la fila no cambió desde que se
// leyó (`evaluado_at` igual: el cron puede haberla reevaluado entre medio). No usa ninguna función SQL nueva.
// FUERA DE LA HORA DEL CRON: no parte (ni sigue) si está a menos de 20 minutos de una corrida de evaluar-avisos (04:20 y 08:20 UTC).
// NO toca las _20_15 (pie 20 % a 15 años, los plazos cortos): son otra cosa.
//
//   node --env-file=.env.local --import tsx scripts/rellenar-pies-menores.ts [--seco] [--max N]
//   --seco: lee y calcula todo, NO escribe nada. --max N: hasta N filas (para una tanda de prueba).
//   Si se corta, se vuelve a lanzar: reescribe lo ya escrito con la misma cuenta.
// ─────────────────────────────────────────────────────────────────────────────
import { createClient } from "@supabase/supabase-js";
import { candidatoDeFila, type FilaRpc } from "../src/lib/guia/semanal-candidatos";
import { evaluarPiesMenores } from "../src/lib/avisos/estandar-deptos";

const PAGINA = 1000;
const A_LA_VEZ = 8;
const SECO = process.argv.includes("--seco");
const k = process.argv.indexOf("--max");
const MAX = k > 0 ? Number(process.argv[k + 1]) : Infinity;
/** Las corridas de evaluar-avisos (vercel.json): «20 4,8 * * *», en UTC. */
const HORAS_DEL_CRON = [{ h: 4, m: 20 }, { h: 8, m: 20 }];
const MARGEN_MIN = 20;
const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

function cercaDelCron(d = new Date()): boolean {
  const ahora = d.getUTCHours() * 60 + d.getUTCMinutes();
  return HORAS_DEL_CRON.some(({ h, m }) => {
    const c = h * 60 + m;
    return ahora >= c - MARGEN_MIN && ahora <= c + 90; // la corrida dura hasta ~1,5 horas
  });
}

async function main() {
  if (cercaDelCron()) throw new Error("está cerca de una corrida de evaluar-avisos (04:20 / 08:20 UTC): no se parte");
  const t0 = Date.now();
  const { data: cfgRows } = await sb.from("config").select("key, value").in("key", ["uf_value", "tasa_hipotecaria"]);
  const m = new Map((cfgRows ?? []).map((r: { key: string; value: unknown }) => [r.key, Number(r.value)]));
  const cfg = { uf: m.get("uf_value")!, tasa: m.get("tasa_hipotecaria")! };
  if (!(cfg.uf > 0) || !(cfg.tasa > 0)) throw new Error("config sin uf_value o tasa_hipotecaria");

  let desde = "00000000-0000-0000-0000-000000000000";
  let leidas = 0, escritas = 0, cambiaron = 0, sinEvaluar = 0, comprar15 = 0, comprar10 = 0;
  const asOf = new Date();
  for (;;) {
    if (cercaDelCron()) { console.log("se acerca la corrida del cron: se para aquí (se retoma volviendo a lanzar)"); break; }
    const { data, error } = await sb.rpc("estandar25_filas", { desde_id: desde, n: PAGINA });
    if (error) throw new Error(`estandar25_filas: ${error.message}`);
    const filas = (data ?? []) as Array<FilaRpc & { evaluado_at: string }>;
    if (filas.length === 0) break;
    desde = filas[filas.length - 1].id;
    const tanda = filas.slice(0, Math.max(0, MAX - leidas));
    leidas += tanda.length;
    const calc = tanda.map((f) => {
      const e = evaluarPiesMenores(candidatoDeFila(f), cfg, asOf);
      if (e.veredicto_15 == null) sinEvaluar++;
      if (e.veredicto_15 === "COMPRAR") comprar15++;
      if (e.veredicto_10 === "COMPRAR") comprar10++;
      return { f, e };
    });
    // evaluado_at viaja como el TEXTO que devolvió la base (nunca por un Date: el filtro lo compara exacto).
    for (let i = 0; !SECO && i < calc.length; i += A_LA_VEZ) {
      const r = await Promise.all(calc.slice(i, i + A_LA_VEZ).map(async ({ f, e }) => {
        // Un fallo de red pasajero se reintenta una vez (01-dic-2026: «fetch failed» a las 17.000 filas).
        for (let intento = 0; ; intento++) {
          const { data: d, error: e2 } = await sb.from("avisos_evaluados").update(e).eq("aviso_id", f.id).eq("evaluado_at", f.evaluado_at).select("aviso_id");
          if (!e2) return (d ?? []).length;
          if (intento >= 2) throw new Error(`update ${f.id}: ${e2.message}`);
          await new Promise((ok) => setTimeout(ok, 1500));
        }
      }));
      for (const n of r) { if (n) escritas++; else cambiaron++; }
    }
    if (SECO) escritas += calc.length;
    // EL FRENO: si más del 10 % de la tanda no se pudo escribir (el cron la reevaluó), algo no calza: se para.
    if (!SECO && cambiaron > leidas * 0.1 && leidas > 200) throw new Error(`freno: ${cambiaron} filas cambiaron desde que se leyeron (de ${leidas})`);
    console.log(`${SECO ? "[seco] " : ""}leídas ${leidas} · escritas ${escritas} · cambiaron ${cambiaron} · Comprar al 15 ${comprar15} · al 10 ${comprar10} · sin evaluar ${sinEvaluar} · ${Math.round((Date.now() - t0) / 1000)} s`);
    if (filas.length < PAGINA || leidas >= MAX) break;
  }
  console.log(JSON.stringify({ seco: SECO, leidas, escritas, cambiaron, sinEvaluar, comprar15, comprar10, s: Math.round((Date.now() - t0) / 1000) }));
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
