"use client";
// /dev/regla-comprar?caso=t7-… (tanda 7 de la regla de Comprar, 15-dic-2026; láminas 20 y 20a): EL INFORME CON LA REGLA. No lee la base
// ni escribe nada. Casos: t7-comprar · t7-ajustar · t7-por-poco · t7-no · t7-no-15 · t7-freno · t7-cambio · t7-renta-corta · t7-apagada.
// DATOS COHERENTES (revisión de la tanda 7): cada caso es un aviso real de la noche (muestras-t7.json, sacado el 15-dic-2026 con
// reglaDelAviso a pie 20 % y 30 años, sin su id), y el informe de abajo es el motor recalculado con el precio, el arriendo, el tamaño, la
// comuna y la tasa de ese aviso: lo que te sobra o pones al mes, la TIR y el puntaje cuadran entre sí. t7-freno es un Comprar de
// Santiago, la comuna con más freno del SII (lo esperable es 0,4 %, no 1 %).
import type { FullAnalysisResult } from "@/lib/types";
import { recomputeResultsForLegacy } from "@/lib/analysis/recompute-results-for-legacy";
import { recomputeShortTermForLegacy } from "@/lib/analysis/recompute-short-term-for-legacy";
import { PremiumResults } from "@/app/analisis/[id]/results-client";
import { STRResultsClient } from "@/app/analisis/renta-corta/[id]/results-client";
import fixtures from "@/app/dev/drawers-pixel/fixtures.json";
import { portadaRegla, type ReglaInforme } from "@/lib/regla-comprar/informe";
import muestras from "./muestras-t7.json";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const FIX = fixtures as Record<string, any>;

interface Muestra { comuna: string; precioUF: number; arriendo: number; m2: number; dormitorios: number; banos: number; lat: number; lng: number; antiguedad: number | null; gastos: number | null; flujo2030: number | null; regla: ReglaInforme }
const MUESTRAS = muestras as unknown as Record<string, Muestra>;

/** El aviso real de cada caso; t7-cambio es el Ajustar con el arriendo cambiado por la persona. */
function muestraDe(caso: string): Muestra | null {
  if (caso === "t7-cambio") {
    const m = MUESTRAS["t7-ajustar"];
    return m ? { ...m, regla: { ...m.regla, cambio: "arriendo", fuente: "vivo" } } : null;
  }
  return MUESTRAS[caso] ?? null;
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
  const m = muestraDe(caso);
  const base = fix.input_data;
  // El informe del aviso: el de muestra con el precio, el arriendo, el tamaño, la comuna y la tasa del aviso real; el motor recalcula.
  const input = m
    ? { ...base, precio: m.precioUF, arriendo: m.arriendo, superficie: m.m2, dormitorios: m.dormitorios, banos: m.banos, comuna: m.comuna, lat: m.lat, lng: m.lng,
        gastos: m.gastos ?? base.gastos, contribuciones: Math.round((base.contribuciones * m.precioUF) / base.precio), piePct: m.regla.piePct, plazoCredito: m.regla.plazo,
        tasaInteres: m.regla.insumos.tasa, ...(m.antiguedad != null ? { antiguedad: m.antiguedad } : {}) }
    : base;
  const persisted = fix.results as FullAnalysisResult;
  const uf = m ? m.regla.insumos.uf : persisted?.metrics?.precioCLP && base.precio ? persisted.metrics.precioCLP / base.precio : 38800;
  const snap = fix.medianaSnapshot;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const results = (recomputeResultsForLegacy(input as any, uf, (snap && !m ? { mediana: snap.mediana, n: snap.n ?? 0 } : undefined) as any, new Date(fix.created_at)) ?? persisted) as FullAnalysisResult;
  const regla = m?.regla ?? null;
  const comuna = m?.comuna ?? fix.comuna;
  const portada = regla ? portadaRegla(regla, { flujo: results?.metrics?.flujoNetoMensual ?? null, score: results?.score ?? null, comuna, codigo: "F-48210" }) : null;
  return (
    <div className="doc-lienzo" data-caso={caso}>
      <PremiumResults
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        results={results as any}
        accessLevel="subscriber"
        analysisId={fix.id}
        inputData={input}
        comuna={comuna}
        score={results?.score ?? 0}
        freeYieldBruto={results?.metrics?.rentabilidadBruta ?? 0}
        freeFlujo={results?.metrics?.flujoNetoMensual ?? 0}
        freePrecioM2={results?.metrics?.precioM2 ?? 0}
        resumenEjecutivo=""
        ufValue={uf}
        nombre={fix.nombre ?? ""}
        ciudad={fix.ciudad ?? "Santiago"}
        createdAt={fix.created_at ?? ""}
        superficie={m?.m2 ?? fix.superficie ?? 0}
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
