// Solo lectura: arma el depto abierto de un informe real de una cuenta qa-* y escribe cada respuesta. Uso:
// node --env-file=.env.local --import tsx scripts/eval/franco-depto/probar-real.ts <analisisId>
import { createClient } from "@supabase/supabase-js";
import { datosDelDepto } from "@/lib/franco-conversa/depto/datos-servidor";
import { decidirEnDepto } from "@/lib/franco-conversa/depto/responder";
import { estadoInicial } from "@/lib/franco-conversa/base/estado";
import { armarRespuesta } from "@/lib/franco-conversa/base/conversar";

async function main() {
const id = process.argv[2];
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const { data: a } = await admin.from("analisis").select("user_id").eq("id", id).single();
const { data: t } = await admin.from("test_accounts").select("user_id").eq("user_id", a!.user_id).maybeSingle();
if (!t) throw new Error("no es cuenta de prueba");
const d = await datosDelDepto(admin, { id: a!.user_id }, { analisis: id }, { universo: [], ufValue: 40000 });
console.log(JSON.stringify(d, null, 1).slice(0, 2500));
let e = estadoInicial({ cuenta: true });
const preguntas = ["", "¿Cuánto se arrienda?", "¿Cuánto es el dividendo?", "¿Cuánto me queda al mes?", "¿Cuánto rinde?", "¿Cuánto necesito para partir?", "¿Qué gastos tiene?", "¿Cuál es el mayor riesgo?", `¿Por qué dice ${(d as { veredicto?: string }).veredicto}?`, "¿Qué ve Franco?", "¿Me alcanza con mi renta?", "¿Dónde queda?", "¿Qué hago ahora?", "¿Qué hago ahora?", "¿Y si pongo más pie?", "Compáralo con el otro", "¿Cuánto le ofrezco?", "hola"];
for (const q of preguntas) {
  const r = decidirEnDepto(e, q ? { tipo: "dice", texto: q } : { tipo: "en_depto" }, { depto: d! });
  e = r.estado;
  const resp = armarRespuesta({ estado: r.estado, decision: r.decision, duda: () => "", puntoMuertoS: 40 });
  console.log(`\n» ${q || "(en_depto)"}\n  ${resp.mensajes.map((m) => m.texto).join(" | ")}${r.enlaces.length ? `\n  enlaces: ${r.enlaces.map((x) => x.texto).join(", ")}` : ""}\n  sugerencias: ${resp.sugerencias.join(" · ")}`);
}
const ajena = await datosDelDepto(admin, { id: "00000000-0000-0000-0000-000000000000" }, { analisis: id }, { universo: [], ufValue: 40000 });
console.log("\nNO DUEÑO:", JSON.stringify(ajena));
}
main().catch((e) => { console.error(e); process.exit(1); });
