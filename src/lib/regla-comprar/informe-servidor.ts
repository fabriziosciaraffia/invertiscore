// ─────────────────────────────────────────────────────────────────────────────
// EL NIVEL DEL INFORME, AL CREARLO (tanda 7, 15-dic-2026; docs/motor/regla-comprar-diseno.md §E). Solo con la regla encendida para la
// persona (interruptor.ts › reglaEncendida; con el candado puesto, solo las cuentas de prueba) y solo para un informe que salió de un
// aviso: los informes del asistente sin aviso siguen con el motor (decisión de Fabrizio, 15-dic-2026).
//   · Misma función y mismos insumos que la noche: calcularActivo con la tasa, la UF, la hora, la celda y el freno que guardó el cron
//     (activo/vivo-servidor.ts › avisoVivo), nunca la config de hoy.
//   · Si el informe usa el precio y el arriendo de la noche, el nivel es el guardado (el que la persona vio en el mapa o el correo); si la
//     persona cambió el precio o el arriendo, se recalcula con lo que puso. El pie y el plazo no mueven el nivel: solo la segunda capa.
//   · Se calcula una vez y se guarda en `results.regla`; al abrir el informe no se recalcula.
// Solo lee: no escribe en avisos_evaluados ni en scraped_properties.
// ─────────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from "@supabase/supabase-js";
import { calcularActivo, corridaConPie, corridaSinDeuda, evaluarCon, G_NORMAL, G_PESIMISTA, tirConG, VERSION_ACTIVO, type Insumos } from "@/lib/activo/regla-activo";
import { avisoVivo, type AvisoVivo } from "@/lib/activo/vivo-servidor";
import { reglaEncendida } from "./interruptor";
import { G_TABLA, objetivoDe, type FilaGanancia, type NivelRegla, type ReglaInforme } from "./informe";

const esNivel = (x: unknown): x is NivelRegla => x === "Comprar" || x === "Ajustar" || x === "No conviene";
const dos = (t: number | null) => (t == null || !Number.isFinite(t) ? null : Math.round(t * 100) / 100);

/** Lo que el informe trae: su aviso, su precio y su arriendo, y el crédito (pie y plazo). */
export interface PedidoReglaInforme { userId: string; avisoId: string; precioUF: number; arriendo: number; piePct: number; plazo: number }

/** ¿La persona cambió el precio o el arriendo contra la noche? Medio UF y un peso de tolerancia (redondeos). */
export function cambioContraNoche(x: Insumos, p: { precioUF: number; arriendo: number }): ReglaInforme["cambio"] {
  const precio = Math.abs(p.precioUF - x.aviso.precioUF) >= 0.5;
  const arriendo = Math.abs(p.arriendo - x.arriendoMensual) >= 1;
  return precio && arriendo ? "ambos" : precio ? "precio" : arriendo ? "arriendo" : null;
}

/** EL CÁLCULO, puro sobre el aviso ya leído (lo prueba el tier sin base). */
export function reglaDelAviso(a: AvisoVivo, p: Omit<PedidoReglaInforme, "userId" | "avisoId">): ReglaInforme | null {
  const cambio = cambioContraNoche(a.x, p);
  const x: Insumos = { ...a.x, aviso: { ...a.x.aviso, precioUF: p.precioUF }, candidato: { ...a.x.candidato, precioUF: p.precioUF }, arriendoMensual: p.arriendo };
  const gPes = a.gPesimista ?? Math.round((G_PESIMISTA + x.frenoPct) * 100) / 100;
  const gNormal = Math.round((G_NORMAL + x.frenoPct) * 100) / 100;
  let nivel: NivelRegla, nivelSinMargen: NivelRegla | null, rebajaPct: number | null, rebajaSobre15: boolean | null, gEmpate: number | null;
  let valorMedioUF: number | null, testigo: string | null, fuente: ReglaInforme["fuente"];
  if (!cambio && esNivel(a.nivel) && a.version === VERSION_ACTIVO) {
    // Los datos de la noche con el cálculo de hoy: el nivel es el guardado, el mismo que la persona vio. Una fila de una versión
    // anterior (p. ej., de antes del margen del 15-dic-2026, todavía en la cola) se recalcula: su nivel no es el de la regla de hoy.
    nivel = a.nivel; nivelSinMargen = esNivel(a.nivelSinMargen) ? a.nivelSinMargen : null;
    rebajaPct = a.rebajaPct; rebajaSobre15 = a.rebajaSobre15; gEmpate = a.gEmpate; valorMedioUF = a.baseUF; testigo = a.testigo; fuente = "noche";
  } else {
    const r = calcularActivo(x);
    if (!r) return null;
    nivel = r.nivel; nivelSinMargen = r.nivelSinMargen; rebajaPct = r.rebajaPct; rebajaSobre15 = r.rebajaSobre15; gEmpate = r.gEmpate;
    valorMedioUF = r.valorMedioUF; testigo = r.testigo; fuente = "vivo";
  }
  const objetivoUF = nivel === "Ajustar" ? objetivoDe(p.precioUF, rebajaPct) : null;
  const cond = x.aviso.condicion;
  const g = gPes / 100;
  const cDepto = valorMedioUF == null ? null : corridaSinDeuda(x, p.precioUF);
  const tirDepto = cDepto && valorMedioUF != null ? dos(tirConG(cDepto, x.cfg.uf, x.asOf, g, valorMedioUF, cond)) : null;
  const eObj = objetivoUF != null ? evaluarCon(x, objetivoUF) : null;
  const tirObjetivo = eObj && eObj.base != null ? dos(tirConG(eObj.c, x.cfg.uf, x.asOf, g, eObj.base, cond)) : null;
  const cPlata = valorMedioUF == null ? null : corridaConPie(x, p.precioUF, p.piePct, p.plazo);
  const tirPlata = cPlata && valorMedioUF != null ? dos(tirConG(cPlata, x.cfg.uf, x.asOf, g, valorMedioUF, cond)) : null;
  // LA TABLA «SI EL DEPTO SUBE DE VALOR» (tanda 7, segunda parte; lámina 19b): las MISMAS dos corridas (sin crédito y con el pie y el plazo
  // del informe) con g 1, 3 y 5 %. La fila de lo esperable reusa tirDepto y tirPlata tal cual —la caja de la portada y la tabla dicen el
  // mismo número—, y si lo esperable no es 1, 3 ni 5 % entra como cuarta fila, en su orden.
  const tg = (c: typeof cDepto, gg: number) => (c && valorMedioUF != null ? dos(tirConG(c, x.cfg.uf, x.asOf, gg / 100, valorMedioUF, cond)) : null);
  const tabla: FilaGanancia[] = [...G_TABLA, gPes].filter((v, i, a) => a.indexOf(v) === i).sort((a, b) => a - b)
    .map((gg) => (gg === gPes ? { g: gg, depto: tirDepto, plata: tirPlata, esperable: true } : { g: gg, depto: tg(cDepto, gg), plata: tg(cPlata, gg), esperable: false }));
  return {
    version: VERSION_ACTIVO, nivel, nivelSinMargen, rebajaPct, rebajaSobre15, precioUF: p.precioUF, objetivoUF,
    gEsperable: gPes, gNormal, gEmpate, tirDepto, tirObjetivo, valorMedioUF, testigo, tirPlata, tabla, piePct: p.piePct, plazo: p.plazo,
    cambio, fuente, insumos: { tasa: x.cfg.tasa, uf: x.cfg.uf, at: a.at },
  };
}

/** EL NIVEL DEL INFORME: null si la regla no está encendida para la persona, si el aviso no tiene el cálculo de la noche o si algo
 *  falla (el informe se crea igual, con el motor). */
export async function reglaParaInforme(admin: SupabaseClient, p: PedidoReglaInforme, deps: { encendida?: typeof reglaEncendida; vivo?: typeof avisoVivo } = {}): Promise<ReglaInforme | null> {
  try {
    if (!(await (deps.encendida ?? reglaEncendida)(admin, p.userId))) return null;
    const a = await (deps.vivo ?? avisoVivo)(admin, p.avisoId, { conRadio: true });
    if (!a) return null;
    return reglaDelAviso(a, p);
  } catch (e) {
    console.error("[regla-comprar/informe] nivel del informe:", e);
    return null;
  }
}
