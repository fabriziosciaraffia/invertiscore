// ─────────────────────────────────────────────────────────────────────────────
// EL LECTOR POR PÁGINAS ABIERTAS · LA BASE (encendido el 14-dic-2026). Las dependencias de una corrida (escribir.ts) contra
// Supabase con el cliente de service role. Escribe solo por las funciones del lector (migraciones 20261213_lector_abierto_*):
// lector_marcar_leidos, lector_precios_venta y lector_historial; los nuevos con un upsert que ignora los repetidos.
//
// El orden importa: primero lo de los avisos (fechas, precios, nuevos, historial) y AL FINAL `lectura_rutas`, que es lo que
// marca la ruta como leída esta noche. Si algo falla a medio camino, la ruta queda sin leer y la corrida siguiente la repite:
// todo lo anterior es idempotente (la misma fecha, el mismo precio, el nuevo ya existe, el historial es uno por día).
// ─────────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from "@supabase/supabase-js";
import calendario from "./calendario.json";
import { leerPagina, leerRobots } from "./pagina";
import type { EstadoAviso, FilaBase, Operacion } from "./plan";
import { CLAVE_FUSIBLE, CLAVE_INTERRUPTOR, valorFusible } from "./noche";
import type { DepsCorrida, EscrituraCorrida } from "./escribir";
import { alertarEntradaDelLector } from "../alertas-lectura-servidor";
import { CLAVE_GRUPOS_LEIDOS } from "../alertas-lectura";

const CALENDARIO = calendario as Array<{ noche: number; rutas: string[] }>;

async function leerConfig(sb: SupabaseClient, key: string): Promise<string | null> {
  const { data, error } = await sb.from("config").select("value").eq("key", key).maybeSingle();
  if (error) throw new Error(`config ${key}: ${error.message}`);
  return (data as { value?: string | null } | null)?.value ?? null;
}

async function guardarConfig(sb: SupabaseClient, key: string, value: string): Promise<void> {
  const { error } = await sb.from("config").upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) throw new Error(`config ${key}: ${error.message}`);
}

const tandas = <T>(xs: T[], n: number): T[][] => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));

export function depsCorrida(sb: SupabaseClient): DepsCorrida {
  return {
    ahora: () => new Date(),
    interruptor: () => leerConfig(sb, CLAVE_INTERRUPTOR),
    fusible: () => leerConfig(sb, CLAVE_FUSIBLE),
    ponerFusible: (motivo) => guardarConfig(sb, CLAVE_FUSIBLE, valorFusible(motivo, new Date())),
    rutasDeLaNoche: (noche) => CALENDARIO.find((n) => n.noche === noche)?.rutas ?? [],

    async rutasLeidasDesde(desde) {
      const { data, error } = await sb.from("lectura_rutas").select("ruta").gte("ultima_lectura", desde.toISOString()).limit(1000);
      if (error) throw new Error(`lectura_rutas: ${error.message}`);
      return new Set(((data ?? []) as Array<{ ruta: string }>).map((x) => x.ruta));
    },

    async rutasEnBitacoraDesde(desde) {
      const { data, error } = await sb.from("lecturas_lector").select("rutas").eq("seco", false).eq("estado", "ok").gte("inicio", desde.toISOString()).limit(1000);
      if (error) throw new Error(`lecturas_lector: ${error.message}`);
      return ((data ?? []) as Array<{ rutas: number | null }>).reduce((s, x) => s + Number(x.rutas ?? 0), 0);
    },

    robots: leerRobots,
    leer: leerPagina,
    esperar: (ms) => new Promise((ok) => setTimeout(ok, ms)),

    async filas(op, numeros) {
      if (!numeros.length) return [];
      const { data, error } = await sb.rpc("lector_filas_por_numero", { p_type: op, p_numeros: numeros });
      if (error) throw new Error(`lector_filas_por_numero: ${error.message}`);
      // Todas las filas del número, también las de obra nueva e inactivas: el plan decide (igual que la simulación). Filtrarlas
      // acá haría pasar por nuevo un aviso que ya está, y lo insertaría repetido con otro source_id.
      return (data ?? []) as Array<FilaBase & { numero: number }>;
    },

    async ufDelDia() {
      const { data, error } = await sb.from("uf_diaria").select("fecha, valor").gte("fecha", "2026-01-01").order("fecha", { ascending: true }).limit(1000);
      if (error) throw new Error(`uf_diaria: ${error.message}`);
      const filas = ((data ?? []) as Array<{ fecha: string; valor: number | string }>).map((r) => [String(r.fecha).slice(0, 10), Number(r.valor)] as const);
      return (dia: string) => { let v: number | null = null; for (const [f, u] of filas) { if (f <= dia) v = u; else break; } return v; };
    },

    async vistosDeRutas(rutas) {
      const out = new Map<string, EstadoAviso & { visto_at: string }>();
      if (!rutas.length) return out;
      for (let desde = 0; ; desde += 1000) {
        const { data, error } = await sb.from("lectura_avisos_vistos").select("op, numero, ruta, visto_at, faltas").in("ruta", rutas).order("op").order("numero").range(desde, desde + 999);
        if (error) throw new Error(`lectura_avisos_vistos: ${error.message}`);
        for (const v of (data ?? []) as Array<{ op: Operacion; numero: number; ruta: string; visto_at: string; faltas: number }>) out.set(`${v.op}:${v.numero}`, { ruta: v.ruta, faltas: v.faltas, visto_at: v.visto_at });
        if (!data || data.length < 1000) break;
      }
      return out;
    },

    async escribir(w: EscrituraCorrida) {
      const n = { fecha: 0, precio: 0, nuevos: 0, historial: 0, rutas: 0, vistos: 0 };
      for (const t of tandas(w.leidos, 1000)) {
        const { data, error } = await sb.rpc("lector_marcar_leidos", { p_ids: t, p_ahora: w.ahora });
        if (error) throw new Error(`lector_marcar_leidos: ${error.message}`);
        n.fecha += Number(data ?? 0);
      }
      for (const t of tandas(w.precios, 500)) {
        const { data, error } = await sb.rpc("lector_precios_venta", { p: t });
        if (error) throw new Error(`lector_precios_venta: ${error.message}`);
        n.precio += Number(data ?? 0);
      }
      for (const t of tandas(w.nuevos, 200)) {
        const { data, error } = await sb.from("scraped_properties").upsert(t, { onConflict: "source,source_id", ignoreDuplicates: true }).select("id");
        if (error) throw new Error(`nuevos: ${error.message}`);
        n.nuevos += (data ?? []).length;
      }
      for (const t of tandas(w.historial, 1000)) {
        const { data, error } = await sb.rpc("lector_historial", { p: t });
        if (error) throw new Error(`lector_historial: ${error.message}`);
        n.historial += Number(data ?? 0);
      }
      // Al final, la ruta leída (y con ella, lo que se vio en cada una).
      const ultima = new Date(w.ahora + "Z").toISOString();
      const filasRutas = w.rutas.map((r) => ({ ruta: r.ruta, noche: r.noche, ultima_lectura: ultima, ultimo_status: r.status, ultimo_total: r.total, entera: r.entera, con_cero: r.con_cero }));
      if (filasRutas.length) {
        const { data: previas, error: ePrev } = await sb.from("lectura_rutas").select("ruta, pasadas").in("ruta", filasRutas.map((r) => r.ruta));
        if (ePrev) throw new Error(`lectura_rutas: ${ePrev.message}`);
        const pasadas = new Map(((previas ?? []) as Array<{ ruta: string; pasadas: number }>).map((p) => [p.ruta, p.pasadas]));
        const { error } = await sb.from("lectura_rutas").upsert(filasRutas.map((r) => ({ ...r, pasadas: (pasadas.get(r.ruta) ?? 0) + 1 })), { onConflict: "ruta" });
        if (error) throw new Error(`lectura_rutas: ${error.message}`);
        n.rutas = filasRutas.length;
      }
      for (const t of tandas(w.vistos, 1000)) {
        const { error } = await sb.from("lectura_avisos_vistos").upsert(t, { onConflict: "op,numero" });
        if (error) throw new Error(`lectura_avisos_vistos: ${error.message}`);
        n.vistos += t.length;
      }
      return n;
    },

    async alertarControl(detalle, status) {
      await alertarEntradaDelLector(sb, { codigo: "control", detalle: `la fuente respondió con un control o un bloqueo (${status ?? "?"}): ${detalle}` });
    },

    async alertarEstado(detalle) {
      await alertarEntradaDelLector(sb, { codigo: "estado", detalle });
    },

    async marcarGrupo(noche, ahora) {
      const antes = await leerConfig(sb, CLAVE_GRUPOS_LEIDOS);
      let o: Record<string, string> = {};
      try { o = antes ? (JSON.parse(antes) as Record<string, string>) : {}; } catch { o = {}; }
      o[`noche-${noche}`] = ahora.toISOString();
      await guardarConfig(sb, CLAVE_GRUPOS_LEIDOS, JSON.stringify(o));
    },
  };
}

/** La bitácora en `lecturas_lector`: una fila por corrida que leyó algo (o que falló), con su resumen. Las corridas que no leen
 *  (antes del inicio, apagado, fusible, noche completa) quedan solo en el latido y el resultado del cron. */
export async function registrarBitacora(sb: SupabaseClient, inicio: Date, f: { noche: number | null; rutas: number; paginas: number; bytesRed: number; control: string | null; estado: "ok" | "control" | "error"; resumen: Record<string, unknown> }): Promise<void> {
  const { error } = await sb.from("lecturas_lector").insert({ inicio: inicio.toISOString(), fin: new Date().toISOString(), seco: false, noche: f.noche, rutas: f.rutas, paginas: f.paginas, bytes_red: f.bytesRed, control: f.control, estado: f.estado, resumen: f.resumen });
  if (error) console.error(`[lector-noche] bitácora: ${error.message}`);
}
