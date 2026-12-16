// ─────────────────────────────────────────────────────────────────────────────
// EL REPORTE DE LA MAÑANA CON MARGEN (16-dic-2026, pedido de Fabrizio: cada mañana después de la corrida de las 13:55 UTC, hasta la
// mañana 7, el 22-dic). SOLO LECTURA: corridas del día, avisos, cola, conteos por nivel, otra_version y cuántos cambiaron de nivel contra
// el día anterior sin cambio de precio ni de arriendo.
// El arriendo no queda historizado en la base: el script guarda una foto local (precio_uf y arriendo por aviso) en qa-mananas/ (sin
// versionar) y la compara con la del día anterior. Sin la foto de ayer, ese conteo sale «sin foto de ayer».
// Uso: node --env-file=.env.local --import tsx scripts/analisis/regla-comprar/12-manana-con-margen.ts [AAAA-MM-DD]
// ─────────────────────────────────────────────────────────────────────────────
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceClient } from "../../../src/lib/supabase/service";

const DIR = join(process.cwd(), "qa-mananas");
const dia = (d: Date) => d.toISOString().slice(0, 10);

async function todo<T>(q: (desde: number, hasta: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; ; i += 1000) {
    const { data, error } = await q(i, i + 999);
    if (error) throw error;
    out.push(...(data ?? []));
    if (!data || data.length < 1000) return out;
  }
}

type Noche = { aviso_id: string; condicion: string; nivel: string; version: string };
const noche = (admin: SupabaseClient, fecha: string) =>
  todo<Noche>((a, b) => admin.from("activo_nivel_noche").select("aviso_id, condicion, nivel, version").eq("fecha", fecha).order("aviso_id").range(a, b));

async function main() {
  const admin = createServiceClient();
  const fecha = process.argv[2] ?? dia(new Date());
  const ayer = dia(new Date(Date.parse(fecha) - 86_400_000));

  // 1 · corridas del día (UTC)
  const { data: corr, error: e1 } = await admin.from("activo_corridas")
    .select("id, inicio, fin, avisos, fallidos, sin_calculo, cola, ultima, resultado, termino")
    .gte("inicio", `${fecha}T00:00:00Z`).lt("inicio", `${fecha}T23:59:59.999Z`).order("id");
  if (e1) throw e1;
  const cs = corr ?? [];
  const conTrabajo = cs.filter((c) => (c.avisos ?? 0) > 0);
  const sum = (k: "avisos" | "fallidos" | "sin_calculo") => cs.reduce((s, c) => s + (c[k] ?? 0), 0);
  const ultimaConCola = [...cs].filter((c) => (c.avisos ?? 0) > 0 && c.cola === 0)[0];
  const ultima = cs.find((c) => c.ultima);
  const noOk = cs.filter((c) => c.resultado !== "ok");
  const ms = conTrabajo.reduce((s, c) => s + (Date.parse(c.fin) - Date.parse(c.inicio)), 0) / Math.max(1, sum("avisos"));

  // 2 · la fila del día
  const { data: fila } = await admin.from("activo_comparacion_diaria").select("*").eq("fecha", fecha).maybeSingle();

  // 3 · nivel de la noche hoy y ayer
  const [hoyN, ayerN] = await Promise.all([noche(admin, fecha), noche(admin, ayer)]);
  const ayerPor = new Map(ayerN.map((r) => [r.aviso_id, r]));
  const porNivel: Record<string, number> = {};
  for (const r of hoyN) porNivel[`${r.condicion}|${r.nivel}`] = (porNivel[`${r.condicion}|${r.nivel}`] ?? 0) + 1;
  const cambiaron = hoyN.filter((r) => { const a = ayerPor.get(r.aviso_id); return a && a.nivel !== r.nivel; });
  const versiones = [...new Set(hoyN.map((r) => r.version))];

  // 4 · foto de insumos (precio y arriendo) y la comparación con la de ayer
  const ins = await todo<{ aviso_id: string; precio_uf: number | null; arriendo: number | null }>((a, b) =>
    admin.from("avisos_evaluados").select("aviso_id, precio_uf, arriendo").not("activo_version", "is", null).order("aviso_id").range(a, b));
  if (!existsSync(DIR)) mkdirSync(DIR);
  const foto: Record<string, [number | null, number | null]> = {};
  for (const r of ins) foto[r.aviso_id] = [r.precio_uf == null ? null : Number(r.precio_uf), r.arriendo == null ? null : Number(r.arriendo)];
  writeFileSync(join(DIR, `insumos-${fecha}.json`), JSON.stringify(foto));
  const fAyer = join(DIR, `insumos-${ayer}.json`);
  let sinCambio: string;
  const transSin: Record<string, number> = {};
  if (existsSync(fAyer)) {
    const prev = JSON.parse(readFileSync(fAyer, "utf8")) as typeof foto;
    let n = 0, conCambio = 0, sinFoto = 0;
    for (const r of cambiaron) {
      const p = prev[r.aviso_id], h = foto[r.aviso_id];
      if (!p || !h) { sinFoto++; continue; }
      if (p[0] === h[0] && p[1] === h[1]) { n++; const t = `${ayerPor.get(r.aviso_id)!.nivel} → ${r.nivel}`; transSin[t] = (transSin[t] ?? 0) + 1; }
      else conCambio++;
    }
    sinCambio = `${n} (con cambio de precio o arriendo: ${conCambio}; sin foto: ${sinFoto})`;
  } else sinCambio = "sin foto de ayer (la primera se guardó hoy)";

  const hora = (t?: string) => (t ? t.slice(11, 16) : "—");
  console.log(`## Mañana con margen · ${fecha}`);
  console.log(`- Corridas: ${cs.length} (${conTrabajo.length} con trabajo; no ok: ${noOk.length}); última ${ultima ? `${hora(ultima.inicio)} UTC, ${ultima.termino}` : "no corrió"}`);
  console.log(`- Avisos: ${sum("avisos")} · fallidos ${sum("fallidos")} · sin cálculo ${sum("sin_calculo")} · ~${Math.round(ms)} ms por aviso`);
  console.log(`- Cola: ${ultima?.cola ?? "—"} al cierre; en 0 desde la corrida de las ${hora(ultimaConCola?.inicio)} UTC`);
  console.log(`- Fila del día: ${fila ? `avisos ${fila.avisos}, cambian contra el mapa ${fila.cambian}, cola ${fila.cola}, nivel viejo ${fila.nivel_viejo}, otra_version ${fila.otra_version}` : "no escrita"}`);
  console.log(`- Nivel de la noche: ${hoyN.length} avisos (ayer ${ayerN.length}); versiones ${versiones.join(", ")}`);
  console.log(`- Por nivel: ${Object.entries(porNivel).sort().map(([k, v]) => `${k} ${v}`).join(" · ")}`);
  console.log(`- Cambiaron de nivel contra ayer: ${cambiaron.length}; sin cambio de precio ni arriendo: ${sinCambio}`);
  if (Object.keys(transSin).length) console.log(`  ${Object.entries(transSin).map(([k, v]) => `${k}: ${v}`).join(" · ")}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
