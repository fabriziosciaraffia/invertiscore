// ─────────────────────────────────────────────────────────────────────────────
// TANDA 2 DE LA REGLA DE COMPRAR (13-dic-2026): la «foto» del mapa con la fila del interruptor AUSENTE. SOLO LECTURA.
// Llama a las lecturas del mapa y de la asesoría con el código de esta rama (el interruptor, que sin fila da apagada) y a las mismas
// funciones de la base con los argumentos EXACTOS que manda master (sin `regla`), y compara las respuestas fila por fila (md5).
// Uso: node --env-file=.env.local --import tsx scripts/analisis/regla-comprar/08-foto-mapa-apagado.ts
// ─────────────────────────────────────────────────────────────────────────────
import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { leerEstadoRegla, reglaEncendida } from "../../../src/lib/regla-comprar/interruptor";
import { negociablesDeLaNoche, todosDeLaNoche, universoDeLaNoche } from "../../../src/lib/explorar/portal-servidor";
import { desdeVigente } from "../../../src/lib/avisos/ventana-lectura-servidor";
import { COMUNAS_DISPONIBLES } from "../../../src/lib/comunas-disponibles";
import { comunaDeAviso } from "../../../src/lib/guia/semanal-candidatos";

const md5 = (x: unknown) => createHash("md5").update(JSON.stringify(x)).digest("hex");

async function main() {
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const fila = await sb.from("config").select("key").eq("key", "regla_comprar").maybeSingle();
  const estado = await leerEstadoRegla(sb);
  const regla = await reglaEncendida(sb, null, async () => estado);
  console.log(JSON.stringify({ filaExiste: !!fila.data, estado, regla }));
  const ahora = new Date();
  const comunas = [...(COMUNAS_DISPONIBLES as readonly string[])].map(comunaDeAviso);
  const desde = await desdeVigente(sb, ahora);
  const directo = async (fn: string, args: Record<string, unknown>) => { const r = await sb.rpc(fn, args); if (r.error) throw new Error(`${fn}: ${r.error.message}`); return r.data as unknown[]; };
  const out: Record<string, unknown> = {};
  for (const pie of [20, 30]) {
    const [rama, mT, mN] = await Promise.all([todosDeLaNoche(sb, pie, ahora, regla), directo("explorar_mapa_todos", { comunas, desde, pie }), directo("explorar_negociar", { comunas, desde, pie })]);
    const ramaN = await negociablesDeLaNoche(sb, pie, ahora, regla);
    const mU25 = await directo("explorar_mapa", { comunas, desde, pie, plazo: 25 });
    const ramaU25 = await universoDeLaNoche(sb, pie, 25, ahora, regla);
    const ramaFilas = await directo("explorar_mapa_todos", { comunas, desde, pie, ...(regla ? { regla } : {}) });
    out[`pie${pie}`] = {
      mapaTodos: { filas: mT.length, igual: md5(ramaFilas) === md5(mT), pines: rama.pines.length, negociados: rama.negociados.length, noConviene: rama.noConviene.length },
      negociar: { filas: mN.length, igual: ramaN.length === mN.length },
      mapa25: { filas: mU25.length, igual: ramaU25.length === mU25.length },
    };
  }
  const asesoria = await Promise.all([directo("asesoria_candidatos", { p_comunas: comunas, p_desde: desde, p_tope: null }), directo("asesoria_candidatos", { p_comunas: comunas, p_desde: desde, p_tope: null, ...(regla ? { p_regla: true } : {}) })]);
  out.asesoria = { filas: asesoria[0].length, igual: md5(asesoria[0]) === md5(asesoria[1]) };
  console.log(JSON.stringify(out, null, 1));
}
main().catch((e) => { console.error(e); process.exitCode = 1; });
