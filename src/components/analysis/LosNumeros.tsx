"use client";

import type { AnalysisMetrics, FullAnalysisResult } from "@/lib/types";
import { metricaValorONull } from "@/lib/types";
import { SeisCifras, type CifraInforme } from "./shared/SeisCifras";
import { fmtMoney, menos } from "./utils";
import { TIR_LIMITE_PCT } from "@/lib/tir-limite";
import { capRateNetoLtrPct } from "@/lib/cap-rate-hallazgo";
import { conPctPegado, type InteriorRegla } from "@/lib/regla-comprar/informe";

/** LA TABLA «SI EL DEPTO SUBE DE VALOR» (tanda 7, segunda parte; lámina 19b): con la regla reemplaza a la TIR suelta a 10 años y a su
 *  «bajo 6 %». Filas 1, 3 y 5 % (y lo esperable si no es ninguna), columnas Del depto y De tu plata; la fila de lo esperable lleva el
 *  mismo número que la caja de la portada. */
function TablaGanancias({ t }: { t: NonNullable<InteriorRegla["tabla"]> }) {
  return (
    <div className="ganancias" data-regla="tabla-ganancias">
      <p className="ganancias-t">{t.titulo}</p>
      <table>
        <thead>
          <tr><th scope="col"><span className="sr-only">Cuánto sube</span></th><th scope="col">{t.cols[0]}</th><th scope="col">{t.cols[1]}</th></tr>
        </thead>
        <tbody>
          {t.filas.map((f) => (
            <tr key={f.sube} data-esperable={f.esperable ? "1" : undefined}>
              <th scope="row">{conPctPegado(f.sube)}{f.esperable && <small>{f.esperable}</small>}</th>
              <td>{conPctPegado(f.depto)}</td>
              <td>{conPctPegado(f.plata)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="ganancias-n">{t.nota}</p>
    </div>
  );
}

/**
 * LOS NÚMEROS — contrato CONGELADO 02-sep-2026 (T2).
 *
 * Seis celdas, siempre las mismas en todos los informes: cap rate bruto, cap rate
 * neto, cash-on-cash, flujo mensual, cobertura de cuota y TIR a 10 años, cada una
 * con su traducción de una línea. Es la tabla que un inversionista que sabe busca
 * primero — para comparar este departamento con otro, o con lo que rinde su plata
 * en otra parte. Seis es el techo.
 *
 * Todo sale de `metrics` y del exit del recompute; ningún cálculo nuevo salvo la
 * cobertura (arriendo ÷ dividendo, el DSCR que mira el banco). Los "no aplica"
 * del motor (pie 0, TIR no calculable) se muestran como tales, nunca se rellenan.
 * Cierra con el enlace al modal "Ver cómo se calcula".
 *
 * Goal "LTR hereda" (05-sep-2026): las celdas son datos (`CifraInforme[]`) sobre la
 * misma pieza `SeisCifras` que STR; el toggle CLP/UF es el de la portada y llega en
 * `currency`. Mismos textos y mismas cifras que el JSX fijo anterior.
 */
export function LosNumeros({
  metrics,
  results,
  capRefPct,
  capRefNivel,
  currency,
  valorUF,
  onCalculo,
  regla = null,
}: {
  /** El interior del informe con la regla de Comprar: con su tabla, la TIR suelta sale y entra «Si el depto sube de valor». */
  regla?: InteriorRegla | null;
  metrics: AnalysisMetrics;
  results: FullAnalysisResult;
  /** Referencia BRUTA de mercado del cap rate (del hallazgo o de `getCapRefComuna`). Va bajo el
   *  cap rate bruto: el capítulo I compara siempre bruto contra bruto (23-sep-2026). */
  capRefPct: number | null;
  /** De qué peldaño sale, para nombrarla: avisos, edificios de renta o el promedio de Santiago. */
  capRefNivel?: "celda" | "comuna" | "bdo" | "nacional";
  currency: "CLP" | "UF";
  valorUF: number;
  onCalculo?: () => void;
}) {
  // El signo tipográfico sale de `menos` (utils.ts). Afecta las dos celdas que
  // pueden ir en negativo —el cash on cash y la TIR—, que hasta acá
  // imprimían el guion ASCII al lado de las filas de hallazgo, ya con «−».
  const pct1 = (n: number) => `${menos(n.toFixed(1).replace(".", ","))}%`;
  const coc = metricaValorONull(metrics.cashOnCash);
  const tir = metricaValorONull(results.exitScenario?.tir);
  const anios = results.exitScenario?.anios ?? 10;
  const flujo = metrics.flujoNetoMensual;
  const cobertura = metrics.dividendo > 0 ? metrics.ingresoMensual / metrics.dividendo : null;
  const coberturaPct = cobertura != null ? Math.round((cobertura - 1) * 100) : null;
  const fmtSigned = (n: number) => `${n < 0 ? "−" : ""}${fmtMoney(Math.abs(n), currency, valorUF)}`;

  const cifras: CifraInforme[] = [
    {
      // Nombre de mercado, sin cursiva, con su ⓘ (§5.7, 23-sep-2026): la glosa entre paréntesis
      // que abría esta línea se mudó al ⓘ.
      k: "Cap rate bruto",
      glosa: "capRateBruto",
      v: pct1(metrics.rentabilidadBruta),
      tr: (
        <>
          El arriendo de un año sobre el precio, <b>antes</b> de gastos.{" "}
          {capRefPct != null ? (
            <b>
              {capRefNivel === "nacional" ? "El promedio de Santiago rinde" : capRefNivel === "bdo" ? "Los edificios de renta de la comuna rinden" : "Los avisos de la comuna rinden"}{" "}
              {pct1(capRefPct)}.
            </b>
          ) : null}
        </>
      ),
    },
    {
      k: "Cap rate neto",
      glosa: "capRateNeto",
      // UNA SOLA «cap rate neto» (decisión de Fabrizio, 23-sep-2026): `rentabilidadNeta`, el NOI
      // de mercado, con la misma función que los dos lados del pop-up. Antes esta celda leía
      // `capRate`, que no descuenta la vacancia: el pop-up decía otra cifra con el mismo nombre.
      v: (() => {
        const n = capRateNetoLtrPct(metrics);
        return n != null ? pct1(n) : "—";
      })(),
      tr: <>Lo mismo, ya descontados los gastos, la vacancia y la gestión.</>,
    },
    {
      // «Retorno sobre lo puesto» salió (decisión de Fabrizio, 23-sep-2026): el indicador va con
      // su nombre de mercado y el ⓘ lo explica.
      k: "Cash on cash",
      glosa: "cashOnCash",
      v: coc != null ? pct1(coc) : "—",
      neg: coc != null && coc < 0,
      tr:
        coc == null ? (
          <>Sin pie no hay capital propio sobre el que medirlo.</>
        ) : coc < 0 ? (
          <>
            Por cada $100 que pusiste, <b>este año pones ${Math.abs(coc).toFixed(2).replace(".", ",")} más</b> en vez de recibir.
          </>
        ) : (
          <>
            Por cada $100 que pusiste, <b>este año recibes ${coc.toFixed(2).replace(".", ",")}</b> de vuelta.
          </>
        ),
    },
    {
      k: "Flujo mensual",
      v: fmtSigned(flujo),
      neg: flujo < 0,
      tr:
        flujo < 0 ? (
          <>
            Lo que sale de tu bolsillo cada mes, <b>después de todo</b>: dividendo, gastos y vacancia.
          </>
        ) : (
          <>
            Lo que te queda cada mes, <b>después de todo</b>: dividendo, gastos y vacancia.
          </>
        ),
    },
    {
      k: "Cobertura de cuota",
      glosa: "cobertura",
      // El múltiplo Y su porcentaje. No es dato nuevo: es el mismo número en la unidad
      // que se entiende sin pensar. Medido sobre 30 generaciones v21, la prosa traducía
      // «0,71×» a «cubre el 71% de la cuota» en 8 de ellas — gastaba palabras en una
      // conversión que la celda puede hacer sola. Ojo con el sufijo del tooltip, que
      // dice otra cosa: `coberturaPct` es el SOBRANTE (cobertura − 1), no la cobertura.
      v:
        cobertura != null ? (
          <>
            {cobertura.toFixed(2).replace(".", ",")}
            <small>× · {Math.round(cobertura * 100)}%</small>
          </>
        ) : (
          "—"
        ),
      tr:
        cobertura == null ? (
          <>Compra al contado: no hay cuota que cubrir.</>
        ) : coberturaPct != null && coberturaPct >= 0 ? (
          <>
            El arriendo paga el dividendo y <b>sobra un {coberturaPct}%</b> — antes de gastos.
          </>
        ) : (
          <>
            El arriendo <b>no alcanza a pagar el dividendo</b>: falta un {Math.abs(coberturaPct ?? 0)}% — antes de gastos.
          </>
        ),
    },
    {
      k: `TIR a ${anios} años`,
      glosa: "tir",
      v: tir != null ? pct1(tir) : "—",
      tr:
        tir == null ? (
          <>No se puede calcular: el flujo no cruza cero en el horizonte.</>
        ) : (
          <>
            Lo que rinde tu plata al año, sumando arriendo, aportes y venta.{" "}
            <b>Bajo {TIR_LIMITE_PCT}%, conviene más otra inversión.</b>
          </>
        ),
    },
  ];

  // Con la regla (y su tabla guardada), la TIR suelta a 10 años y su «bajo 6 %» no se dibujan: la tabla dice la ganancia con cada supuesto.
  const conTabla = regla?.tabla ?? null;
  return <SeisCifras cifras={conTabla ? cifras.filter((c) => c.glosa !== "tir") : cifras} onCalculo={onCalculo} despues={conTabla ? <TablaGanancias t={conTabla} /> : undefined} />;
}
