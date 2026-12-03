// ─────────────────────────────────────────────────────────────────────────────
// RELLENO INICIAL DE LA REGLA DEL ACTIVO (02-dic-2026; autorizado por Fabrizio). Una vez, en local: la misma cadena del cron
// /api/cron/activo-avisos (lib/activo/*) sobre todos los avisos de venta activos con evaluación, escribiendo SOLO las columnas propias
// de avisos_evaluados (COLUMNAS_ACTIVO, por update) y la fila del día en activo_comparacion_diaria. Nunca escribe en scraped_properties.
// Cuenta por qué cada aviso quedó sin nivel. Correr en paralelo: SHARD=k NSHARDS=n (la comparación la escribe solo el shard 0 con
// COMPARAR=1, al final, cuando terminaron todos).   DRY=1 no escribe.   TOPE=50 para probar.
// ─────────────────────────────────────────────────────────────────────────────
import { appendFileSync, writeFileSync } from "node:fs";
import { fmt, leerConfig, paginar } from "./comun";
import { createServiceClient } from "../../../src/lib/supabase/service";
import { arriendoDeFila, calcularActivo, filaActivo, filaSinNivel, VERSION_ACTIVO, type NivelActivo } from "../../../src/lib/activo/regla-activo";
import { capsMemo, usadosPorComuna } from "../../../src/lib/activo/caps-celda";
import { avisoYCandidato, COLS_FILA_ACTIVO, radioDeFila, type FilaCompleta } from "../../../src/lib/activo/fila-activo";

const SHARD = Number(process.env.SHARD ?? 0), NSHARDS = Number(process.env.NSHARDS ?? 1);
const TOPE = Number(process.env.TOPE ?? Infinity);
const DRY = process.env.DRY === "1", COMPARAR = process.env.COMPARAR === "1", PENDIENTES = process.env.PENDIENTES === "1";
const DIR = "scripts/analisis/motor-nuevos/out";
const PREFIJO = PENDIENTES ? "42-cola" : "42-relleno";
const LOG = COMPARAR ? `${DIR}/42-comparar.log` : `${DIR}/${PREFIJO}-${SHARD}.log`;
const warnOriginal = console.warn;
console.warn = (...a: unknown[]) => { const s = String(a[0]); if (!s.startsWith("[calcIRR]") && !s.includes("UF")) warnOriginal(...a); };
const log = (s: string) => { console.log(s); appendFileSync(LOG, s + "\n"); };
const normalizar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/\s+/g, " ").trim();

async function comparar(sb: ReturnType<typeof createServiceClient>) {
  const filas = await paginar<{ veredicto_20: string | null; nivel_activo: NivelActivo | null; condicion: string }>((a, b) =>
    sb.from("avisos_evaluados").select("veredicto_20, nivel_activo, condicion, scraped_properties!inner(id)")
      .eq("scraped_properties.type", "venta").eq("scraped_properties.is_active", true).not("nivel_activo", "is", null)
      .order("aviso_id", { ascending: true }).range(a, b) as never);
  const mapa = (v: string | null) => (v === "COMPRAR" ? "Comprar" : v === "AJUSTA SUPUESTOS" ? "Ajustar" : v === "BUSCAR OTRA" ? "No conviene" : "sin veredicto");
  const transiciones: Record<string, number> = {}, porNivel: Record<string, number> = {};
  let cambian = 0;
  for (const x of filas) {
    const k = `${mapa(x.veredicto_20)} → ${x.nivel_activo}`; transiciones[k] = (transiciones[k] ?? 0) + 1;
    const n = `${x.condicion}|${x.nivel_activo}`; porNivel[n] = (porNivel[n] ?? 0) + 1;
    if (mapa(x.veredicto_20) !== x.nivel_activo) cambian++;
  }
  const fila = { fecha: new Date().toISOString().slice(0, 10), version: VERSION_ACTIVO, avisos: filas.length, cambian, por_nivel: porNivel, transiciones };
  if (!DRY) { const { error } = await sb.from("activo_comparacion_diaria").upsert(fila, { onConflict: "fecha" }); if (error) throw new Error(error.message); }
  log(`comparación del día: ${JSON.stringify(fila)}`);
}

async function main() {
  writeFileSync(LOG, "");
  const sb = createServiceClient();
  if (COMPARAR) return comparar(sb);
  const cfg = await leerConfig(sb);
  const { data: fr, error: efr } = await sb.from("sii_freno_comuna").select("comuna, freno_pct");
  if (efr) throw new Error(`freno: ${efr.message}`);
  const freno = new Map((fr ?? []).map((r: { comuna: string; freno_pct: number | string }) => [normalizar(r.comuna), Number(r.freno_pct)]));
  const lista = await paginar<{ aviso_id: string; evaluado_at: string; activo_at: string | null; activo_version: string | null }>((a, b) =>
    sb.from("avisos_evaluados").select("aviso_id, evaluado_at, activo_at, activo_version, scraped_properties!inner(id)").eq("scraped_properties.type", "venta").eq("scraped_properties.is_active", true)
      .order("aviso_id", { ascending: true }).range(a, b) as never);
  // PENDIENTES=1 (03-dic-2026): solo la cola del cron —la misma condición de /api/cron/activo-avisos—, primero los que la noche
  // reevaluó (ya tenían nivel) y después los que nunca lo tuvieron.
  const pendiente = (f: (typeof lista)[number]) => f.activo_version !== VERSION_ACTIVO || !f.activo_at || Date.parse(f.evaluado_at) > Date.parse(f.activo_at);
  const base = PENDIENTES ? [...lista.filter((f) => pendiente(f) && f.activo_at), ...lista.filter((f) => pendiente(f) && !f.activo_at)] : lista;
  const ids = base.map((r) => r.aviso_id).filter((_, i) => i % NSHARDS === SHARD).slice(0, TOPE);
  const capDe = capsMemo(await usadosPorComuna(sb), cfg.uf);
  log(`shard ${SHARD}/${NSHARDS} · avisos de venta activos con evaluación: ${fmt(lista.length)} · este shard ${fmt(ids.length)} · freno de ${fmt(freno.size)} comunas · UF ${fmt(cfg.uf)} · tasa ${cfg.tasa} % · ${DRY ? "SIN ESCRIBIR" : "escribe"}`);
  const motivos: Record<string, number> = {};
  const niveles: Record<string, number> = {};
  const t0 = Date.now();
  let k = 0;
  for (let i = 0; i < ids.length; i += 100) {
    // Reintentos: el 02-dic-2026 dos procesos de ocho murieron por un «fetch failed» suelto de la red local.
    let data: unknown[] | null = null, error: { message: string } | null = null;
    for (let intento = 1; intento <= 4; intento++) {
      try {
        ({ data, error } = await sb.from("avisos_evaluados").select(COLS_FILA_ACTIVO).in("aviso_id", ids.slice(i, i + 100))
          .eq("scraped_properties.type", "venta").eq("scraped_properties.is_active", true).order("aviso_id", { ascending: true }).limit(100));
        if (!error) break;
      } catch (e) { error = { message: String(e) }; }
      await new Promise((r) => setTimeout(r, 5000 * intento));
    }
    if (error) throw new Error(error.message);
    for (const f of (data ?? []) as unknown as FilaCompleta[]) {
      k++;
      const arriendo = arriendoDeFila(f.arriendo);
      const { aviso, candidato } = avisoYCandidato(f);
      let motivo: string | null = null;
      if (!arriendo) motivo = "sin arriendo guardado";
      else if (!(aviso.m2 > 0)) motivo = "sin superficie";
      let fila = null;
      if (!motivo) {
        let radioUF: Awaited<ReturnType<typeof radioDeFila>> | undefined;
        for (let intento = 1; intento <= 3 && radioUF === undefined; intento++) {
          try { radioUF = await radioDeFila(f, aviso, cfg.uf); } catch { await new Promise((r) => setTimeout(r, 3000 * intento)); }
        }
        if (radioUF === undefined) { motivos["error de red"] = (motivos["error de red"] ?? 0) + 1; continue; }
        const r = calcularActivo({ candidato, aviso, arriendoMensual: arriendo!, capCelda: capDe(f.comuna, aviso.dormitorios), radioUF, cfg,
          frenoPct: freno.get(normalizar(f.comuna)) ?? 0, asOf: new Date() });
        if (!r) motivo = "sin contexto de la noche (mediana o datos)";
        else { fila = filaActivo(r, new Date()); niveles[`${f.condicion}|${r.nivel}`] = (niveles[`${f.condicion}|${r.nivel}`] ?? 0) + 1; }
      }
      if (motivo) {
        motivos[motivo] = (motivos[motivo] ?? 0) + 1;
        if (!DRY && PENDIENTES) await sb.from("avisos_evaluados").update(filaSinNivel(new Date())).eq("aviso_id", f.aviso_id);
        continue;
      }
      if (!DRY) {
        const { error: eu } = await sb.from("avisos_evaluados").update(fila!).eq("aviso_id", f.aviso_id);
        if (eu) { motivos["error al escribir"] = (motivos["error al escribir"] ?? 0) + 1; }
      }
    }
    if ((i / 100) % 10 === 0) log(`${fmt(k)} / ${fmt(ids.length)} · ${((Date.now() - t0) / 60000).toFixed(1)} min`);
  }
  log(`listo: ${fmt(k)} leídos · niveles ${JSON.stringify(niveles)} · sin nivel ${JSON.stringify(motivos)} · ${((Date.now() - t0) / 60000).toFixed(1)} min`);
  writeFileSync(`${DIR}/${PREFIJO}-${SHARD}.json`, JSON.stringify({ shard: SHARD, leidos: k, niveles, motivos }));
}
main().catch((e) => { console.error(e); process.exit(1); });
