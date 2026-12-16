"use client";
// /dev/regla-comprar?caso=t7-… (tanda 7 de la regla de Comprar, 15-dic-2026; láminas 20 y 20a): EL INFORME CON LA REGLA. No lee la base
// ni escribe nada. Casos: t7-comprar · t7-ajustar · t7-por-poco · t7-no · t7-no-15 · t7-freno · t7-cambio · t7-renta-corta · t7-apagada.
// DATOS COHERENTES (revisión de la tanda 7): cada caso es un aviso real de la noche (muestras-t7.json, sacado el 15-dic-2026 con
// reglaDelAviso a pie 20 % y 30 años, sin su id), y el informe de abajo es el motor recalculado con el precio, el arriendo, el tamaño, la
// comuna y la tasa de ese aviso: lo que te sobra o pones al mes, la TIR y el puntaje cuadran entre sí. t7-freno es un Comprar de
// Santiago, la comuna con más freno del SII (lo esperable es 0,4 %, no 1 %).
import { recomputeShortTermForLegacy } from "@/lib/analysis/recompute-short-term-for-legacy";
import { PremiumResults } from "@/app/analisis/[id]/results-client";
import { STRResultsClient } from "@/app/analisis/renta-corta/[id]/results-client";
import { portadaRegla } from "@/lib/regla-comprar/informe";
import { FIX, informeDeMuestra } from "./muestra-t7";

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
  const { fix, m, input, uf, snap, results, regla, comuna } = informeDeMuestra(caso);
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
