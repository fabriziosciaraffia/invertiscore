// ─────────────────────────────────────────────────────────────────────────────
// EL TURNO DEL BANCO: el mismo camino que POST /api/asesoria/conversar (rama del mapa), sin red y sin modelo.
//   quietoTrasComparar → planComparar (con lo que la pantalla tiene abierto y los 3 a la vista) → respuestaComparar
//   → si no: el lector SIMULADO (la ficha que escribe el caso, o ninguna = las reglas solas) → decidir → armarRespuesta.
// Donde la ruta llamaría al modelo (la duda), el banco deja «‹va al modelo›» y lo anota: la capa gratis no sabe qué diría el modelo,
// solo que la pregunta fue a él y con qué. Lo de la duda se mide en la capa con gasto.
// Si la ruta cambia de orden, este archivo cambia con ella (lo vigila el encabezado del caso de la ruta en el documento fase 0).
// ─────────────────────────────────────────────────────────────────────────────
import { decidir, type Ctx } from "../../../src/lib/franco-conversa/base/decidir";
import { armarRespuesta, type RespuestaConversar } from "../../../src/lib/franco-conversa/base/conversar";
import type { EstadoConversacion, Evento } from "../../../src/lib/franco-conversa/base/estado";
import type { Ficha } from "../../../src/lib/franco-conversa/base/ficha";
import { lineasComparacion, planComparar, quietoTrasComparar, respuestaComparar, type PlanCmp } from "../../../src/lib/franco-conversa/base/comparar-mapa-charla";
import type { DeptoCmpMapa } from "../../../src/lib/explorar/comparar-mapa";
import { codigosEnTexto } from "../../../src/lib/explorar/codigo";
import { respuestaCodigo, type CodigoResuelto } from "../../../src/lib/franco-conversa/base/codigos-charla";

export const AL_MODELO = "‹va al modelo›";

export interface Pantalla { ids: string[]; cols: DeptoCmpMapa[]; str: boolean; pie: number; plazo: number }
export interface SalidaTurno {
  /** Por dónde salió: la comparación por código, decidir por código, o decidir con la duda al modelo. */
  via: "comparar" | "codigo" | "modelo" | "nada";
  /** Las partes de decidir (o «cmp:<plan>» en la comparación). */
  partes: string[];
  plan: PlanCmp;
  /** Las burbujas tal como las ve la persona (la del modelo, como AL_MODELO). */
  burbujas: string[];
  /** Los mensajes que no son texto (la tabla de la comparación). */
  bloques: string[];
  opciones: string[];
  sugerencias: string[];
  campo: string | null;
  acciones: string[];
  /** La pregunta que iría al modelo, si va. */
  preguntaModelo: string | null;
  /** Con la comparación abierta, lo que la ruta le pasa al modelo de la duda (lineasComparacion); null si no va o no la lleva. */
  comparacionAlModelo: string | null;
  estado: EstadoConversacion;
  r: RespuestaConversar;
}

const FICHA_BASE: Ficha = { intencion: "otra", datos: [], tipo_renta: null, compra: null, corrige: [], lugar: null, dormitorios: null, depto: null, eco: false, al_contado: false, pregunta: null };
export const fichaDe = (p: Partial<Ficha>): Ficha => ({ ...FICHA_BASE, ...p });

export function turno(e: EstadoConversacion, ev: Evento, ctx: Ctx, o: { pantalla?: Pantalla | null; ficha?: Ficha | null; colsServidor?: (ids: string[]) => DeptoCmpMapa[]; resolver?: (nums: number[]) => CodigoResuelto[]; codigos?: Readonly<Record<string, number>> } = {}): SalidaTurno {
  const pantalla = o.pantalla ?? null;
  const fin = (via: SalidaTurno["via"], partes: string[], plan: PlanCmp, r: RespuestaConversar, preguntaModelo: string | null): SalidaTurno => ({
    via, partes, plan, r, preguntaModelo, estado: r.estado,
    // Como la ruta: con la comparación abierta (la pantalla la manda), sus cifras van con la duda.
    comparacionAlModelo: via === "modelo" && pantalla?.cols.length ? lineasComparacion(pantalla.cols, { str: pantalla.str, pie: pantalla.pie, plazo: pantalla.plazo }) : null,
    // La frase que va sobre la tabla de la comparación también se lee en el chat (tanda 8: «Estas son las dos comunas, lado a lado.»).
    burbujas: r.mensajes.filter((m) => m.tipo === "texto" || m.tipo === "comparacion_mapa").map((m) => (m as { texto: string }).texto),
    bloques: r.mensajes.filter((m) => m.tipo !== "texto").map((m) => m.tipo),
    opciones: r.opciones.map((x) => x.texto), sugerencias: r.sugerencias ?? [], campo: r.campo ?? null, acciones: r.acciones.map((a) => a.tipo),
  });
  const quieto = quietoTrasComparar(ev, e, ctx.puntoMuertoS);
  if (quieto) return fin("nada", [], null, quieto, null);
  // Como la ruta: una frase con un código se resuelve por código, antes de comparar y del lector (el identificador, 11-dic-2026).
  const pedidos = ev.tipo === "dice" && !ev.guiado ? codigosEnTexto(ev.texto) : [];
  if (pedidos.length && o.resolver) {
    // Como la ruta: lo que la pantalla puede traer (el servidor arma el pin de los deptos evaluados: acá, los del universo) y la comparación abierta.
    const rc = respuestaCodigo(ev, e, o.resolver(pedidos), { puntoMuertoS: ctx.puntoMuertoS, abiertos: pantalla?.ids ?? null, cargable: (id) => ctx.universo.some((u) => u.id === id) });
    if (rc) return fin("codigo", ["codigo"], null, rc, null);
  }
  // Y los códigos de sus 3 van en el contexto de decidir.
  if (o.codigos && e.mirando.tres.length) ctx = { ...ctx, codigos: o.codigos };
  const aLaVista = e.mirando.tres.map((id) => ctx.universo.find((c) => c.id === id)).filter((c): c is NonNullable<typeof c> => !!c).map((c) => ({ id: c.id, precioUF: c.precioUF }));
  const plan = planComparar(ev, e, pantalla?.ids ?? null, aLaVista);
  if (plan) {
    // La ruta lee las cifras del servidor para los ids del plan; el banco las toma de la pantalla del caso (las mismas que la vista).
    // Sin la comparación en pantalla (una guardada en la conversación: tanda 4), la ruta lee del servidor las cifras de esos ids.
    const cols = plan.tipo === "pedir" ? null : pantalla ? pantalla.cols.filter((c) => plan.ids.includes(c.avisoId)) : o.colsServidor ? o.colsServidor(plan.ids) : null;
    const r = respuestaComparar(plan, e, cols && cols.length ? cols : null, { str: pantalla?.str ?? false, pie: pantalla?.pie ?? 20, plazo: pantalla?.plazo ?? 30, puntoMuertoS: ctx.puntoMuertoS });
    return fin("comparar", [`cmp:${plan.tipo === "pregunta" ? plan.q : plan.tipo}`], plan, r, null);
  }
  const c2: Ctx = o.ficha ? { ...ctx, ficha: o.ficha } : ctx;
  const d = decidir(e, ev, c2);
  const partes = d.decision.partes.map((x) => x.p);
  const duda = d.decision.partes.find((x): x is Extract<typeof x, { p: "duda" }> => x.p === "duda");
  const r = armarRespuesta({ estado: d.estado, decision: d.decision, duda: () => AL_MODELO, puntoMuertoS: ctx.puntoMuertoS });
  return fin(d.decision.modelo ? "modelo" : d.decision.nada ? "nada" : "codigo", partes, null, r, duda?.pregunta ?? null);
}
