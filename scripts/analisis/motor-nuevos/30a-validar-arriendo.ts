// ─────────────────────────────────────────────────────────────────────────────
// ANEXO 7 · CONTROL DEL ARRIENDO EN MEMORIA (01-dic-2026). Solo lectura.
// 200 avisos al azar (semilla 20261201) del universo activo: el arriendo de arriendo-memoria.ts contra el de la función de
// producción en vivo (getSugerencias + arriendoSugeridoObraNueva, lo que la noche usa con el segmento apagado). De a uno con pausa.
// ─────────────────────────────────────────────────────────────────────────────
import { createServiceClient } from "../../../src/lib/supabase/service";
import { getSugerencias } from "../../../src/lib/services/market-suggestions";
import { arriendoSugeridoObraNueva } from "../../../src/lib/obra-nueva";
import { fmt, leerConfig, mediana, muestraConSemilla, universoActivo, cuantil } from "./comun";
import { prepararArriendos } from "./arriendo-memoria";

async function main() {
  const sb = createServiceClient();
  const cfg = await leerConfig(sb);
  const { arriendo, arriendosActivos } = await prepararArriendos(sb, cfg.uf);
  const universo = (await universoActivo(sb)).filter((f) => Number(f.sp.lat) && Number(f.sp.superficie_m2) > 0);
  const muestra = muestraConSemilla(universo, 200, 20261201);
  console.log(`arriendos activos ${fmt(arriendosActivos)} · universo ${fmt(universo.length)} · muestra ${muestra.length}`);
  const dif: number[] = [];
  let igualFuente = 0, dentro1 = 0, dentro5 = 0, sinAmbos = 0;
  const raros: string[] = [];
  for (const f of muestra) {
    const p = { comuna: f.sp.comuna ?? f.comuna, lat: Number(f.sp.lat), lng: Number(f.sp.lng), sup: Number(f.sp.superficie_m2), dorms: Number(f.sp.dormitorios) > 0 ? Number(f.sp.dormitorios) : null, condicion: f.condicion };
    const mem = await arriendo(p);
    const s = await getSugerencias(p.comuna, p.sup, f.sp.dormitorios ?? 2, f.precio_uf, p.lat, p.lng, 800, "arriendo", null).catch(() => null);
    const vivo = s && s.arriendo ? { monto: arriendoSugeridoObraNueva(s.arriendo, f.condicion) ?? s.arriendo, fuente: s.source } : null;
    await new Promise((r) => setTimeout(r, 150));
    if (!mem || !vivo) { sinAmbos++; if (!!mem !== !!vivo) raros.push(`${f.aviso_id.slice(0, 8)} mem ${mem?.monto ?? "—"} vivo ${vivo?.monto ?? "—"}`); continue; }
    const d = mem.monto / vivo.monto - 1;
    dif.push(d);
    if (mem.fuente === vivo.fuente) igualFuente++;
    if (Math.abs(d) <= 0.01) dentro1++;
    if (Math.abs(d) <= 0.05) dentro5++;
    else raros.push(`${f.aviso_id.slice(0, 8)} ${p.comuna} ${p.dorms}D ${Math.round(p.sup)} m² · mem ${mem.monto} (${mem.fuente}, n ${mem.n}) · vivo ${vivo.monto} (${vivo.fuente}, n ${s?.sampleSize})`);
  }
  console.log(`comparados ${dif.length} · sin arriendo en alguno ${sinAmbos} · misma fuente ${igualFuente} · dentro de 1 % ${dentro1} · dentro de 5 % ${dentro5}`);
  console.log(`diferencia mediana ${fmt((mediana(dif) ?? 0) * 100, 2)} % · p10 ${fmt((cuantil(dif, 0.1) ?? 0) * 100, 2)} % · p90 ${fmt((cuantil(dif, 0.9) ?? 0) * 100, 2)} %`);
  for (const r of raros.slice(0, 20)) console.log("  " + r);
}
main().catch((e) => { console.error(e); process.exit(1); });
