"use client";
// /dev/regla-comprar?caso=t6-seleccion · t6-guia · t6-invierte (tanda 6, 15-dic-2026): cómo se ven, CON LA REGLA, la selección ya armada
// del inicio y de /semanal, la guía de búsqueda y los chips de Invierte con Franco. Las tarjetas usan las clases y la pieza de las
// pantallas (CeldasRegla, ChipInvierte); los datos son de muestra, no de avisos reales. Al lado, el mismo depto como se ve hoy.
import { CeldasRegla } from "@/components/regla-comprar/CeldasRegla";
import { ChipInvierte, PuntajeInvierte } from "@/components/invierte-v2/PuntajeInvierte";
import { ChipVeredictoTokens } from "@/components/analysis/shared/ChipVeredicto";
import { GUIA } from "@/lib/guia/copy";
import { etiquetaVeredicto } from "@/lib/veredicto-etiqueta";
import "@/components/guia/guia.css";
import "@/app/deptos/deptos.css";

const miles = (n: number) => Math.round(n).toLocaleString("es-CL");
const MUESTRA = [
  { id: "a", ojo: "Ñuñoa · 2D1B · 52 m²", precioUF: 3980, veredicto: "COMPRAR", flujo: -61400, rebajaPct: null, score: 81 },
  { id: "b", ojo: "Macul · 2D2B · 55 m²", precioUF: 3650, veredicto: "AJUSTA SUPUESTOS", flujo: -132400, rebajaPct: 8.2, score: 72 },
  { id: "c", ojo: "San Miguel · 1D1B · 34 m²", precioUF: 2290, veredicto: "COMPRAR", flujo: 12600, rebajaPct: null, score: 84 },
];
/** Un depto de la selección que hoy ya no es Comprar ni Ajustar hasta 15 % (corrección de la tanda 6): «Ya no conviene», sin botón. */
const YA_NO = { id: "d", ojo: "Santiago · 1D1B · 31 m²", precioUF: 2150, veredicto: "BUSCAR OTRA", flujo: -88000, rebajaPct: 21, score: null, yaNoConviene: true };

function Hoy({ d, cls }: { d: (typeof MUESTRA)[number]; cls: { dos: string; k: string; v: string; mes: string } }) {
  const neg = d.flujo < 0;
  return (
    <div className={cls.dos}>
      <div><span className={cls.k}>{GUIA.veredicto}</span> <span className={cls.v} data-veredicto={d.veredicto}>{etiquetaVeredicto(d.veredicto, "frase")} · {d.score}</span></div>
      <div><span className={cls.k}>{GUIA.flujo}</span> <span className={cls.mes}>{neg ? "−" : "+"}${miles(Math.abs(d.flujo))} <small>{neg ? GUIA.saleDeTuBolsillo : GUIA.teQueda}</small></span></div>
    </div>
  );
}

export function DemoTanda6({ caso }: { caso: string }) {
  const sel = { dos: "sel-dos", k: "sel-k", v: "sel-v", mes: "sel-flujo" };
  const guia = { dos: "guia-dos", k: "guia-k", v: "guia-ver", mes: "guia-flujo" };
  return (
    <main style={{ maxWidth: 520, margin: "0 auto", padding: "20px 16px 40px", display: "flex", flexDirection: "column", gap: 14 }} data-demo={caso}>
      <ChipVeredictoTokens />
      {caso === "t6-seleccion" && (
        <>
          <h1 style={{ fontSize: 20, fontWeight: 700 }}>Tu selección, con el nivel de hoy</h1>
          {MUESTRA.map((d) => (
            <article key={d.id} className="sel-av" data-regla-demo={d.id}>
              <div className="sel-ojo">{d.ojo}</div>
              <div className="sel-precio">UF {miles(d.precioUF)}</div>
              <CeldasRegla it={d} cls={sel} />
              <button type="button" className="sel-btn" data-primario="1">Analizar este</button>
            </article>
          ))}
          <article className="sel-av" data-regla-demo="ya-no-conviene" data-ya-no-conviene="1">
            <div className="sel-ojo">{YA_NO.ojo}</div>
            <div className="sel-precio">UF {miles(YA_NO.precioUF)}</div>
            <CeldasRegla it={YA_NO} cls={sel} />
          </article>
          <p style={{ fontSize: 13, color: "var(--franco-text-secondary)" }}>Hoy (sin la regla), el primero se ve así:</p>
          <article className="sel-av"><div className="sel-ojo">{MUESTRA[0].ojo}</div><div className="sel-precio">UF {miles(MUESTRA[0].precioUF)}</div><Hoy d={MUESTRA[0]} cls={sel} /></article>
        </>
      )}
      {caso === "t6-guia" && (
        <>
          <h1 style={{ fontSize: 20, fontWeight: 700 }}>La guía de búsqueda, con la regla</h1>
          {MUESTRA.filter((d) => d.veredicto === "COMPRAR").map((d) => (
            <article key={d.id} className="guia-av">
              <div className="guia-top"><span className="guia-ojo">{d.ojo}</span><span className="guia-dist">a 450 m</span></div>
              <div className="guia-precio">UF {miles(d.precioUF)}</div>
              <CeldasRegla it={d} cls={guia} />
            </article>
          ))}
          <p style={{ fontSize: 13, color: "var(--franco-text-secondary)" }}>Hoy (sin la regla):</p>
          <article className="guia-av"><div className="guia-top"><span className="guia-ojo">{MUESTRA[0].ojo}</span><span className="guia-dist">a 450 m</span></div><div className="guia-precio">UF {miles(MUESTRA[0].precioUF)}</div><Hoy d={MUESTRA[0]} cls={guia} /></article>
        </>
      )}
      {caso === "t6-invierte" && (
        <>
          <h1 style={{ fontSize: 20, fontWeight: 700 }}>Los chips de Invierte con Franco</h1>
          <p style={{ fontSize: 14 }}>Con la regla (sin puntaje):</p>
          <PuntajeInvierte sinPuntaje><div style={{ display: "flex", gap: 8, flexWrap: "wrap" }} data-demo="con-regla"><ChipInvierte v="COMPRAR" score={84} /><ChipInvierte v="AJUSTA SUPUESTOS" score={72} /><ChipInvierte v="BUSCAR OTRA" score={40} /></div></PuntajeInvierte>
          <p style={{ fontSize: 14 }}>Sin la regla (como hoy):</p>
          <PuntajeInvierte sinPuntaje={false}><div style={{ display: "flex", gap: 8, flexWrap: "wrap" }} data-demo="sin-regla"><ChipInvierte v="COMPRAR" score={84} /><ChipInvierte v="AJUSTA SUPUESTOS" score={72} /><ChipInvierte v="BUSCAR OTRA" score={40} /></div></PuntajeInvierte>
        </>
      )}
    </main>
  );
}
