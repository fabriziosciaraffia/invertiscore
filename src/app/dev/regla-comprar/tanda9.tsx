"use client";
// /dev/regla-comprar?caso=t9-… (tanda 9 de la regla de Comprar, 16-dic-2026): LA TASA DEL MAPA EN LA TARJETA. No lee la base ni escribe
// nada; las cifras son de muestra. Casos:
//   · t9-hoy      → la tasa de hoy a 30 años: la tarjeta de siempre (la cifra del pin).
//   · t9-30       → tasa elegida 4,5 % a 30 años: la cifra del pin, que el mapa ya calculó con esa combinación.
//   · t9-20       → tasa elegida 4,5 % con el plazo del perfil, 20 años: la tarjeta pide la cifra a /api/explorar/flujo-plazo con `tasa`
//                   (acá contesta la página, con la cifra de muestra, a los `?ms=` milisegundos; por defecto 1.200) y mientras llega dice «…».
//   · t9-20-espera → lo mismo sin respuesta: lo que la persona ve mientras espera.
//   · t9-guardados → la línea de Guardados con la regla: la tasa de hoy, dicha.
import { useState } from "react";
import { TarjetaPin } from "@/app/explorar/tarjeta-pin";
import { GuardadosCasa } from "@/app/dashboard/guardados-casa";
import { guardadoDeFilas, type FilasGuardado } from "@/lib/explorar/guardados";
import type { PinMapa } from "@/lib/explorar/portal";

const UF = 39_600;
const APORTE = 150_000;
const PIN: PinMapa = {
  avisoId: "00000000-0000-4000-8000-000000000901", comuna: "Ñuñoa", lat: -33.4569, lng: -70.5977, m2: 52, dormitorios: 2, banos: 2, tipologia: "2D2B",
  precioUF: 3250, veredicto: "COMPRAR", score: 84, flujo: -78_000, arriendo: 620_000, condicion: "usado", alta: null,
};
/** Las cifras de muestra de cada combinación (con 4,5 % el crédito cuesta más: se pone más al mes). */
const FLUJO = { hoy30: -78_000, tasa30: -98_500, tasa20: -131_200 };

// La respuesta de la ruta, desde la página (el demo no tiene sesión): se instala en el render, antes de que la tarjeta pida.
let instalado: { ms: number | null } | null = null;
function responderFlujoPlazo(ms: number | null) {
  if (typeof window === "undefined" || instalado) return;
  instalado = { ms };
  const real = window.fetch.bind(window);
  window.fetch = (async (url: RequestInfo | URL, init?: RequestInit) => {
    if (String(url).includes("/api/explorar/flujo-plazo")) {
      const cuerpo = JSON.parse(String(init?.body ?? "{}")) as { ids: string[]; tasa?: number };
      (window as unknown as { __pedidoFlujo?: unknown }).__pedidoFlujo = cuerpo;
      if (instalado?.ms == null) return new Promise<Response>(() => {});
      await new Promise((ok) => setTimeout(ok, instalado!.ms!));
      const flujos = Object.fromEntries(cuerpo.ids.map((id) => [id, cuerpo.tasa != null ? FLUJO.tasa20 : -121_000]));
      return new Response(JSON.stringify({ plazo: 20, ...(cuerpo.tasa != null ? { tasa: cuerpo.tasa } : {}), flujos }), { headers: { "Content-Type": "application/json" } });
    }
    return real(url, init);
  }) as typeof window.fetch;
}

const filas = (o: Partial<NonNullable<FilasGuardado["evaluacion"]>>): FilasGuardado => ({
  avisoId: PIN.avisoId, comuna: PIN.comuna, m2: PIN.m2, tipologia: PIN.tipologia, condicion: "usado", activo: true, informeId: null, resumen: null,
  regla: { aporte: APORTE, plazo: 20 },
  evaluacion: { precioUF: PIN.precioUF, veredicto: "COMPRAR", score: 84, flujo: -121_000, arriendo: PIN.arriendo, venta: null, nivel: "Comprar", rebajaPct: null, ...o },
});

export function DemoTanda9({ caso, ms }: { caso: string; ms: number | null }) {
  const [abierta, setAbierta] = useState(true);
  const nada = () => {};
  if (caso === "t9-guardados") {
    return <main style={{ minHeight: "100dvh", padding: 16, maxWidth: 720, margin: "0 auto", fontFamily: "var(--font-ui), Inter, 'Helvetica Neue', Arial, sans-serif" }} data-demo-regla="t9-guardados">
      <GuardadosCasa inicial={[guardadoDeFilas(filas({}))]} uf={UF} />
    </main>;
  }
  const veinte = caso === "t9-20" || caso === "t9-20-espera";
  if (veinte) responderFlujoPlazo(caso === "t9-20-espera" ? null : ms ?? 1200);
  const p: PinMapa = { ...PIN, flujo: caso === "t9-30" || veinte ? FLUJO.tasa30 : FLUJO.hoy30 };
  const tasa = caso === "t9-hoy" ? null : 4.5;
  return (
    <div className="ex-pagina" data-explorar="pagina"><span aria-hidden="true" /><div className="ex" data-explorar="cliente" data-demo-regla={caso} data-tasa={tasa ?? "hoy"}>
      <div className="ex-cuerpo">
        <div className="ex-mapa-wrap" style={{ background: "var(--franco-bg)" }}>
          {abierta ? (
            <TarjetaPin pines={[p]} seleccionado={p.avisoId} uf={UF} analizados={{}} guardados={new Set()} generando={null} error={null}
              alCambiar={nada} alCerrar={() => setAbierta(false)} alGuardar={nada} alAnalizar={nada} alCompartir={nada}
              plazo={veinte ? 20 : null} plazoMapa={30} tasa={tasa} regla={{ aporte: APORTE, todos: false }} />
          ) : <button type="button" onClick={() => setAbierta(true)} style={{ margin: 16 }}>Abrir la tarjeta</button>}
        </div>
      </div>
    </div></div>
  );
}
