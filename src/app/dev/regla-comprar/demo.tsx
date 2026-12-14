"use client";
// Los casos de /dev/regla-comprar (page.tsx). Mismo armado que el mapa: .ex > .ex-cuerpo > .ex-mapa-wrap con la tarjeta, la lista o la
// comparación encima. Los botones no hacen nada (no hay sesión ni base).
import { useState } from "react";
import { TarjetaPin } from "@/app/explorar/tarjeta-pin";
import { ListaPortal } from "@/app/explorar/lista-portal";
import { CompararMapa } from "@/app/explorar/comparar-mapa-vista";
import { GuardadosCasa } from "@/app/dashboard/guardados-casa";
import { guardadoDeFilas, type FilasGuardado } from "@/lib/explorar/guardados";
import type { PinMapa } from "@/lib/explorar/portal";
import type { PinNegociado } from "@/lib/explorar/capa-negociar";

const UF = 39_600;
const APORTE = 100_000;
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const base = (n: number, o: Partial<PinMapa>): PinMapa => ({
  avisoId: id(n), comuna: "Ñuñoa", lat: -33.4569, lng: -70.5977, m2: 52, dormitorios: 2, banos: 2, tipologia: "2D2B", precioUF: 3250,
  veredicto: "COMPRAR", score: 84, flujo: -78_000, arriendo: 620_000, condicion: "usado", alta: null, ...o,
});
const PINES: Record<string, PinMapa> = {
  dentro: base(1, {}),
  siete: base(2, { comuna: "Lo Barnechea", m2: 210, dormitorios: 4, banos: 4, tipologia: "4D4B", precioUF: 24_900, arriendo: 3_400_000, flujo: -1_234_567 }),
  gris: base(3, { comuna: "Providencia", lat: -33.4263, lng: -70.6143, flujo: -152_000, precioUF: 3_890, arriendo: 690_000 }),
  sobra: base(4, { comuna: "Santiago", lat: -33.4430, lng: -70.6510, flujo: 79_081, precioUF: 2_350, arriendo: 560_000 }),
  ajustar: { ...base(5, { comuna: "Macul", lat: -33.4897, lng: -70.5993, precioUF: 3_180, veredicto: "AJUSTA SUPUESTOS", score: 71, flujo: -132_000 }), neg: { d: 5.8, p: 2996, s: null, f: null } } as PinNegociado,
  // UN AJUSTAR CON REBAJA DE MÁS DE 15 % (revisión del 14-dic-2026, puntos 6 y 7): el mapa lo entrega como No conviene, sin cifras
  // (explorar_mapa_todos › v = 2), y así lo muestran la tarjeta, la lista, la comparación y Guardados. La tarjeta «Ajustar» sin precio no
  // existe con datos reales: este caso muestra lo que la persona ve de verdad.
  "ajustar-sin": base(6, { comuna: "San Miguel", veredicto: "BUSCAR OTRA", score: null, flujo: null, arriendo: null }),
  no: base(7, { comuna: "Estación Central", veredicto: "BUSCAR OTRA", score: 41, flujo: null, arriendo: null, precioUF: 2_980 }),
};
PINES["gris-todos"] = PINES.gris;
PINES.apagada = PINES.dentro;

const filas = (n: number, o: Partial<NonNullable<FilasGuardado["evaluacion"]>>, extra: Partial<FilasGuardado> = {}): FilasGuardado => ({
  avisoId: id(100 + n), comuna: "Ñuñoa", m2: 52, tipologia: "2D2B", condicion: "usado", activo: true, informeId: null, resumen: null, regla: { aporte: APORTE },
  evaluacion: { precioUF: 3250, veredicto: "COMPRAR", score: 84, flujo: -78_000, arriendo: 620_000, venta: null, nivel: "Comprar", rebajaPct: null, ...o }, ...extra,
});

/** Guardados con los MISMOS deptos de la tarjeta y de Comparar (revisión del 14-dic-2026): precio, arriendo, flujo y rebaja salen del pin. */
const guardadoDePin = (n: number, p: PinMapa, nivel: string, rebajaPct: number | null) => filas(n,
  { precioUF: p.precioUF, veredicto: p.veredicto, score: p.score, flujo: p.flujo, arriendo: p.arriendo, nivel, rebajaPct } as never,
  { comuna: p.comuna, m2: p.m2, tipologia: p.tipologia });

export function DemoRegla({ caso }: { caso: string }) {
  const [abierta, setAbierta] = useState(true);
  const nada = () => {};
  if (caso === "guardados") {
    const g = [
      guardadoDePin(1, PINES.dentro, "Comprar", null),
      guardadoDePin(2, PINES.gris, "Comprar", null),
      guardadoDePin(3, PINES.ajustar, "Ajustar", (PINES.ajustar as PinNegociado).neg.d),
      guardadoDePin(4, { ...PINES["ajustar-sin"], veredicto: "AJUSTA SUPUESTOS", flujo: -210_000, arriendo: 620_000 }, "Ajustar", null),
      guardadoDePin(5, PINES.no, "No conviene", null),
    ].map(guardadoDeFilas);
    return <main style={{ minHeight: "100dvh", padding: 16, maxWidth: 720, margin: "0 auto", fontFamily: "var(--font-ui), Inter, 'Helvetica Neue', Arial, sans-serif" }} data-demo-regla="guardados"><GuardadosCasa inicial={g} uf={UF} /></main>;
  }
  if (caso === "comparar" || caso === "comparar-mismo") {
    // comparar-mismo (retoque A3, 14-dic-2026): dos Comprar, «pones $X al mes, contra $Y».
    const cmp = caso === "comparar-mismo" ? [PINES.dentro, PINES.gris] : [PINES.dentro, PINES.ajustar];
    return (
      <div className="ex-pagina" data-explorar="pagina"><span aria-hidden="true" /><div className="ex" data-explorar="cliente" data-demo-regla="comparar"><div className="ex-cuerpo"><div className="ex-mapa-wrap" style={{ background: "var(--franco-bg)" }} />
        <CompararMapa pines={cmp} uf={UF} flujo={(p) => p.flujo} str={false} plazo={30} pie={20} regla alVolver={nada} alVer={nada} alQuitar={nada} alAgregar={nada} />
      </div></div></div>
    );
  }
  if (caso === "lista") {
    const pines = [PINES.dentro, PINES.gris, PINES.sobra];
    return (
      <div className="ex-pagina" data-explorar="pagina"><span aria-hidden="true" /><div className="ex" data-explorar="cliente" data-vista="lista" data-demo-regla="lista"><div className="ex-cuerpo">
        <ListaPortal pines={pines} negociados={[PINES.ajustar as PinNegociado]} noConviene={[PINES.no]} desglose={null} calculando={null} orden="puntaje" uf={UF} analizados={{}} guardados={new Set()}
          alOrden={nada} alAbrir={nada} alGuardar={nada} alCompartir={nada} alAvisame={nada} alCerrar={nada} regla />
      </div></div></div>
    );
  }
  const p = PINES[caso] ?? PINES.dentro;
  const regla = caso === "apagada" ? null : { aporte: APORTE, todos: caso === "gris-todos" };
  return (
    <div className="ex-pagina" data-explorar="pagina"><span aria-hidden="true" /><div className="ex" data-explorar="cliente" data-demo-regla={caso}>
      <div className="ex-cuerpo">
        <div className="ex-mapa-wrap" style={{ background: "var(--franco-bg)" }}>
          {abierta ? (
            <TarjetaPin pines={[p]} seleccionado={p.avisoId} uf={UF} analizados={{}} guardados={new Set()} generando={null} error={null}
              alCambiar={nada} alCerrar={() => setAbierta(false)} alGuardar={nada} alAnalizar={nada} alCompartir={nada} regla={regla} />
          ) : <button type="button" onClick={() => setAbierta(true)} style={{ margin: 16 }}>Abrir la tarjeta</button>}
        </div>
      </div>
    </div></div>
  );
}
