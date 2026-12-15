// ─────────────────────────────────────────────────────────────────────────────
// TIER LECTOR-NOCHE (14-dic-2026, el encendido del lector por páginas abiertas; 0 tokens, sin red ni base). La corrida que
// escribe (`src/lib/avisos/lector-abierto/escribir.ts`) con dobles en todas sus dependencias, y el cableado del cron
// `/api/cron/lector-noche`. Fija las reglas del primer encendido (decisión de Fabrizio, 13-dic-2026):
//   §1 la noche: la noche 1 es el 15-dic UTC (el lunes 14 en Chile) y rota cada 7 días; antes del inicio no lee; hasta 6 rutas
//      por corrida, las que faltan esta noche, con 8 s entre página y página;
//   §2 el interruptor (`config.lector_abierto_encendido` = apagado) y el fusible: con cualquiera de los dos no lee nada;
//   §3 el control (403, 429, captcha o desafío, en el robots o en una página): se detiene SIN escribir nada de la corrida, deja
//      el fusible y avisa;
//   §4 lo que escribe: fecha de los conocidos, precio de venta solo si cambió en UF hasta 30 % (lo demás, a revisar), arriendo
//      conocido solo fecha, nuevos con número (arriendo con `precio_aproximado`), número 0 nunca, historial uno por aviso;
//   §5 sin bajas (solo faltas) y sin reactivación: nada de la corrida pone ni quita `is_active`;
//   §6 la noche completa se marca para la alerta del grupo atrasado (C5);
//   §7 el cableado: el cron programado de 01:00 a 02:50 UTC cada 10 minutos, vigilado, en los de varias corridas al día; la
//      base solo por las funciones del lector, la ruta leída al final, y la migración del repo igual a la base;
//   §8 la noche avanza (15-dic-2026, tras la noche 1: doce corridas leyeron las mismas 6 rutas porque Next 14.2 guardaba en su
//      caché de datos cada GET de supabase-js y cada corrida veía la lectura vacía de las 01:00): una noche entera de corridas
//      seguidas lee cada ruta una sola vez y termina; con la noche completa no pide nada al portal (ni el robots); si lo que
//      ve la corrida está viejo (la bitácora dice más rutas leídas que la base) se detiene sin pedir nada y avisa; y el
//      cableado: la ruta sin caché de datos (`fetchCache = "force-no-store"`) y la base por el cliente sin caché.
//
// Mutaciones verificadas en rojo (14-dic-2026, cada una revertida): N-a el interruptor ignorado · N-b el fusible ignorado ·
// N-c un control que no detiene · N-d un control que igual escribe · N-e sin fusible tras un control · N-f más de 6 rutas por
// corrida · N-g la noche corrida en un día · N-h sin pausa entre páginas · N-i las bajas encendidas · N-j la reactivación
// encendida · N-k el tope del 30 % apagado · N-l la ruta marcada leída antes de escribir · N-m el cron fuera de vercel.json ·
// N-n antes del inicio lee.
// Mutaciones verificadas en rojo (15-dic-2026, cada una revertida): N-o sin la guarda del estado · N-p la guarda sin avisar ·
// N-q con la noche completa pide el robots · N-r la ruta sin `fetchCache` · N-s la ruta con el cliente de siempre · N-t el
// cliente sin caché sin `no-store` · N-u las rutas leídas sin filtrar por la noche (relee todo).
//
// Solo:  node --env-file=.env.local --import tsx scripts/eval/golden/lector-noche-catch-test.ts
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as N from "../../../src/lib/avisos/lector-abierto/noche";
import * as P from "../../../src/lib/avisos/lector-abierto/plan";
import { Control, type ItemListado, type PaginaListado } from "../../../src/lib/avisos/lector-abierto/pagina";
import { correrLector, type DepsCorrida, type EscrituraCorrida } from "../../../src/lib/avisos/lector-abierto/escribir";
import calendario from "../../../src/lib/avisos/lector-abierto/calendario.json";
import { CRONS_VIGILADOS } from "../../../src/lib/cron-heartbeat";
import { CRONS_VARIAS_AL_DIA } from "../../../src/lib/cron-alertas";

const RAIZ = join(__dirname, "..", "..", "..");
const leer = (p: string) => readFileSync(join(RAIZ, p), "utf8").replace(/\r\n/g, "\n");
const sinComentarios = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const CAL = calendario as Array<{ noche: number; rutas: string[] }>;

const SID = (n: number) => `https://www.toctoc.com/propiedades/compracorredorasr/departamento/nunoa/depto-en-nunoa/${n}`;
const item = (o: Partial<ItemListado> = {}): ItemListado => ({
  id: 100, op: "venta", comuna: "Ñuñoa",
  precios: [{ order: 1, prefix: "UF", value: "5.000" }, { order: 2, prefix: "$", value: "197.500.000" }],
  sup: ["70"], dorm: ["2"], banos: ["2"], lat: -33.45, lng: -70.6, titulo: "Depto", url: "/venta/departamento/metropolitana/nunoa/b_abc123",
  ...o,
});
const fila = (o: Partial<P.FilaBase & { numero: number }> = {}): P.FilaBase & { numero: number } => ({
  id: "f1", source_id: SID(100), type: "venta", condicion: "usado", precio: 190_000_000, moneda: "CLP",
  superficie_m2: 70, dormitorios: 2, banos: 2, lat: -33.45, lng: -70.6, is_active: true, numero: 100, ...o,
} as P.FilaBase & { numero: number });

/** Las 01:00 UTC del 15-dic-2026: la primera corrida de la noche 1. */
const NOCHE1 = new Date("2026-12-15T01:00:00Z");
const UF: Record<string, number> = { "2026-12-08": 41495.04, "2026-12-14": 41530 };

interface Doble {
  deps: DepsCorrida;
  leidas: string[];
  robots: number;
  estados: string[];
  esperas: number[];
  escrito: EscrituraCorrida[];
  fusible: string[];
  alertas: string[];
  grupos: number[];
}

function doble(o: {
  ahora?: Date;
  interruptor?: string | null;
  fusible?: string | null;
  yaLeidas?: string[];
  /** Cuántas rutas dice la bitácora de esta noche; por defecto, las ya leídas. */
  bitacora?: number;
  paginas?: Record<string, PaginaListado | Error>;
  robots?: string[] | Error;
  filas?: Array<P.FilaBase & { numero: number }>;
  antes?: Map<string, P.EstadoAviso & { visto_at: string }>;
} = {}): Doble {
  const d: Doble = { leidas: [], robots: 0, estados: [], esperas: [], escrito: [], fusible: [], alertas: [], grupos: [], deps: null as unknown as DepsCorrida };
  d.deps = {
    ahora: () => o.ahora ?? NOCHE1,
    interruptor: async () => o.interruptor ?? null,
    fusible: async () => o.fusible ?? null,
    ponerFusible: async (m) => { d.fusible.push(m); },
    rutasDeLaNoche: (n) => CAL.find((c) => c.noche === n)?.rutas ?? [],
    rutasLeidasDesde: async () => new Set(o.yaLeidas ?? []),
    rutasEnBitacoraDesde: async () => o.bitacora ?? (o.yaLeidas ?? []).length,
    robots: async () => { d.robots++; if (o.robots instanceof Error) throw o.robots; return o.robots ?? []; },
    leer: async (ruta) => {
      d.leidas.push(ruta);
      const p = o.paginas?.[ruta];
      if (p instanceof Error) throw p;
      return p ?? { ruta, status: 200, total: 0, items: [], bytesRed: 10, bytes: 10, ms: 1 };
    },
    esperar: async (ms) => { d.esperas.push(ms); },
    filas: async (op, nums) => (o.filas ?? []).filter((f) => f.type === op && nums.includes(f.numero)),
    ufDelDia: async () => (dia: string) => { let v: number | null = null; for (const k of Object.keys(UF).sort()) if (k <= dia) v = UF[k]; return v; },
    vistosDeRutas: async () => o.antes ?? new Map(),
    escribir: async (w) => { d.escrito.push(w); return { fecha: w.leidos.length }; },
    alertarControl: async (m) => { d.alertas.push(m); },
    alertarEstado: async (m) => { d.estados.push(m); },
    marcarGrupo: async (n) => { d.grupos.push(n); },
  };
  return d;
}

export async function runLectorNocheTier(): Promise<{ hard: number }> {
  console.log("\n─── TIER LECTOR-NOCHE (el lector encendido: la corrida que escribe y su cableado · 0 tokens) ───");
  const fallas: string[] = [];
  const F = (m: string) => fallas.push(m);
  const N1 = CAL.find((c) => c.noche === 1)!.rutas;
  const RV = N1.find((r) => r.startsWith("/venta/"))!;
  const RA = N1.find((r) => r.startsWith("/arriendo/"))!;

  // §1 la noche
  {
    if (N.nocheDe(NOCHE1) !== 1 || N.nocheDe(new Date("2026-12-15T02:50:00Z")) !== 1) F("§1 la noche del 15-dic UTC no es la noche 1");
    if (N.nocheDe(new Date("2026-12-16T01:00:00Z")) !== 2 || N.nocheDe(new Date("2026-12-21T02:00:00Z")) !== 7 || N.nocheDe(new Date("2026-12-22T01:10:00Z")) !== 1) F("§1 las noches no rotan de 1 a 7 cada día UTC");
    if (N.yaEmpezo(new Date("2026-12-14T23:59:00Z")) || !N.yaEmpezo(NOCHE1)) F("§1 el inicio no es el 15-dic 00:00 UTC");
    if (N.RUTAS_POR_CORRIDA !== 6 || N.PAUSA_ENTRE_PAGINAS_MS < 8000) F(`§1 la corrida lee ${N.RUTAS_POR_CORRIDA} rutas con ${N.PAUSA_ENTRE_PAGINAS_MS} ms de pausa (6 y 8 s)`);
    if (CAL.length !== 7 || Math.max(...CAL.map((c) => c.rutas.length)) > 12 * N.RUTAS_POR_CORRIDA) F("§1 las 12 corridas de la noche no alcanzan para la noche más larga");
    const antes = doble({ ahora: new Date("2026-12-14T02:00:00Z") });
    const ra = await correrLector(antes.deps);
    if (ra.estado !== "antes-del-inicio" || antes.leidas.length || antes.escrito.length) F("§1 antes del inicio lee o escribe");
    const d = doble();
    const r = await correrLector(d.deps);
    if (d.leidas.length !== 6 || d.leidas.join() !== N1.slice(0, 6).join()) F(`§1 la primera corrida no lee las 6 primeras rutas de la noche 1 (${d.leidas.length})`);
    if (d.esperas.length !== 5 || d.esperas.some((m) => m < 8000)) F(`§1 sin 8 s entre página y página (${d.esperas.join()})`);
    if (r.estado !== "ok" || r.noche !== 1 || d.escrito.length !== 1) F("§1 la corrida normal no escribe una vez");
    const d2 = doble({ yaLeidas: N1.slice(0, 6) });
    await correrLector(d2.deps);
    if (d2.leidas.join() !== N1.slice(6, 12).join()) F("§1 la segunda corrida repite las rutas ya leídas esta noche");
    const d3 = doble({ yaLeidas: N1 });
    const r3 = await correrLector(d3.deps);
    if (r3.estado !== "noche-completa" || d3.leidas.length || d3.escrito.length) F("§1 con la noche completa vuelve a leer");
  }

  // §2 el interruptor y el fusible
  {
    for (const v of ["apagado", "false", "OFF", " no ", "0"]) {
      const d = doble({ interruptor: v });
      const r = await correrLector(d.deps);
      if (r.estado !== "apagado" || d.leidas.length || d.escrito.length) F(`§2 con el interruptor en «${v}» lee o escribe`);
    }
    for (const v of [null, "encendido", "true"]) {
      const d = doble({ interruptor: v });
      await correrLector(d.deps);
      if (!d.leidas.length) F(`§2 con el interruptor en «${v}» no lee`);
    }
    const vigente = N.valorFusible("429", new Date("2026-12-15T00:30:00Z"));
    const d = doble({ fusible: vigente });
    const r = await correrLector(d.deps);
    if (r.estado !== "fusible" || d.leidas.length || d.escrito.length) F("§2 con el fusible vigente lee o escribe");
    const vencido = N.valorFusible("429", new Date("2026-12-13T00:30:00Z"));
    const dv = doble({ fusible: vencido });
    await correrLector(dv.deps);
    if (!dv.leidas.length) F("§2 con el fusible vencido no vuelve a leer");
    if (N.fusibleVigente("{basura", NOCHE1) == null) F("§2 un fusible ilegible no cuenta como vigente");
    // Se suelta a mano con un UPDATE a «suelto» (15-dic-2026); cualquier otro texto lo deja puesto.
    for (const v of [N.VALOR_FUSIBLE_SUELTO, " Suelto "]) {
      if (N.fusibleVigente(v, NOCHE1) != null) F(`§2 el fusible en «${v}» no queda suelto`);
      const ds = doble({ fusible: v });
      const rs = await correrLector(ds.deps);
      if (rs.estado === "fusible" || !ds.leidas.length) F(`§2 con el fusible en «${v}» el lector no vuelve a leer`);
    }
    if (N.VALOR_FUSIBLE_SUELTO !== "suelto") F("§2 el valor que suelta el fusible dejó de ser «suelto» (el SQL del encabezado y del documento lo usa)");
    if (N.fusibleVigente("soltado", NOCHE1) == null) F("§2 un texto cualquiera suelta el fusible: solo «suelto» lo hace");
    const docLector = leer("docs/lectura/lector-paginas-abiertas-diseno.md") + leer("src/lib/avisos/lector-abierto/noche.ts");
    if ((docLector.match(/update config set value = 'suelto', updated_at = now\(\)\s*\n\s*(?:\/\/\s*)?where key = 'lector_abierto_fusible';/g) ?? []).length < 2) F("§2 el SQL para soltar el fusible no está en el encabezado y en el documento");
    if ((docLector.match(/update config set value = 'encendido', updated_at = now\(\)\s*\n\s*(?:\/\/\s*)?where key = 'lector_abierto_encendido';/g) ?? []).length < 2) F("§2 el SQL para prender el lector no está en el encabezado y en el documento");
    if (/delete from config where key = 'lector_abierto_(?:encendido|fusible)'/.test(docLector)) F("§2 el encabezado o el documento todavía dicen soltar o prender con un borrado");
    if (N.PAUSA_FUSIBLE_HORAS < 24) F("§2 el fusible dura menos de 24 horas");
  }

  // §3 el control
  {
    const paginas: Record<string, PaginaListado | Error> = { [N1[0]]: { ruta: N1[0], status: 200, total: 1, items: [item()], bytesRed: 1, bytes: 1, ms: 1 }, [N1[2]]: new Control(`${N1[2]} → 429`) };
    const d = doble({ paginas, filas: [fila()] });
    const r = await correrLector(d.deps);
    if (r.estado !== "control") F("§3 un 429 en una página no detiene la corrida");
    if (d.leidas.length !== 3) F(`§3 después del control siguió leyendo (${d.leidas.length} páginas)`);
    if (d.escrito.length) F("§3 un control igual escribe lo leído antes");
    if (d.fusible.length !== 1 || d.alertas.length !== 1) F("§3 un control no deja el fusible o no avisa");
    const dr = doble({ robots: new Control("robots.txt → 403") });
    const rr = await correrLector(dr.deps);
    if (rr.estado !== "control" || dr.leidas.length || dr.escrito.length || dr.fusible.length !== 1) F("§3 un control en el robots no detiene todo");
    // Un error que no es control (sin respuesta): la ruta queda sin leer para la corrida siguiente, y el resto sigue.
    const de = doble({ paginas: { [N1[1]]: new Error("timeout") } });
    const re = await correrLector(de.deps);
    if (re.estado !== "ok" || de.escrito[0]?.rutas.some((x) => x.ruta === N1[1]) || de.leidas.length !== 6) F("§3 una página sin respuesta se da por leída o corta la corrida");
    // Una respuesta distinta de 200 queda anotada y la ruta leída (sin reintentar en la misma noche).
    const d5 = doble({ paginas: { [N1[1]]: { ruta: N1[1], status: 500, total: null, items: [], bytesRed: 0, bytes: 0, ms: 1 } } });
    const r5 = await correrLector(d5.deps);
    if (r5.distintasDe200.length !== 1 || !d5.escrito[0]?.rutas.some((x) => x.ruta === N1[1] && x.status === 500)) F("§3 una respuesta distinta de 200 no queda anotada");
  }

  // §4 lo que escribe
  {
    const items: ItemListado[] = [
      item({ id: 100 }), // conocida, la UF cambió de 5.000 → 5.200 (4 %): precio
      item({ id: 101, precios: [{ order: 1, prefix: "UF", value: "8.000" }, { order: 2, prefix: "$", value: "332.000.000" }] }), // +60 %: a revisar
      item({ id: 102 }), // nueva venta
      item({ id: 103, sup: [] }), // nueva sin superficie: fuera
      item({ id: 0 }), // número 0: nunca
    ];
    const guardado = Math.round(5000 * UF["2026-12-08"]);
    const filas = [
      fila({ id: "a", numero: 100, precio: Math.round(4800 * UF["2026-12-08"]), scraped_at: "2026-12-08T03:00:00" }),
      fila({ id: "b", numero: 101, source_id: SID(101), precio: guardado, scraped_at: "2026-12-08T03:00:00" }),
      fila({ id: "c", numero: 200, source_id: SID(200), type: "arriendo", precio: 600_000 }),
      fila({ id: "z", numero: 300, source_id: SID(300), type: "arriendo", is_active: false, precio: 500_000 }),
    ];
    const itemsA: ItemListado[] = [
      item({ id: 200, op: "arriendo", precios: [{ order: 1, prefix: "$", value: "900.000" }] }), // arriendo conocido: solo fecha
      item({ id: 201, op: "arriendo", precios: [{ order: 1, prefix: "$", value: "650.000" }] }), // arriendo nuevo, aproximado
      item({ id: 300, op: "arriendo", precios: [{ order: 1, prefix: "$", value: "520.000" }] }), // inactivo visto: no se reactiva
    ];
    const d = doble({
      paginas: {
        [RV]: { ruta: RV, status: 200, total: items.length, items, bytesRed: 1, bytes: 1, ms: 1 },
        [RA]: { ruta: RA, status: 200, total: itemsA.length, items: itemsA, bytesRed: 1, bytes: 1, ms: 1 },
      },
      filas,
      yaLeidas: N1.filter((r) => r !== RV && r !== RA),
    });
    const r = await correrLector(d.deps);
    const w = d.escrito[0];
    if (!w) F("§4 la corrida no escribió");
    else {
      if (w.leidos.slice().sort().join() !== "a,b,c") F(`§4 la fecha no va a los conocidos activos (${w.leidos.join()})`);
      if (w.precios.length !== 1 || w.precios[0].id !== "a") F(`§4 el precio no va solo a la venta que cambió hasta 30 % (${JSON.stringify(w.precios)})`);
      if (r.revisar.length !== 1 || r.revisar[0].numero !== 101) F("§4 el cambio de más de 30 % no queda en la lista para revisar");
      if (w.precios.some((p) => p.id === "c")) F("§4 se escribe el precio de un arriendo conocido");
      const nv = w.nuevos.filter((n) => n.type === "venta"), na = w.nuevos.filter((n) => n.type === "arriendo");
      if (nv.length !== 1 || nv[0].source_id !== "toctoc:102") F(`§4 la venta nueva no entra sola (${nv.map((n) => n.source_id).join()})`);
      if (na.length !== 1 || na[0].source_id !== "toctoc:201" || na[0].precio_aproximado !== true || na[0].precio !== 650000) F(`§4 el arriendo nuevo no entra con el «$» y la marca de aproximado (${JSON.stringify(na)})`);
      if (w.nuevos.some((n) => String(n.source_id).endsWith(":0") || n.source_id === "toctoc:103" || n.source_id === "toctoc:300")) F("§4 entra un número 0, un nuevo sin superficie o un inactivo");
      if (w.nuevos.some((n) => n.is_active !== true)) F("§4 un nuevo entra inactivo");
      const hist = new Set(w.historial.map((h) => `${h.op}:${h.numero}`));
      for (const k of ["venta:100", "venta:101", "venta:102", "arriendo:200", "arriendo:201"]) if (!hist.has(k)) F(`§4 el historial no tiene ${k}`);
      if (Array.from(hist).some((k) => k.endsWith(":0"))) F("§4 el historial guarda el número 0");
      if (w.historial.length !== hist.size) F("§4 el historial repite un aviso en la misma corrida");
      if (!w.vistos.some((v) => v.op === "venta" && v.numero === 102 && v.faltas === 0 && v.ruta === RV)) F("§4 lo visto no queda con su ruta y cero faltas");
      if (!/^\d{4}-\d\d-\d\dT[\d:.]+$/.test(w.ahora)) F(`§4 la fecha no va sin zona como scraped_at (${w.ahora})`);
    }
  }

  // §5 sin bajas ni reactivación
  {
    if (N.BAJAS_ENCENDIDAS !== false) F("§5 las bajas están encendidas en el primer encendido");
    if (P.REACTIVAR_ENCENDIDO !== false) F("§5 la reactivación está encendida");
    // Un aviso que falta dos veces en una ruta entera: solo suma la falta.
    const antes = new Map([[`venta:555`, { ruta: RV, faltas: 1, visto_at: "2026-12-08T01:00:00Z" }]]);
    const d = doble({ antes, paginas: { [RV]: { ruta: RV, status: 200, total: 1, items: [item({ id: 556 })], bytesRed: 1, bytes: 1, ms: 1 } }, yaLeidas: N1.filter((r) => r !== RV) });
    const r = await correrLector(d.deps);
    const v = d.escrito[0]?.vistos.find((x) => x.numero === 555);
    if (!v || v.faltas !== 2 || v.visto_at !== "2026-12-08T01:00:00Z") F("§5 la falta no se anota (o pierde la última fecha vista)");
    if ((r.cuentas.bajasQueDaria as number) !== 0) F("§5 la pasada da bajas");
    const fuentes = ["src/lib/avisos/lector-abierto/escribir.ts", "src/lib/avisos/lector-abierto/escribir-servidor.ts", "src/app/api/cron/lector-noche/route.ts"].map((f) => sinComentarios(leer(f))).join("\n");
    if (/is_active\s*[:=]\s*false|reactivacionesDeLaNoche|\.update\(\s*\{[^}]*is_active/.test(fuentes)) F("§5 la corrida pone o quita is_active");
    if (/from\(.scraped_properties.\)\.(update|delete)\(/.test(fuentes)) F("§5 la corrida actualiza o borra scraped_properties fuera de las funciones del lector");
  }

  // §6 la noche completa
  {
    const d = doble({ yaLeidas: N1.slice(0, N1.length - 3) });
    const r = await correrLector(d.deps);
    if (!r.nocheCompleta || d.grupos.join() !== "1") F("§6 la última corrida de la noche no la marca leída");
    const d2 = doble();
    await correrLector(d2.deps);
    if (d2.grupos.length) F("§6 se marca la noche con rutas pendientes");
    const srv = sinComentarios(leer("src/lib/avisos/lector-abierto/escribir-servidor.ts"));
    if (!/o\[`noche-\$\{noche\}`\] = ahora\.toISOString\(\);\s*await guardarConfig\(sb, CLAVE_GRUPOS_LEIDOS,/.test(srv)) F("§6 la noche completa no queda en lectura_avisos_grupos");
  }

  // §7 el cableado
  {
    const vj = JSON.parse(leer("vercel.json")) as { crons: Array<{ path: string; schedule: string }> };
    const c = vj.crons.filter((x) => x.path === "/api/cron/lector-noche");
    if (c.length !== 1 || c[0].schedule !== "*/10 1-2 * * *") F(`§7 el cron no está programado cada 10 minutos de 01:00 a 02:50 UTC (${JSON.stringify(c)})`);
    if (vj.crons.some((x) => x.path === "/api/cron/lector-abierto")) F("§7 la ruta de prueba en seco quedó programada");
    if (!CRONS_VIGILADOS.some((x) => x.nombre === "lector-noche")) F("§7 el cron no está vigilado");
    if (!CRONS_VARIAS_AL_DIA.has("lector-noche")) F("§7 el cron no está entre los de varias corridas al día");
    const ruta = sinComentarios(leer("src/app/api/cron/lector-noche/route.ts"));
    if (!/correrLector\(depsCorrida\(sb\)\)/.test(ruta) || !/latirCron\(sb, "lector-noche"\)/.test(ruta)) F("§7 la ruta no corre el lector con la base");
    if (!/r\.estado === "control"(?: \|\| r\.estado === "incoherente")?\s*\?\s*\{ procesados: [^}]*fallidos: 1 \}/.test(ruta)) F("§7 un control no cierra la corrida como fallida");
    const srv = sinComentarios(leer("src/lib/avisos/lector-abierto/escribir-servidor.ts"));
    for (const fn of ["lector_marcar_leidos", "lector_precios_venta", "lector_historial", "lector_filas_por_numero"]) if (!srv.includes(`sb.rpc("${fn}"`)) F(`§7 no escribe por ${fn}`);
    if (!/from\(.scraped_properties.\)\.upsert\(t, \{ onConflict: .source,source_id., ignoreDuplicates: true \}\)/.test(srv)) F("§7 los nuevos no ignoran los que ya están");
    if (/PROXY_URL|DECODO/.test(srv + ruta + sinComentarios(leer("src/lib/avisos/lector-abierto/escribir.ts")))) F("§7 el lector usa un proxy");
    // La ruta leída va al final: después del historial, antes de los vistos (la FK).
    const iHist = srv.indexOf('sb.rpc("lector_historial"'), iRutas = srv.indexOf('from("lectura_rutas").upsert('), iVistos = srv.indexOf('from("lectura_avisos_vistos").upsert(');
    if (!(iHist > 0 && iRutas > iHist && iVistos > iRutas)) F("§7 la ruta se marca leída antes de escribir los avisos");
    // La migración del repo es la que está en la base (13-dic-2026).
    const m1 = leer("supabase/migrations/20261213_lector_abierto_estado.sql"), m2 = leer("supabase/migrations/20261213_lector_abierto_indice_historial_aproximado.sql");
    if (!/create table if not exists public\.lectura_rutas/.test(m1) || !/function public\.lector_marcar_leidos/.test(m1) || !/function public\.lector_precios_venta/.test(m1)) F("§7 falta la primera migración del lector");
    if (!/idx_scraped_numero_fuente/.test(m2) || !/function public\.lector_filas_por_numero/.test(m2) || !/function public\.lector_historial/.test(m2) || !/precio_aproximado boolean not null default false/.test(m2)) F("§7 falta la segunda migración del lector");
  }

  // §8 la noche avanza
  {
    // Una base de mentira con estado: lo que escribe una corrida lo ve la siguiente (como debe ser), y la bitácora suma lo
    // que la ruta del cron registra. `viejo` congela lo que se ve de lectura_rutas en la primera lectura (lo que pasó la noche 1).
    const nocheEntera = async (o: { viejo?: boolean; corridas?: number; inicio?: Date; base?: Array<{ ruta: string; at: Date }> } = {}) => {
      const leidasBase: Array<{ ruta: string; at: Date }> = o.base ?? [];
      let bitacora = 0;
      let foto: Set<string> | null = null;
      const pedidas: string[] = [];
      const estados: string[] = [];
      let robots = 0;
      const resultados: string[] = [];
      for (let i = 0; i < (o.corridas ?? 12); i++) {
        const t = new Date((o.inicio ?? NOCHE1).getTime() + i * 10 * 60_000);
        const d = doble({ ahora: t });
        d.deps.rutasLeidasDesde = async (desde) => {
          const s = new Set(leidasBase.filter((x) => x.at >= desde).map((x) => x.ruta));
          if (!o.viejo) return s;
          foto ??= s;
          return new Set(foto);
        };
        d.deps.rutasEnBitacoraDesde = async () => bitacora;
        d.deps.escribir = async (w) => { for (const r of w.rutas) leidasBase.push({ ruta: r.ruta, at: t }); return {}; };
        const r = await correrLector(d.deps);
        if (r.estado === "ok") bitacora += r.rutas;
        pedidas.push(...d.leidas);
        estados.push(...d.estados);
        robots += d.robots;
        resultados.push(r.estado);
      }
      return { pedidas, estados, robots, resultados, leidasBase };
    };
    const n = await nocheEntera();
    const repetidas = n.pedidas.filter((r, i) => n.pedidas.indexOf(r) !== i);
    if (repetidas.length) F(`§8 una corrida relee rutas ya leídas esta noche (${repetidas.length}: ${repetidas.slice(0, 2).join(", ")})`);
    if (new Set(n.pedidas).size !== N1.length || N1.some((r) => !n.pedidas.includes(r))) F(`§8 la noche no completa sus rutas (${new Set(n.pedidas).size} de ${N1.length})`);
    const corridasQueLeen = Math.ceil(N1.length / N.RUTAS_POR_CORRIDA);
    if (n.resultados.slice(0, corridasQueLeen).some((e) => e !== "ok") || n.resultados.slice(corridasQueLeen).some((e) => e !== "noche-completa")) F(`§8 la noche no avanza de 6 en 6 hasta completarse (${n.resultados.join(",")})`);
    if (n.robots !== corridasQueLeen) F(`§8 con la noche completa se pide el robots (${n.robots} pedidos para ${corridasQueLeen} corridas que leen)`);
    // Una semana después, sobre la misma base, la noche 1 vuelve a leer todas sus rutas (lo leído vale solo esa noche).
    const s2 = await nocheEntera({ inicio: new Date(NOCHE1.getTime() + 7 * 86_400_000), base: n.leidasBase });
    if (new Set(s2.pedidas).size !== N1.length || s2.pedidas.length !== N1.length) F(`§8 la semana siguiente la noche 1 no vuelve a leer sus rutas una vez cada una (${s2.pedidas.length} de ${N1.length})`);
    // Lo que pasó la noche 1: cada corrida ve la lectura vieja. La guarda detiene la segunda sin pedir nada al portal.
    const v = await nocheEntera({ viejo: true });
    if (v.pedidas.length !== N.RUTAS_POR_CORRIDA) F(`§8 con lo que se ve viejo se vuelve a pedir al portal (${v.pedidas.length} páginas en 12 corridas)`);
    if (v.resultados.slice(1).some((e) => e !== "incoherente")) F(`§8 con lo que se ve viejo la corrida no se detiene (${v.resultados.join(",")})`);
    if (v.robots !== 1) F(`§8 con lo que se ve viejo se pide el robots (${v.robots})`);
    if (v.estados.length !== 11 || !/bitácora[^]*6 rutas[^]*muestra 0/.test(v.estados[0] ?? "")) F(`§8 la guarda del estado no avisa (${v.estados.length}: ${v.estados[0] ?? "—"})`);
    // La guarda no salta cuando todo cuadra, ni con la bitácora en cero.
    if (N.estadoIncoherente(6, 6) || N.estadoIncoherente(0, 0) || N.estadoIncoherente(12, 6) || !N.estadoIncoherente(6, 12)) F("§8 la guarda del estado salta cuando todo cuadra o no salta cuando no");
    // El cableado: la ruta sin caché de datos y la base por el cliente sin caché.
    const ruta = sinComentarios(leer("src/app/api/cron/lector-noche/route.ts"));
    if (!/^export const fetchCache = "force-no-store";$/m.test(ruta)) F("§8 la ruta del lector no apaga la caché de datos de Next (fetchCache)");
    if (!/const sb = createServiceClientSinCache\(\);/.test(ruta) || /createServiceClient\(\)/.test(ruta)) F("§8 la ruta del lector no usa el cliente sin caché");
    for (const p of ["src/app/api/cron/lector-abierto/route.ts", "src/app/api/salud/lectura-avisos/route.ts"]) if (!/^export const fetchCache = "force-no-store";$/m.test(sinComentarios(leer(p)))) F(`§8 ${p} no apaga la caché de datos de Next`);
    const svc = sinComentarios(leer("src/lib/supabase/service.ts"));
    const sinCache = svc.slice(svc.indexOf("export function createServiceClientSinCache"), svc.indexOf("export function createServiceClient(): "));
    if (!/global: \{ fetch: \(input, init\) => fetch\(input, \{ \.\.\.init, cache: "no-store" \}\) \}/.test(sinCache)) F("§8 el cliente sin caché no pide cada fetch con no-store");
    const srv = sinComentarios(leer("src/lib/avisos/lector-abierto/escribir-servidor.ts"));
    if (!/from\("lecturas_lector"\)\.select\("rutas"\)\.eq\("seco", false\)\.eq\("estado", "ok"\)\.gte\("inicio", desde\.toISOString\(\)\)/.test(srv)) F("§8 la bitácora de la guarda no es la de esta noche sin las en seco");
    if (!/r\.estado === "control" \|\| r\.estado === "incoherente"\s*\?\s*\{ procesados: [^}]*fallidos: 1 \}/.test(ruta)) F("§8 una corrida detenida por la guarda no cierra como fallida");
  }

  if (fallas.length) {
    for (const f of fallas) console.log(`  ✗ ${f}`);
    return { hard: fallas.length };
  }
  console.log("  ✓ LECTOR-NOCHE · la noche, el interruptor, el fusible, el control que detiene sin escribir, lo que escribe, sin bajas ni reactivación, el cableado y la noche que avanza sin releer");
  return { hard: 0 };
}

if (require.main === module) {
  runLectorNocheTier().then((r) => process.exit(r.hard ? 1 : 0));
}
