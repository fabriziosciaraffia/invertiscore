"use client";
// /dev/regla-comprar?caso=t7-… (tanda 7 de la regla de Comprar, 15-dic-2026; láminas 20 y 20a): EL INFORME CON LA REGLA, sobre el informe
// de muestra de Ñuñoa (el fixture de /dev/drawers-pixel, recalculado como la ruta real) con un `results.regla` de muestra por caso. No lee
// la base ni escribe nada. Casos: t7-comprar · t7-ajustar · t7-por-poco · t7-no · t7-no-15 · t7-cambio · t7-renta-corta · t7-apagada.
// Las cifras de la regla son de muestra (las de las láminas), no de un aviso real; lo de abajo de la portada es el informe de siempre.
import type { FullAnalysisResult } from "@/lib/types";
import { recomputeResultsForLegacy } from "@/lib/analysis/recompute-results-for-legacy";
import { recomputeShortTermForLegacy } from "@/lib/analysis/recompute-short-term-for-legacy";
import { PremiumResults } from "@/app/analisis/[id]/results-client";
import { STRResultsClient } from "@/app/analisis/renta-corta/[id]/results-client";
import fixtures from "@/app/dev/drawers-pixel/fixtures.json";
import { portadaRegla, type ReglaInforme } from "@/lib/regla-comprar/informe";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const FIX = fixtures as Record<string, any>;

/** Un `results.regla` de muestra sobre el precio del informe. */
function reglaDeMuestra(caso: string, precioUF: number): ReglaInforme | null {
  const base: ReglaInforme = {
    version: "activo-2026-12-15", nivel: "Comprar", nivelSinMargen: "Comprar", rebajaPct: null, rebajaSobre15: null, precioUF, objetivoUF: null,
    gEsperable: 1, gNormal: 3, gEmpate: 0.6, tirDepto: 6.1, tirObjetivo: null, valorMedioUF: precioUF, testigo: "precio", tirPlata: 9.5,
    piePct: 20, plazo: 30, cambio: null, fuente: "noche", insumos: { tasa: 4.1, uf: 39600, at: "2026-12-15T05:10:00Z" },
  };
  const obj = (p: number) => Math.round(precioUF * (1 - p / 100));
  switch (caso) {
    case "t7-comprar": return base;
    case "t7-ajustar": return { ...base, nivel: "Ajustar", nivelSinMargen: "Ajustar", rebajaPct: 8, rebajaSobre15: false, objetivoUF: obj(8), gEmpate: 1.6, tirDepto: 3.9, tirObjetivo: 5.0, tirPlata: 4.2, valorMedioUF: Math.round(precioUF * 0.93), testigo: "ingreso" };
    case "t7-por-poco": return { ...base, nivel: "Ajustar", nivelSinMargen: "Comprar", rebajaPct: 2.8, rebajaSobre15: false, objetivoUF: obj(2.8), gEmpate: 1.3, tirDepto: 4.8, tirObjetivo: 5.2, tirPlata: 7.4 };
    case "t7-no": return { ...base, nivel: "No conviene", nivelSinMargen: "No conviene", gEmpate: 4.6, tirDepto: 1.1, tirPlata: -7.5, valorMedioUF: Math.round(precioUF * 0.86), testigo: "radio" };
    case "t7-no-15": return { ...base, nivel: "Ajustar", nivelSinMargen: "Ajustar", rebajaPct: null, rebajaSobre15: true, gEmpate: 2.4, tirDepto: 2.7, tirPlata: -1.1, valorMedioUF: Math.round(precioUF * 0.9), testigo: "ingreso" };
    case "t7-cambio": return { ...base, nivel: "Ajustar", nivelSinMargen: "Ajustar", rebajaPct: 6, rebajaSobre15: false, objetivoUF: obj(6), gEmpate: 1.5, tirDepto: 4.0, tirObjetivo: 5.0, tirPlata: 4.6, cambio: "arriendo", fuente: "vivo" };
    default: return null;
  }
}

export function DemoTanda7({ caso }: { caso: string }) {
  if (caso === "t7-renta-corta") {
    // Renta corta no tiene regla: su informe sigue con el motor, como hoy (el de muestra de Santa Rosa).
    const fix = FIX.staRosaStr;
    const input = fix.input_data;
    const uf = Number(input?.precioCompra) && Number(input?.precioCompraUF) ? Number(input.precioCompra) / Number(input.precioCompraUF) : 38800;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const results = (recomputeShortTermForLegacy(input as any, fix.results as any, uf, new Date(fix.created_at), { mediana: null, n: 0 }) ?? fix.results) as any;
    return (
      <STRResultsClient analysisId={fix.id} publicacion={null} results={results} inputData={input ?? null} accessLevel="premium" ufValue={uf}
        nombre={fix.nombre ?? ""} comuna={fix.comuna} ciudad={fix.ciudad ?? "Santiago"} superficie={fix.superficie ?? 0} createdAt={fix.created_at}
        userId={null} isSharedView={false} userCredits={0} simulacionStr={fix.simulacion ?? null} zonaStr={fix.zonaStr ?? null} />
    );
  }
  const fix = FIX.nunoaLtr;
  const input = fix.input_data;
  const persisted = fix.results as FullAnalysisResult;
  const uf = persisted?.metrics?.precioCLP && input.precio ? persisted.metrics.precioCLP / input.precio : 38800;
  const snap = fix.medianaSnapshot;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const results = (recomputeResultsForLegacy(input as any, uf, (snap ? { mediana: snap.mediana, n: snap.n ?? 0 } : undefined) as any, new Date(fix.created_at)) ?? persisted) as FullAnalysisResult;
  const regla = reglaDeMuestra(caso, Number(input.precio));
  const portada = regla ? portadaRegla(regla, { flujo: results?.metrics?.flujoNetoMensual ?? null, score: results?.score ?? null, comuna: fix.comuna, codigo: "F-48210" }) : null;
  return (
    <div className="doc-lienzo" data-caso={caso}>
      <PremiumResults
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        results={results as any}
        accessLevel="subscriber"
        analysisId={fix.id}
        inputData={input}
        comuna={fix.comuna}
        score={results?.score ?? 0}
        freeYieldBruto={results?.metrics?.rentabilidadBruta ?? 0}
        freeFlujo={results?.metrics?.flujoNetoMensual ?? 0}
        freePrecioM2={results?.metrics?.precioM2 ?? 0}
        resumenEjecutivo=""
        ufValue={uf}
        nombre={fix.nombre ?? ""}
        ciudad={fix.ciudad ?? "Santiago"}
        createdAt={fix.created_at ?? ""}
        superficie={fix.superficie ?? 0}
        precioUF={Number(input.precio)}
        isSharedView={false}
        isLoggedIn
        medianaResolvedAt={snap?.resolvedAt ?? "2026-12-15T00:00:00Z"}
        publicacion={null}
        codigoDepto={48210}
        portadaRegla={portada}
      />
    </div>
  );
}
