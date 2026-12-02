// ─────────────────────────────────────────────────────────────────────────────
// LA REGLA CANDIDATA DEL AÑO DEL CATASTRO (02-dic-2026). Solo lectura: no escribe nada. Para los usados a los que la regla le cambia el
// año (pin a UMBRAL m o menos de un edificio del catastro y algún depto con su superficie; scripts/sii/santiago_anio.py › regla), corre
// la regla del activo dos veces —con la edad de hoy y con la del catastro— y cuenta cuántos cambian de nivel, por comuna.
// Entrada: <scratchpad>/geocode/regla_anio_catastro.csv (ARCHIVO=…).   UMBRAL=10.   SHARD/NSHARDS para paralelo.
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, writeFileSync } from "node:fs";
import { fmt, leerConfig } from "./comun";
import { createServiceClient } from "../../../src/lib/supabase/service";
import { arriendoDeFila, calcularActivo } from "../../../src/lib/activo/regla-activo";
import { capsMemo, usadosPorComuna } from "../../../src/lib/activo/caps-celda";
import { avisoYCandidato, COLS_FILA_ACTIVO, radioDeFila, type FilaCompleta } from "../../../src/lib/activo/fila-activo";

const ARCHIVO = process.env.ARCHIVO!;
const UMBRAL = Number(process.env.UMBRAL ?? 10);
const SHARD = Number(process.env.SHARD ?? 0), NSHARDS = Number(process.env.NSHARDS ?? 1);
const warnOriginal = console.warn;
console.warn = (...a: unknown[]) => { const s = String(a[0]); if (!s.startsWith("[calcIRR]") && !s.includes("UF")) warnOriginal(...a); };
const normalizar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/\s+/g, " ").trim();

async function main() {
  const lineas = readFileSync(ARCHIVO, "utf8").trim().split(/\r?\n/);
  const cab = lineas[0].split(",");
  const col = (n: string) => cab.indexOf(n);
  const filas = lineas.slice(1).map((l) => l.split(",")).map((c) => ({
    id: c[col("id")], cod: Number(c[col("comuna_cod")]), dist: Number(c[col("dist")]), anioCat: Number(c[col("anio_cat")]),
    calza: c[col("m2_calza")] === "True", origen: c[col("origen")], anioActual: c[col("anio_actual")] === "" ? null : Number(c[col("anio_actual")]),
  }));
  const cambian = filas.filter((f) => f.dist <= UMBRAL && f.calza && (f.origen !== "ficha" || f.anioActual == null || Math.abs(f.anioCat - f.anioActual) > 2))
    .filter((_, i) => i % NSHARDS === SHARD);
  const porId = new Map(cambian.map((f) => [f.id, f]));
  const sb = createServiceClient();
  const cfg = await leerConfig(sb);
  const { data: fr } = await sb.from("sii_freno_comuna").select("comuna, freno_pct");
  const freno = new Map((fr ?? []).map((r: { comuna: string; freno_pct: number | string }) => [normalizar(r.comuna), Number(r.freno_pct)]));
  const capDe = capsMemo(await usadosPorComuna(sb), cfg.uf);
  const conteo: Record<string, number> = {};
  const transiciones: Record<string, number> = {};
  let n = 0;
  for (let i = 0; i < cambian.length; i += 100) {
    const { data, error } = await sb.from("avisos_evaluados").select(COLS_FILA_ACTIVO).in("aviso_id", cambian.slice(i, i + 100).map((f) => f.id))
      .eq("scraped_properties.type", "venta").eq("scraped_properties.is_active", true).order("aviso_id", { ascending: true }).limit(100);
    if (error) throw new Error(error.message);
    for (const f of (data ?? []) as unknown as FilaCompleta[]) {
      const arriendo = arriendoDeFila(f.arriendo);
      const base = avisoYCandidato(f);
      if (!arriendo || !(base.aviso.m2 > 0)) continue;
      const radioUF = await radioDeFila(f, base.aviso, cfg.uf);
      const insumos = { arriendoMensual: arriendo, capCelda: capDe(f.comuna, base.aviso.dormitorios), radioUF, cfg, frenoPct: freno.get(normalizar(f.comuna)) ?? 0, asOf: new Date() };
      const hoy = calcularActivo({ ...insumos, ...base });
      const edad = 2026 - porId.get(f.aviso_id)!.anioCat;
      const conCat = calcularActivo({ ...insumos, aviso: { ...base.aviso, antiguedadAnios: edad }, candidato: { ...base.candidato, antiguedadAnios: edad, antiguedadOrigen: "ficha" } });
      if (!hoy || !conCat) continue;
      n++;
      const k = `${porId.get(f.aviso_id)!.cod}|${hoy.nivel === conCat.nivel ? "igual" : "cambia"}`;
      conteo[k] = (conteo[k] ?? 0) + 1;
      if (hoy.nivel !== conCat.nivel) { const t = `${hoy.nivel} → ${conCat.nivel}`; transiciones[t] = (transiciones[t] ?? 0) + 1; }
    }
  }
  console.log(`umbral ${UMBRAL} m · shard ${SHARD}: calculados ${fmt(n)} · ${JSON.stringify(conteo)} · ${JSON.stringify(transiciones)}`);
  writeFileSync(`scripts/analisis/motor-nuevos/out/43-anio-catastro-${UMBRAL}-${SHARD}.json`, JSON.stringify({ n, conteo, transiciones }));
}
main().catch((e) => { console.error(e); process.exit(1); });
