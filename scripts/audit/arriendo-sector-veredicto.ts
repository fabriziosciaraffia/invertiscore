// ============================================================================
// AUDITORÍA MANUAL · ARRIENDO POR SECTOR: EFECTO EN EL VEREDICTO (01-dic-2026) — solo lectura, en memoria
// ============================================================================
//   Para cada aviso evaluado y activo: el arriendo de hoy (radio, banda estricta; sin radio, se queda como está) y el de la mezcla
//   de sector de 500 m (arriendo-sector.ts), +3 % de obra nueva en los dos. Donde difieren, el motor real por la cadena de la noche
//   (scripts/analisis/motor-nuevos/comun.ts: pie 20 %, 30 años, la tasa del mapa) con cada arriendo, y se cuentan los veredictos
//   que cambian, por comuna. Es el veredicto de hoy, no una regla nueva.
//   No escribe en la base. Corre con:  node --env-file=.env.local --import tsx scripts/audit/arriendo-sector-veredicto.ts
// ============================================================================
import { readFileSync, existsSync } from "node:fs";
import { cargarArriendos, estimadores } from "./arriendo-sector";
import { conSuperficieDosDecimales, evaluarConMotor, leerConfig, universoActivo, type FilaUniverso } from "../analisis/motor-nuevos/comun";
import { createServiceClient } from "@/lib/supabase/service";
import { arriendoSugeridoObraNueva } from "@/lib/obra-nueva";
import { prefetchMedianaComunaVenta } from "@/lib/api-helpers/analisis-pipeline";

const warnOriginal = console.warn;
console.warn = (...a: unknown[]) => { const s = String(a[0]); if (!s.startsWith("[calcIRR]") && !s.includes("UF")) warnOriginal(...a); };
const nf = (n: number) => n.toLocaleString("es-CL");

async function main() {
  const { arr } = await cargarArriendos();
  const E = estimadores(arr);
  const sb = createServiceClient();
  const cfg = await leerConfig(sb);
  const ahora = new Date();
  const CACHE = "scripts/analisis/motor-nuevos/out/1-medianas-celda.json";
  const cacheMediana = new Map<string, unknown>(existsSync(CACHE) ? Object.entries(JSON.parse(readFileSync(CACHE, "utf8")) as Record<string, unknown>) : []);
  const avisos = (await universoActivo(sb)).filter((f) => !f.arriendo_sospechoso && Number(f.sp.superficie_m2) > 0 && Number(f.sp.lat));
  let iguales = 0, sinRadio = 0, distintos = 0, cambian = 0;
  const porComuna = new Map<string, { n: number; distintos: number; cambian: number; aComprar: number; deComprar: number }>();
  const dif: number[] = [];
  for (const f of avisos) {
    const comuna = f.sp.comuna ?? f.comuna;
    const c = porComuna.get(comuna) ?? { n: 0, distintos: 0, cambian: 0, aComprar: 0, deComprar: 0 };
    porComuna.set(comuna, c); c.n++;
    const p = { lat: Number(f.sp.lat), lng: Number(f.sp.lng), comuna, sup: Number(f.sp.superficie_m2), dorms: Number(f.sp.dormitorios) > 0 ? Number(f.sp.dormitorios) : null };
    const rad = E.radio(p);
    if (!rad) { sinRadio++; continue; }
    const mez = E.mezcla(E.sector(p, 500), rad)!;
    const aHoy = arriendoSugeridoObraNueva(rad.monto, f.condicion) ?? rad.monto, aNuevo = arriendoSugeridoObraNueva(mez.monto, f.condicion) ?? mez.monto;
    if (aHoy === aNuevo) { iguales++; continue; }
    distintos++; c.distintos++; dif.push(aNuevo / aHoy - 1);
    let opts: Parameters<typeof evaluarConMotor>[3] = { asOf: ahora };
    const correr = (arriendo: number) => conSuperficieDosDecimales(() => evaluarConMotor(f as FilaUniverso, cfg, 20, { ...opts, arriendo }));
    let rh = correr(aHoy);
    if (rh && Number(rh.body.superficie) === 0) {
      const clave = `${f.comuna}|${f.condicion}|${Number(f.sp.dormitorios)}|${Number(f.sp.superficie_m2)}`;
      if (!cacheMediana.has(clave)) cacheMediana.set(clave, await prefetchMedianaComunaVenta(sb as never, rh.body as never, cfg.uf).catch(() => null));
      opts = { asOf: ahora, ctxPatch: { ggccSugerido: null }, medianaComuna: cacheMediana.get(clave) };
      rh = correr(aHoy);
    }
    const rn = correr(aNuevo);
    if (!rh || !rn || rh.veredicto === rn.veredicto) continue;
    cambian++; c.cambian++;
    if (rn.veredicto === "COMPRAR") c.aComprar++;
    if (rh.veredicto === "COMPRAR") c.deComprar++;
  }
  const s = [...dif].sort((a, b) => a - b), q = (p: number) => s[Math.floor(p * (s.length - 1))] ?? NaN;
  const pc = (x: number) => `${(x * 100).toFixed(1).replace(".", ",")} %`;
  console.log(`avisos evaluados y activos (sin marca de sospechoso): ${nf(avisos.length)} · sin radio (siguen con la referencia comunal, no cambian): ${nf(sinRadio)} · mismo arriendo: ${nf(iguales)} · arriendo distinto: ${nf(distintos)} (cambio mediano ${pc(q(0.5))}, p10 ${pc(q(0.1))}, p90 ${pc(q(0.9))}) · cambian de veredicto: ${nf(cambian)}`);
  console.log("| comuna | avisos | arriendo distinto | cambian de veredicto | pasan a Comprar | dejan de ser Comprar |\n| --- | --- | --- | --- | --- | --- |");
  for (const [k, v] of [...porComuna.entries()].sort((a, b) => b[1].n - a[1].n)) if (v.n >= 50) console.log(`| ${k} | ${nf(v.n)} | ${nf(v.distintos)} | ${nf(v.cambian)} | ${nf(v.aComprar)} | ${nf(v.deComprar)} |`);
}
main().catch((e) => { console.error(e); process.exit(1); });
