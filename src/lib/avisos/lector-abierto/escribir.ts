// ─────────────────────────────────────────────────────────────────────────────
// EL LECTOR POR PÁGINAS ABIERTAS · UNA CORRIDA QUE ESCRIBE (encendido el 14-dic-2026, decisión de Fabrizio). Sin base ni red
// propias: todo entra por `DepsCorrida` (el servidor, en escribir-servidor.ts; el tier LECTOR-NOCHE, con dobles).
//
// Una corrida: el interruptor, el fusible, las rutas que faltan esta noche (hasta 6), el robots.txt, las páginas una a una con
// 8 s de pausa, y después lo que escribe planDeLaNoche (plan.ts), con las reglas del primer encendido:
//   a) sin bajas: solo se anotan las faltas (BAJAS_ENCENDIDAS = false);
//   b) la reactivación apagada: los inactivos publicados se cuentan;
//   c) venta conocida: la fecha, y el precio solo si cambió en UF y en 30 % o menos (o corrige uno guardado en dólares o en UF
//      como pesos); lo que pasa del 30 % queda en la lista para revisar (en el resumen de la corrida);
//   d) arriendo conocido: solo la fecha;
//   e) venta nueva: con número y superficie mayor que 0;
//   f) arriendo nuevo: el «$» del listado, `precio_aproximado = true`; sin «$», la UF × la UF del día; sin ninguno, fuera;
//   g) número 0: no se escribe;
//   h) historial: una fila por aviso visto y por día;
//   i) ante el primer control (403, 429, captcha o desafío) se detiene SIN escribir nada de la corrida, deja el fusible y avisa.
// ─────────────────────────────────────────────────────────────────────────────
import { Control, permitida, type PaginaListado } from "./pagina";
import { bajasDeLaPasada, operacionDeRuta, planDeLaNoche, rutasDe, type CambioPrecio, type EstadoAviso, type FilaBase, type FilaHistorial, type Operacion } from "./plan";
import { apagado, BAJAS_ENCENDIDAS, estadoIncoherente, fusibleVigente, inicioDeLaNoche, nocheDe, PAUSA_ENTRE_PAGINAS_MS, rutasPorLeer, yaEmpezo } from "./noche";

/** Cuántos números se buscan por llamada (PostgREST corta cada respuesta en 1.000 filas). */
export const NUMEROS_POR_BUSQUEDA = 250;

export interface RutaEscrita { ruta: string; noche: number; status: number; total: number | null; entera: boolean; con_cero: boolean }
export interface VistoEscrito { op: Operacion; numero: number; ruta: string; visto_at: string; faltas: number }

export interface EscrituraCorrida {
  /** scraped_at de las filas conocidas activas (venta y arriendo). */
  leidos: string[];
  /** El instante de la lectura, sin zona (UTC), como lo guarda scraped_at. */
  ahora: string;
  precios: Array<{ id: string; precio: number }>;
  nuevos: Array<Record<string, unknown>>;
  historial: FilaHistorial[];
  rutas: RutaEscrita[];
  vistos: VistoEscrito[];
}

export interface DepsCorrida {
  ahora: () => Date;
  interruptor: () => Promise<string | null>;
  fusible: () => Promise<string | null>;
  ponerFusible: (motivo: string) => Promise<void>;
  rutasDeLaNoche: (noche: number) => string[];
  rutasLeidasDesde: (desde: Date) => Promise<Set<string>>;
  /** Cuántas rutas dicen haber leído las corridas desde `desde` (su bitácora, sin las en seco): la guarda del estado. */
  rutasEnBitacoraDesde: (desde: Date) => Promise<number>;
  robots: () => Promise<string[]>;
  leer: (ruta: string) => Promise<PaginaListado>;
  esperar: (ms: number) => Promise<void>;
  /** Las filas de un tipo con estos números (activas e inactivas, usadas y de obra nueva: el plan decide). */
  filas: (op: Operacion, numeros: number[]) => Promise<FilaBase[]>;
  ufDelDia: () => Promise<(dia: string) => number | null>;
  /** Dónde se vio cada aviso por última vez, para las rutas leídas (clave «op:número»). */
  vistosDeRutas: (rutas: string[]) => Promise<Map<string, EstadoAviso & { visto_at: string }>>;
  escribir: (w: EscrituraCorrida) => Promise<Record<string, number>>;
  alertarControl: (detalle: string, status: number | null) => Promise<void>;
  /** Avisa que la corrida se detuvo porque su estado no cuadra (la guarda del estado; sin fusible: no es la fuente). */
  alertarEstado: (detalle: string) => Promise<void>;
  marcarGrupo: (noche: number, ahora: Date) => Promise<void>;
}

export interface ResumenCorrida {
  estado: "antes-del-inicio" | "apagado" | "fusible" | "noche-completa" | "incoherente" | "control" | "ok";
  noche: number | null;
  rutas: number;
  paginas: number;
  bytesRed: number;
  control: string | null;
  distintasDe200: Array<{ ruta: string; status: number }>;
  sinRespuesta: Array<{ ruta: string; error: string }>;
  robotsNo: string[];
  escrito: Record<string, number>;
  cuentas: Record<string, unknown>;
  revisar: Array<Pick<CambioPrecio, "numero" | "comuna" | "antes" | "ufAntes" | "despues" | "ufDespues" | "cambioPct">>;
  nocheCompleta: boolean;
}

const vacio = (estado: ResumenCorrida["estado"], noche: number | null, extra: Partial<ResumenCorrida> = {}): ResumenCorrida => ({
  estado, noche, rutas: 0, paginas: 0, bytesRed: 0, control: null, distintasDe200: [], sinRespuesta: [], robotsNo: [], escrito: {}, cuentas: {}, revisar: [], nocheCompleta: false, ...extra,
});

/** Una corrida del lector. */
export async function correrLector(d: DepsCorrida): Promise<ResumenCorrida> {
  const ahora = d.ahora();
  if (!yaEmpezo(ahora)) return vacio("antes-del-inicio", null);
  if (apagado(await d.interruptor())) return vacio("apagado", null);
  const f = fusibleVigente(await d.fusible(), ahora);
  if (f) return vacio("fusible", null, { control: `fusible hasta ${f.hasta.toISOString()}: ${f.motivo}` });

  const noche = nocheDe(ahora);
  const deLaNoche = d.rutasDeLaNoche(noche);
  const leidas = await d.rutasLeidasDesde(inicioDeLaNoche(ahora));
  // La guarda del estado (15-dic-2026): si lo que se ve está viejo, no se pide nada al portal.
  const incoherente = estadoIncoherente(leidas.size, await d.rutasEnBitacoraDesde(inicioDeLaNoche(ahora)));
  if (incoherente) {
    await d.alertarEstado(incoherente);
    return vacio("incoherente", noche, { control: incoherente });
  }
  const pendientes = rutasPorLeer(deLaNoche, leidas);
  // Sin rutas nuevas que leer, la corrida termina sin pedir nada al portal (ni el robots).
  if (!pendientes.length) return vacio("noche-completa", noche, { nocheCompleta: true });

  const r = vacio("ok", noche);
  const detener = async (e: Control, status: number | null): Promise<ResumenCorrida> => {
    await d.ponerFusible(e.message);
    await d.alertarControl(e.message, status);
    return { ...r, estado: "control", control: e.message };
  };

  let prohibidas: string[];
  try {
    prohibidas = await d.robots();
  } catch (e) {
    if (e instanceof Control) return detener(e, null);
    throw e;
  }

  const paginas: PaginaListado[] = [];
  const rutas: RutaEscrita[] = [];
  for (let i = 0; i < pendientes.length; i++) {
    const ruta = pendientes[i];
    if (i > 0) await d.esperar(PAUSA_ENTRE_PAGINAS_MS);
    if (!permitida(ruta, prohibidas)) {
      r.robotsNo.push(ruta);
      rutas.push({ ruta, noche, status: 0, total: null, entera: false, con_cero: false });
      continue;
    }
    let p: PaginaListado;
    try {
      p = await d.leer(ruta);
    } catch (e) {
      if (e instanceof Control) return detener(e, /→ (\d{3})/.test(e.message) ? Number(e.message.match(/→ (\d{3})/)![1]) : 200);
      // Sin respuesta: la ruta no queda leída y la toma la corrida siguiente.
      r.sinRespuesta.push({ ruta, error: e instanceof Error ? e.message : String(e) });
      continue;
    }
    r.paginas++;
    r.bytesRed += p.bytesRed;
    if (p.status !== 200) r.distintasDe200.push({ ruta, status: p.status });
    else paginas.push(p);
    const leida = rutasDe([p]).get(ruta);
    rutas.push({ ruta, noche, status: p.status, total: p.total, entera: !!leida?.entera, con_cero: !!leida?.conCero });
  }
  r.rutas = rutas.length;

  // La base: las filas de los números vistos, por tipo, en tandas (el índice idx_scraped_numero_fuente).
  const porOp: Record<Operacion, Set<number>> = { venta: new Set(), arriendo: new Set() };
  for (const p of paginas) {
    const op = operacionDeRuta(p.ruta);
    if (op) for (const it of p.items) if (it.id > 0) porOp[op].add(it.id);
  }
  const base = new Map<string, FilaBase[]>();
  for (const op of ["venta", "arriendo"] as const) {
    const nums = Array.from(porOp[op]);
    for (let i = 0; i < nums.length; i += NUMEROS_POR_BUSQUEDA) {
      for (const fila of await d.filas(op, nums.slice(i, i + NUMEROS_POR_BUSQUEDA))) {
        const k = `${op}:${(fila as FilaBase & { numero: number }).numero}`;
        const v = base.get(k);
        if (v) v.push(fila); else base.set(k, [fila]);
      }
    }
  }
  const ufDelDia = await d.ufDelDia();
  const plan = planDeLaNoche(paginas, base, ahora, { ufDelDia });

  // Las faltas (sin bajas en el primer encendido).
  const leidasHoy = rutasDe(paginas);
  const antes = await d.vistosDeRutas(Array.from(leidasHoy.keys()));
  const pasada = bajasDeLaPasada(antes, leidasHoy, { primeraPasada: !BAJAS_ENCENDIDAS, activos: 0 });
  const instante = ahora.toISOString();
  // Cada número visto hoy: su ruta y 0 faltas. Cada falta anotada: su ruta de antes, una falta más y su última fecha vista.
  const vistos: VistoEscrito[] = [];
  const hechos = new Set<string>();
  leidasHoy.forEach((rl) => {
    const op = operacionDeRuta(rl.ruta);
    if (!op) return;
    rl.numeros.forEach((n) => {
      const k = `${op}:${n}`;
      if (hechos.has(k)) return;
      hechos.add(k);
      vistos.push({ op, numero: n, ruta: rl.ruta, visto_at: instante, faltas: 0 });
    });
  });
  for (const k of pasada.faltas) {
    const ea = pasada.estado.get(k)!;
    const [op, n] = k.split(":");
    vistos.push({ op: op as Operacion, numero: Number(n), ruta: ea.ruta, visto_at: antes.get(k)?.visto_at ?? instante, faltas: ea.faltas });
  }

  r.escrito = await d.escribir({
    leidos: plan.fecha.map((x) => x.id),
    ahora: instante.replace("Z", ""),
    precios: plan.precio.map((c) => ({ id: c.id, precio: c.despues })),
    nuevos: plan.nuevos,
    historial: plan.historial,
    rutas,
    vistos,
  });
  r.revisar = plan.revisar.map((c) => ({ numero: c.numero, comuna: c.comuna, antes: c.antes, ufAntes: c.ufAntes, despues: c.despues, ufDespues: c.ufDespues, cambioPct: c.cambioPct }));
  r.cuentas = {
    vistos: plan.vistos, fecha: plan.fecha.length, precio: plan.precio.length, correcciones: plan.precio.filter((c) => c.correccion).length,
    soloUf: plan.soloUf, revisar: plan.revisar.length, precioRaro: plan.precioRaro,
    nuevosVenta: plan.nuevos.filter((n) => n.type === "venta").length, nuevosArriendo: plan.nuevos.filter((n) => n.type === "arriendo").length,
    fuera: plan.fuera, difieren: plan.difieren, inactivosVistos: plan.inactivosVistos, reactivables: new Set(plan.reactivables).size,
    historial: plan.historial.length, faltas: pasada.faltas.length, bajasQueDaria: pasada.bajas.length,
  };
  const leidasAhora = new Set([...Array.from(leidas), ...rutas.map((x) => x.ruta)]);
  r.nocheCompleta = deLaNoche.every((x) => leidasAhora.has(x));
  if (r.nocheCompleta) await d.marcarGrupo(noche, ahora);
  return r;
}
