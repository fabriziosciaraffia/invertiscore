// ─────────────────────────────────────────────────────────────────────────────
// §30 DE FRANCO-BASE · LA MATRIZ DE PEDIDOS EN CADA PASO DEL GUION (09-dic-2026, prioridad cero del recorrido de la página).
// En el teléfono de Fabrizio, con «¿Cómo recibes tus ingresos?» pendiente, «Muéstrame en metro moneda» y «Quiero comparar deptos»
// recibían la misma pregunta otra vez. Ningún guion pedía algo a mitad del guion con la ficha del lector sin el lugar, así que el gate
// estaba verde. La matriz recorre CADA paso del guion y, en cada uno, una lista de pedidos, de tres maneras: con las reglas solas (el
// lector falló), con una ficha vacía (el lector no anotó nada) y con la ficha que el lector escribió ese día («Moneda» sin artículo).
// Lo que fija:
// · ningún pedido se contesta SOLO con la pregunta del guion, y ninguna respuesta sale vacía;
// · un lugar o un filtro que las reglas leen en la frase se atiende en todos los pasos (el mapa va a ese lugar);
// · las estaciones con artículo se reconocen sin él detrás de «metro» o «estación» (La Moneda, Los Leones, El Golf…).
// Módulo PURO, cero modelo.
// ─────────────────────────────────────────────────────────────────────────────
import { decidir, type Ctx, type Decision } from "../../../src/lib/franco-conversa/base/decidir";
import { estadoInicial, type EstadoConversacion, type Evento } from "../../../src/lib/franco-conversa/base/estado";
import type { Ficha } from "../../../src/lib/franco-conversa/base/ficha";
import { buscarLugar } from "../../../src/lib/franco-conversa/base/zona";
import { METRO_STATIONS } from "../../../src/lib/metro-stations";

const FICHA_VACIA: Ficha = { intencion: "otra", datos: [], tipo_renta: null, compra: null, corrige: [], lugar: null, dormitorios: null, depto: null, eco: false, al_contado: false, pregunta: null };
/** Las respuestas con que se avanza el guion: un monto donde pide un monto, si no la primera opción. */
const RESPUESTA: Record<string, string> = { renta: "1.800.000", renta2: "1.000.000", edad: "35", pie: "UF 400" };

/** Los pedidos con el lugar que el mapa tiene que mostrar (null = un filtro sobre el mapa) y la ficha que escribió el lector, si se sabe. */
export const PEDIDOS_LUGAR: ReadonlyArray<{ texto: string; lugar: string | null; fichaLugar?: string }> = [
  { texto: "Muéstrame en metro Los Leones", lugar: "Los Leones" },
  { texto: "Muéstrame en metro moneda", lugar: "La Moneda", fichaLugar: "moneda" },
  { texto: "Muéstrame deptos cerca del metro Moneda", lugar: "La Moneda", fichaLugar: "Moneda" },
  { texto: "muestrame en metro la moneda", lugar: "La Moneda" },
  { texto: "quiero ver en metro leones", lugar: "Los Leones" },
  { texto: "Muéstrame deptos en Ñuñoa", lugar: "Ñuñoa" },
  { texto: "Muéstrame los que se pagan solos", lugar: null },
  { texto: "Quiero ver deptos de 2 dormitorios", lugar: null },
  { texto: "Busca bajo UF 3.000", lugar: null },
];
/** Los demás pedidos: atendidos o no, nunca la pregunta sola. */
export const PEDIDOS_OTROS: readonly string[] = ["Quiero comparar deptos", "Muéstrame 3 deptos", "¿Cuál es el más barato?", "¿Cuál me recomiendas?", "Quiero invertir con Franco", "¿Hasta cuánto me alcanza?", "asdf qwerty"];

/** Los pasos del guion, uno por pregunta pendiente, con el estado justo cuando Franco la hace. */
export function pasosDelGuion(ctx: Ctx): Array<{ clave: string; e: EstadoConversacion }> {
  let e = estadoInicial({ cuenta: true });
  let r = decidir(e, { tipo: "empezar" }, ctx);
  e = r.estado;
  const out: Array<{ clave: string; e: EstadoConversacion }> = [];
  for (let i = 0; i < 16 && e.modo === "guion" && e.preguntaAbierta?.tipo === "dato"; i++) {
    const k = e.preguntaAbierta.clave;
    out.push({ clave: k, e });
    const op = r.decision.opciones[0];
    const ev: Evento = RESPUESTA[k] ? { tipo: "dice", texto: RESPUESTA[k] } : op ? { tipo: "toca", id: op.id } : { tipo: "dice", texto: "Ñuñoa" };
    r = decidir(e, ev, ctx);
    e = r.estado;
  }
  return out;
}

const SOLO_PREGUNTA = (d: Decision) => d.partes.length > 0 && d.partes.every((x) => x.p === "guion" || x.p === "guion_corto");
const ATIENDE_MAPA = (d: Decision) => d.partes.some((x) => x.p.startsWith("mostrar") || x.p.startsWith("zona_") || x.p.startsWith("no_alcanza") || x.p === "acotar" || x.p === "pocos" || x.p === "pocos_mapa");

export function matrizGuion(ctx: Ctx): string[] {
  const F: string[] = [];
  const pasos = pasosDelGuion(ctx);
  // El guion tiene que llegar lejos: si se corta en el primer paso, la matriz no mide nada.
  if (pasos.length < 6) F.push(`§30 · el guion de la matriz se cortó en ${pasos.length} pasos (${pasos.map((p) => p.clave).join(", ")})`);
  if (!pasos.some((p) => p.clave === "tipoRenta")) F.push("§30 · la matriz no pasa por «¿Cómo recibes tus ingresos?» (el paso del teléfono de Fabrizio)");
  const modos: Array<{ nombre: string; ficha: (t: { fichaLugar?: string }) => Ficha | null }> = [
    { nombre: "reglas", ficha: () => null },
    { nombre: "ficha vacía", ficha: () => ({ ...FICHA_VACIA, intencion: "pide_ver" }) },
    { nombre: "ficha del lector", ficha: (t) => (t.fichaLugar ? { ...FICHA_VACIA, intencion: "pide_ver", lugar: t.fichaLugar } : null) },
  ];
  let celdas = 0;
  for (const p of pasos) {
    for (const m of modos) {
      for (const q of PEDIDOS_LUGAR) {
        const ficha = m.ficha(q);
        if (m.nombre === "ficha del lector" && !ficha) continue;
        celdas++;
        const r = decidir(p.e, { tipo: "dice", texto: q.texto }, ficha ? { ...ctx, ficha } : ctx);
        const d = r.decision, donde = `${p.clave} · ${m.nombre} · «${q.texto}»`;
        if (!d.partes.length) F.push(`§30 · respuesta vacía en ${donde}`);
        else if (SOLO_PREGUNTA(d)) F.push(`§30 · repite la pregunta del guion en ${donde}`);
        else if (!ATIENDE_MAPA(d)) F.push(`§30 · no atiende el pedido en ${donde}: ${d.partes.map((x) => x.p).join("+")}`);
        else if (q.lugar && r.estado.mirando.lugar?.nombre !== q.lugar) F.push(`§30 · el mapa no va a ${q.lugar} en ${donde} (va a ${r.estado.mirando.lugar?.nombre ?? "ningún lugar"})`);
      }
      if (m.nombre === "ficha del lector") continue;
      for (const q of PEDIDOS_OTROS) {
        celdas++;
        const ficha = m.ficha({});
        const r = decidir(p.e, { tipo: "dice", texto: q }, ficha ? { ...ctx, ficha } : ctx);
        const donde = `${p.clave} · ${m.nombre} · «${q}»`;
        if (!r.decision.partes.length) F.push(`§30 · respuesta vacía en ${donde}`);
        else if (SOLO_PREGUNTA(r.decision)) F.push(`§30 · repite la pregunta del guion en ${donde}`);
      }
    }
  }
  if (celdas < 150) F.push(`§30 · la matriz corrió ${celdas} celdas (se esperaban más de 150)`);
  // Las estaciones con artículo, sin él, detrás de «metro»: cada una la suya (las de líneas futuras con el mismo nombre, la que opera).
  const ART = /^(La|Las|Los|El|Lo) /;
  const nombres = Array.from(new Set(METRO_STATIONS.map((s) => s.name)));
  const conArticulo = nombres.filter((n) => ART.test(n) && !/ L\d+$/.test(n));
  if (conArticulo.length < 20) F.push(`§30 · solo ${conArticulo.length} estaciones con artículo (¿cambió la lista?)`);
  const sinNombre = conArticulo.filter((n) => { const corto = n.replace(ART, "").toLowerCase(); const r = buscarLugar(`muéstrame en metro ${corto}`); return !(r?.lugar?.tipo === "estacion" && r.lugar.nombre === n); });
  if (sinNombre.length) F.push(`§30 · ${sinNombre.length} estaciones no se reconocen sin el artículo: ${sinNombre.join(", ")}`);
  // Sin «metro» delante, el nombre corto no es una estación: «con vista al bosque» no es El Bosque.
  if (buscarLugar("con vista al bosque")?.lugar) F.push("§30 · «con vista al bosque» se lee como la estación El Bosque");
  return F;
}
