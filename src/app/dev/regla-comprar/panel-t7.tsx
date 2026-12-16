// /dev/regla-comprar?caso=t7-panel (tanda 7, segunda parte): LO QUE RODEA AL INFORME CON LA REGLA, con los casos t7 y sin leer la base.
//   · «Tus informes» del panel: cada informe con la regla dice el chip de su nivel y no el puntaje (la fila de renta corta, sin regla,
//     queda como hoy, para comparar);
//   · la línea «tu informe» de las tarjetas ya analizadas (mapa, selección y Guardados): el nivel, sin puntaje;
//   · la descripción de la vista previa del enlace (la de /analisis/[id]): el titular de la portada, sin el Franco Score.
// La imagen para compartir de cada caso está en /dev/regla-comprar/og?caso=….
import { Archive } from "@/app/dashboard/archive";
import { parseParams } from "@/app/dashboard/dashboard-helpers";
import { ChipInformePropio } from "@/components/guia/ChipInformePropio";
import type { AnalisisDashboardRow } from "@/lib/dashboard-query";
import { COMPARTIR_REGLA, nivelVisible, veredictoDeRegla } from "@/lib/regla-comprar/informe";
import { conNivel } from "@/lib/regla-comprar/panel-servidor";
import { informeDeMuestra } from "./muestra-t7";
import "@/app/dashboard/casa.css";

const CASOS = ["t7-comprar", "t7-ajustar", "t7-por-poco", "t7-no", "t7-no-15"] as const;

export function DemoPanelT7() {
  const informes = CASOS.map((caso, i) => ({ caso, i, ...informeDeMuestra(caso) }));
  const filas: AnalisisDashboardRow[] = informes.map(({ caso, i, results, regla, comuna, m }) => ({
    id: `00000000-0000-4000-8000-00000000000${i + 1}`, user_id: "qa", nombre: `Depto de muestra (${caso.replace("t7-", "")})`, direccion: null, comuna,
    tipo_analisis: "long-term", ambas_group_id: null, ambas_role: null, dormitorios: m?.dormitorios ?? 2, banos: m?.banos ?? 1, superficie: m?.m2 ?? 50,
    precio: m?.precioUF ?? 0, score: results?.score ?? 0, created_at: `2026-12-1${5 - Math.min(i, 4)}T15:00:00Z`, is_premium: true, pending_payment: false,
    score_efectivo: results?.score ?? 0, flujo: results?.metrics?.flujoNetoMensual ?? 0, cap_rate: null, multiplicador: null,
    // El veredicto guardado en la fila es el del motor (como lo escribe la ruta al crear el informe): el panel no lo muestra con la regla.
    veredicto: results?.veredicto ?? null, veredicto_norm: regla ? veredictoDeRegla(regla) : "AJUSTA SUPUESTOS",
    es_unidad: true, u_comprar: false, u_ajusta: false, u_buscar: false, de_franco: true,
  }));
  const sinRegla: AnalisisDashboardRow = { ...filas[0], id: "00000000-0000-4000-8000-000000000009", nombre: "Informe sin regla (de antes)", veredicto: "AJUSTA SUPUESTOS", veredicto_norm: "AJUSTA SUPUESTOS", score: 61, score_efectivo: 61, created_at: "2026-12-01T15:00:00Z", de_franco: false };
  const niveles = Object.fromEntries(informes.filter((x) => x.regla).map((x, k) => [filas[k].id, nivelVisible(x.regla!)]));
  const rows = [...conNivel(filas, niveles), sinRegla];
  const stats = {
    total: rows.length, flujo_positivo: rows.filter((r) => r.flujo >= 0).length, score_promedio: 0,
    por_modalidad: { long_term: rows.length, short_term: 0, ambas: 0 },
    por_veredicto: { COMPRAR: rows.filter((r) => r.veredicto_norm === "COMPRAR").length, "AJUSTA SUPUESTOS": rows.filter((r) => r.veredicto_norm === "AJUSTA SUPUESTOS").length, "BUSCAR OTRA": rows.filter((r) => r.veredicto_norm === "BUSCAR OTRA").length },
    por_origen: { franco: filas.length, mios: 1 },
  };
  return (
    <main className="mx-auto max-w-[1100px] px-4 py-6" data-caso="t7-panel" style={{ fontFamily: "var(--font-ui), Inter, sans-serif" }}>
      <h1 className="mb-3 text-[18px] font-semibold">Tus informes</h1>
      <Archive rows={rows} siblings={new Map()} total={rows.length} hasMore={false} params={parseParams({})} stats={stats} unidadesVisibles={rows.length} conRegla />
      <h2 className="mb-2 mt-8 text-[15px] font-semibold">La línea «tu informe» de las tarjetas</h2>
      <ul className="flex flex-col gap-2" data-caso="tarjetas">
        {informes.filter((x) => x.regla).map((x) => (
          <li key={x.caso}>
            <ChipInformePropio resumen={{ veredicto: veredictoDeRegla(x.regla!), score: null, fecha: "2026-12-15T15:00:00Z", nivel: nivelVisible(x.regla!) }} noche={{ veredicto: x.results?.veredicto ?? null, score: x.results?.score ?? null }} enColumna={false} />
          </li>
        ))}
      </ul>
      <h2 className="mb-2 mt-8 text-[15px] font-semibold">La descripción de la vista previa del enlace</h2>
      <ul className="flex flex-col gap-2 text-[14px]" data-caso="vista-previa">
        {informes.filter((x) => x.regla).map((x) => (
          <li key={x.caso}>{COMPARTIR_REGLA.descripcion("", x.regla!, x.comuna)}</li>
        ))}
      </ul>
    </main>
  );
}
