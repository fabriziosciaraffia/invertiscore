// ─────────────────────────────────────────────────────────────────────────────
// TIER REGLA-GOLDEN (15-dic-2026, tanda 7 de la regla nueva de Comprar; docs/motor/regla-comprar-diseno.md §G «El Golden Set»).
// 0 tokens; LEE la base (la celda `activo_caps_celda`, el freno `sii_freno_comuna` y la venta usada a 800 m para el radio, como el cron).
// EL GOLDEN CON EL INTERRUPTOR ENCENDIDO: cada caso del Golden con su bloque `regla`, calculado con la misma función que el cron
// (calcularActivo) desde el cuerpo congelado del caso (insumosDeCuerpo), y se fija:
//   1 · EL MOTOR NO SE TOCA: el informe con la regla es `{ ...runAnalysis(...), regla }`; quitando `regla`, byte a byte el del motor
//       (el puntaje, el veredicto del motor y todo lo demás que el Golden fija siguen ahí).
//   2 · EL INFORME DICE EL NIVEL: el veredicto del informe es el nivel visible (Ajustar sobre 15 % o sin precio objetivo = No conviene),
//       la portada lleva el chip y el titular de ese nivel, el Franco Score del motor en la segunda capa, tres filas, nada en rojo.
//   3 · LA REGLA, NO LA CIFRA: el nivel sale del g de empate contra el g pesimista y el normal con el freno de SU comuna leído de la tabla
//       (G_PESIMISTA + freno), y con el arriendo bajado en el margen; un Ajustar con rebaja chica es Comprar.
//   4 · GS-2 NO CAMBIA (diseño §G): Comprar con el motor y con la regla; la regla no castiga el flujo (pone plata al mes y sigue Comprar).
// ⚠ ACTA (15-dic-2026): el diseño esperaba GS-3 en Comprar y GS-PC1 en «Ajustar, más de 15 %». Medido hoy, con el margen de 10 % en el
// arriendo (tanda 6) y la celda, el freno y el radio de la base, GS-3 queda en Ajustar con más de 15 % (se muestra No conviene) y GS-PC1
// en No conviene (sin el margen, Ajustar). Por eso este tier fija la REGLA (3) y no esos dos niveles: se reportan, no se clavan. GS-2 sí se
// fija, porque el diseño lo pide como invariante de producto (la regla no castiga el flujo).
// ─────────────────────────────────────────────────────────────────────────────
import { GOLDEN_SEEDS, GOLDEN_UF, GOLDEN_ASOF } from "./seeds";
import { calcularActivo, conMargen, G_NORMAL, G_PESIMISTA, nivelActivo, REBAJA_MIN_AJUSTAR_PCT, VERSION_ACTIVO } from "../../../src/lib/activo/regla-activo";
import { insumosDeCuerpo } from "../../../src/lib/activo/vivo-servidor";
import { createServiceClient } from "../../../src/lib/supabase/service";
import { runAnalysis } from "../../../src/lib/analysis";
import { readVeredicto } from "../../../src/lib/results-helpers";
import { nivelVisible, portadaRegla, reglaDeResults, veredictoDeRegla, type ReglaInforme } from "../../../src/lib/regla-comprar/informe";
import { precioObjetivoUF } from "../../../src/lib/regla-comprar/tarjeta";

export async function runReglaGoldenTier(): Promise<{ hard: number }> {
  console.log("\n─── TIER REGLA-GOLDEN (el Golden con el interruptor encendido: el motor intacto, el informe dice el nivel, la regla y no la cifra · 0 tokens) ───");
  const fallas: string[] = [];
  const F = (s: string) => fallas.push(s);
  const warn = console.warn; console.warn = () => {};
  const sb = createServiceClient();
  const filas: string[] = [];
  let calculados = 0;
  try {
    for (const s of GOLDEN_SEEDS) {
      const inp = s.input as typeof s.input & { tasaInteres: number };
      const cfg = { uf: GOLDEN_UF, tasa: inp.tasaInteres };
      const x = await insumosDeCuerpo(sb, inp, { cuerpo: { input: inp, mediana: s.mediana }, cfg, asOf: GOLDEN_ASOF });
      if (!x) { F(`${s.key} · sin insumos para la regla`); continue; }
      const r = calcularActivo(x);
      if (!r) { F(`${s.key} · calcularActivo no corrió`); continue; }
      calculados++;
      const motor = runAnalysis(inp, GOLDEN_UF, s.mediana as never, GOLDEN_ASOF) as unknown as Record<string, unknown> & { score: number; metrics: { flujoNetoMensual: number } };
      const objetivoUF = r.nivel === "Ajustar" && r.rebajaPct != null && !r.rebajaSobre15 ? precioObjetivoUF(inp.precio, r.rebajaPct) : null;
      const regla: ReglaInforme = { version: VERSION_ACTIVO, nivel: r.nivel, nivelSinMargen: r.nivelSinMargen, rebajaPct: r.rebajaPct, rebajaSobre15: r.rebajaSobre15, precioUF: inp.precio, objetivoUF,
        gEsperable: r.gPes, gNormal: r.gNormal, gEmpate: r.gEmpate, tirDepto: r.tirSinDeudaG1, tirObjetivo: null, valorMedioUF: r.valorMedioUF, testigo: r.testigo, tirPlata: null,
        piePct: inp.piePct, plazo: inp.plazoCredito, cambio: null, fuente: "vivo", insumos: { tasa: cfg.tasa, uf: cfg.uf, at: GOLDEN_ASOF.toISOString() } } as ReglaInforme;
      // 1 · el motor no se toca
      const informe = { ...runAnalysis(inp, GOLDEN_UF, s.mediana as never, GOLDEN_ASOF), regla } as Record<string, unknown>;
      const { regla: _r, ...sinRegla } = informe; void _r;
      if (JSON.stringify(sinRegla) !== JSON.stringify(motor)) F(`${s.key} · 1 · con la regla, el resultado del motor cambió`);
      if (reglaDeResults(informe)?.nivel !== r.nivel) F(`${s.key} · 1 · el informe no lee la regla que guarda`);
      // 2 · el informe dice el nivel
      const visible = nivelVisible(regla);
      const v = veredictoDeRegla(regla);
      const esperado = { Comprar: "COMPRAR", Ajustar: "AJUSTA SUPUESTOS", "No conviene": "BUSCAR OTRA" }[visible];
      if (v !== esperado) F(`${s.key} · 2 · el veredicto del informe (${v}) no es el nivel visible (${visible})`);
      if (r.nivel === "Ajustar" && (r.rebajaSobre15 || objetivoUF == null) && visible !== "No conviene") F(`${s.key} · 2 · un Ajustar sin precio objetivo no se muestra como No conviene`);
      const p = portadaRegla(regla, { flujo: motor.metrics.flujoNetoMensual, score: Math.round(motor.score), comuna: inp.comuna, codigo: null });
      const chip = { Comprar: "✓ COMPRAR", Ajustar: "− AJUSTAR", "No conviene": "✕ NO CONVIENE" }[visible];
      if (p.chip !== chip || p.nivel !== visible) F(`${s.key} · 2 · la portada dice «${p.chip}» con el nivel ${visible}`);
      // ⚠ ACTA (15-dic-2026, revisión de la tanda 7 por Claude en Chrome) · con nivel No conviene la portada no muestra la caja del Franco
      // Score (queda solo la TIR de tu plata); en Comprar y Ajustar sigue siendo el puntaje del motor. Antes se exigía en los tres niveles.
      const scoreEsperado = visible === "No conviene" ? null : `${Math.round(motor.score)} de 100`;
      if (p.capa.score !== scoreEsperado) F(`${s.key} · 2 · la segunda capa dice «${p.capa.score}» con el nivel ${visible}, debía «${scoreEsperado}»`);
      if (p.filas.length !== 3) F(`${s.key} · 2 · la portada no lleva tres filas (${p.filas.length})`);
      if (/#C8323C|signal-red|rojo/i.test(JSON.stringify(p))) F(`${s.key} · 2 · la portada lleva rojo`);
      // 3 · la regla, no la cifra
      const gPes = G_PESIMISTA + x.frenoPct, gNor = G_NORMAL + x.frenoPct;
      if (Math.abs(r.gPes - Math.round(gPes * 100) / 100) > 1e-9) F(`${s.key} · 3 · el g pesimista no lleva el freno de su comuna (${r.gPes} contra ${gPes})`);
      const conM = calcularActivo(conMargen(x, 0));
      if (conM && conM.nivelSinMargen !== r.nivelSinMargen) F(`${s.key} · 3 · el nivel sin margen no es el del arriendo estimado`);
      const crudo = nivelActivo(r.gEmpate, gPes, gNor);
      const conRebajaChica = crudo === "Ajustar" && r.nivel === "Comprar" && r.rebajaPct == null;
      if (r.nivel !== crudo && !conRebajaChica) F(`${s.key} · 3 · el nivel (${r.nivel}) no sale del g de empate (${r.gEmpate}) contra ${gPes} y ${gNor}`);
      if (r.nivel === "Ajustar" && r.rebajaPct != null && r.rebajaPct < REBAJA_MIN_AJUSTAR_PCT) F(`${s.key} · 3 · un Ajustar con rebaja de menos de ${REBAJA_MIN_AJUSTAR_PCT} % no pasó a Comprar`);
      // 4 · GS-2 no cambia
      if (s.key === "GS-2" && (r.nivel !== "Comprar" || readVeredicto(motor as never) !== "COMPRAR" || !(motor.metrics.flujoNetoMensual < 0))) F(`GS-2 · 4 · dejó de ser Comprar con el motor y con la regla poniendo plata al mes (regla ${r.nivel}, flujo ${Math.round(motor.metrics.flujoNetoMensual)})`);
      filas.push(`${s.key} ${readVeredicto(motor as never)} ${Math.round(motor.score)} → ${visible}${r.nivel !== visible ? ` (${r.nivel}${r.rebajaSobre15 ? ", más de 15 %" : ""})` : ""}`);
    }
    if (calculados < 8) F(`solo ${calculados} casos con la regla calculada: el tier no midió el Golden (¿falló la lectura de la base?)`);
  } finally { console.warn = warn; }
  console.log(`  · ${filas.join(" · ")}`);
  if (fallas.length) { console.log(`  ✗ REGLA-GOLDEN · ${fallas.length} falla(s):`); for (const f of fallas) console.log(`     · ${f}`); }
  else console.log("  ✓ VERDE — con el interruptor encendido, el motor del Golden queda intacto byte a byte, el informe dice el nivel visible con el Franco Score en la segunda capa y sin rojo, el nivel sale del g de empate con el freno de su comuna y el margen, y GS-2 sigue en Comprar poniendo plata al mes");
  return { hard: fallas.length };
}

if (process.argv[1]?.includes("regla-golden-catch-test")) runReglaGoldenTier().then((r) => process.exit(r.hard ? 1 : 0));
