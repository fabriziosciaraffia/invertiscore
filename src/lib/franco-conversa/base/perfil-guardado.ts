// ─────────────────────────────────────────────────────────────────────────────
// EL PERFIL QUE LA CONVERSACIÓN YA SABE, EN inv_perfiles (06-dic-2026, decisión de Fabrizio: «Invertir con Franco no puede caer al perfil
// de dos pasos»). Al crear la cuenta desde la conversación (las dos puertas o «Avísame») y, con sesión, cada vez que la persona da un dato,
// lo dicho se guarda en la MISMA fila que usan el chat de antes e Invierte con Franco. Las reglas del puente (etapa 1 bis, puente-perfil.ts):
//   · suma, no reemplaza: lo que la conversación no sabe queda como estaba (un dato más completo no se pisa con un supuesto);
//   · lo que la persona dijo en la conversación es lo más nuevo y manda sobre lo guardado;
//   · el tope se calcula de nuevo con lo junto (la misma regla de la tarjeta, tope.ts), salvo una preaprobación aprobada y vigente de
//     inv_documentos: con ella el tope es el de su monto y la fuente «aprobada» (el chat no la pisa);
//   · el objetivo y el aporte mensual la conversación no los pregunta: la fila nace con «ambas» y sin aporte, y `pendientes` lo dice,
//     para pedirlos después en Mis deptos cuando hagan falta. Ninguno bloquea la firma.
// Puro: el servidor (perfil-servidor.ts) lee lo de antes, la UF, la tasa y los documentos. Lo fija el tier FRANCO-BASE §27.
// ─────────────────────────────────────────────────────────────────────────────
import { CAMINOS, CAMINO_DE_HOY, FINANCIAMIENTOS, VERSION_REGLA, piePctDe, topesDeCompra, type Financiamiento, type TipoRenta } from "@/lib/tope/regla";
import { conDicho, type DatoPerfil } from "@/lib/asesoria/mi-perfil-estado";
import { supuestosDelChat, type PerfilParaTope } from "@/lib/invierte-v2/puente-perfil";
import { calcularTope, plazoMascara, type PerfilTope, type Tope } from "./tope";
import { SUPUESTOS } from "./supuestos";
import type { EstadoConversacion } from "./estado";
import { RANGOS_PERFIL } from "@/lib/asesoria/mi-perfil-pagina";

export type PreaprobadoConversacion = "tengo" | "tramite" | "no";
export type DondeConversacion = "comuna" | "metro" | "convenga";

/** Lo que viaja de la conversación al perfil: solo lo que la persona dijo, tocó o hizo (lo supuesto no viaja). */
export interface PerfilConversacion extends PerfilTope {
  /** La tasa que el banco le preaprobó, dicha al simular en el depto (parte 2, 06-dic-2026): va a `tope_supuestos`. */
  tasaPreaprobadaPct?: number;
  preaprobado?: PreaprobadoConversacion;
  experiencia?: "primera" | "uno" | "varios";
  comunas: string[];
  donde: DondeConversacion | null;
  /** «Compro solo» (paso 5, Afinar, 15-dic-2026): borra la renta de quien complementaba y queda dicho en `tope_supuestos.compra`. Antes no
   *  se guardaba, y como el guardado suma y no reemplaza, una segunda renta vieja sobrevivía a «Compro solo». */
  compraSolo?: true;
  /** Lo que pondría al mes si el arriendo no cubre (paso 6, el aporte en el chat, 18-dic-2026): va a `aporte_mensual_clp` y sale de los
   *  pendientes. $0 es un dato («Nada: que se pague solo»). */
  aporteCLP?: number;
}

/** LO AFINADO EN MI PERFIL (paso 5, 15-dic-2026): cada dato que la persona cambia en la página lleva su hora en
 *  `tope_supuestos.afinado`. La conversación, que sembró la fila una sola vez, mira esas horas en cada turno con sesión y vuelve a sembrar
 *  lo afinado después de lo último que vio (`resembrarAfinado`): así lo que se afina en la página lo sabe Franco, y el próximo guardado
 *  de la conversación no lo pisa con lo de antes. */
export const DATOS_AFINAR = ["deudas", "renta2", "edad"] as const;
export type DatoAfinar = (typeof DATOS_AFINAR)[number];
const ISO = /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/;
export function afinadoDeFila(f: Record<string, unknown> | null): Partial<Record<DatoAfinar, string>> {
  const a = ((f?.tope_supuestos ?? {}) as { afinado?: unknown }).afinado;
  if (!a || typeof a !== "object") return {};
  const out: Partial<Record<DatoAfinar, string>> = {};
  for (const k of DATOS_AFINAR) { const v = (a as Record<string, unknown>)[k]; if (typeof v === "string" && ISO.test(v)) out[k] = v; }
  return out;
}
const ultimoAfinado = (a: Partial<Record<DatoAfinar, string>>): string => Object.values(a).reduce<string>((m, x) => (x && x > m ? x : m), "");
/** ¿Dijo «Compro solo»? (en la fila). */
const compraSoloDeFila = (f: Record<string, unknown> | null): boolean => ((f?.tope_supuestos ?? {}) as { compra?: unknown }).compra === "solo";

const TIPOS: readonly TipoRenta[] = ["contrato", "boletas", "ambas"];
const PREAPROBADOS: readonly PreaprobadoConversacion[] = ["tengo", "tramite", "no"];
const EXPERIENCIAS = ["primera", "uno", "varios"] as const;
/** El tope técnico del aporte (el de Mi perfil, la ruta y el chat): sobre él, el monto no se guarda. */
const APORTE_TOPE_CLP = RANGOS_PERFIL.aporte.max;
const num = (x: unknown, min: number, max: number): number | undefined => (typeof x === "number" && Number.isFinite(x) && x >= min && x <= max ? x : undefined);
const valor = (e: EstadoConversacion, k: keyof EstadoConversacion["perfil"]) => e.perfil[k]?.valor;

/** E (el recorrido de la página, tercera prueba, 09-dic-2026): la conversación del mapa lee el perfil guardado de la cuenta y completa lo
 *  que no sabe, para no volver a preguntar la primera inversión ni los ingresos (ni el pie, la edad o las deudas). Lo dicho en la
 *  conversación manda: solo llena lo vacío. Una vez por conversación (`perfilLeido`). Muta `e`. */
export function sembrarDesdeFila(e: EstadoConversacion, f: Record<string, unknown> | null): void {
  e.perfilLeido = true;
  if (!f) return;
  // Lo afinado hasta hoy ya viene en esta siembra: la conversación lo vuelve a sembrar solo si la página lo cambia después.
  e.perfilSello = ultimoAfinado(afinadoDeFila(f));
  const t = perfilTopeDeFila(f);
  const poner = (k: keyof EstadoConversacion["perfil"], v: string | number | undefined) => { if (v == null || e.perfil[k]) return; e.perfil[k] = { valor: v, fuente: "accion", turno: e.turno }; };
  poner("experiencia", (EXPERIENCIAS as readonly unknown[]).includes(f.experiencia) ? (f.experiencia as string) : undefined);
  poner("renta", t.rentaCLP);
  poner("tipoRenta", t.tipoRenta);
  poner("pie", t.pieUF);
  poner("edad", t.edad);
  poner("deudas", t.deudasCLP);
  // El aporte guardado (la página o una conversación anterior): un NULL es «Falta», también el de la asesoría vieja (decisión 15).
  poner("aporte", f.aporte_mensual_clp == null ? undefined : num(Number(f.aporte_mensual_clp), 0, APORTE_TOPE_CLP));
  if (t.renta2CLP != null) { poner("compra", "dos"); poner("renta2", t.renta2CLP); poner("tipoRenta2", t.tipoRenta2); }
  else if (compraSoloDeFila(f)) poner("compra", "solo");
}

/** LO QUE SE AFINÓ EN LA PÁGINA DESPUÉS DE LA SIEMBRA (paso 5): en cada turno con sesión, los datos con una hora de `afinado` posterior al
 *  sello de la conversación se vuelven a sembrar PISANDO lo que la conversación tenía (en la página lo dijo después), y el sello avanza.
 *  Devuelve si cambió algo (la ruta recalcula el tope). Muta `e`. */
export function resembrarAfinado(e: EstadoConversacion, f: Record<string, unknown> | null): boolean {
  if (!f || !e.perfilLeido) return false;
  const a = afinadoDeFila(f);
  const sello = e.perfilSello ?? "";
  const nuevos = DATOS_AFINAR.filter((k) => (a[k] ?? "") > sello);
  if (!nuevos.length) return false;
  const t = perfilTopeDeFila(f);
  const pisar = (k: keyof EstadoConversacion["perfil"], v: string | number | undefined) => {
    if (v == null) delete e.perfil[k];
    else e.perfil[k] = { valor: v, fuente: "accion", turno: e.turno };
  };
  for (const k of nuevos) {
    if (k === "deudas") pisar("deudas", t.deudasCLP);
    else if (k === "edad") pisar("edad", t.edad);
    else if (t.renta2CLP != null) { pisar("compra", "dos"); pisar("renta2", t.renta2CLP); pisar("tipoRenta2", t.tipoRenta2); }
    else { pisar("compra", compraSoloDeFila(f) ? "solo" : undefined); pisar("renta2", undefined); pisar("tipoRenta2", undefined); }
  }
  e.perfilSello = ultimoAfinado(a);
  return true;
}

/** LO QUE LA CONVERSACIÓN SABE DE UNA FILA, SIN CONVERSAR (Mi perfil de inversión, 15-dic-2026, decisión de Fabrizio: «el tope se calcula
 *  en vivo con calcularTope, igual que el mapa»). Son exactamente los datos que `sembrarDesdeFila` le pasa a una conversación nueva, así
 *  que `calcularTope(perfilTopeSembrado(f))` es la cifra que el mapa y Franco muestran para esa cuenta antes de que diga nada nuevo. Lo
 *  que la fila guarda y la siembra no lleva (el financiamiento, el monto preaprobado y el plazo elegido en una simulación) tampoco entra
 *  acá: si un día la siembra los lleva, este también. Lo fija el tier MI-PERFIL (la página, el mapa y Franco, la misma cifra). */
export function perfilTopeSembrado(f: Record<string, unknown> | null): PerfilTope {
  const t = perfilTopeDeFila(f);
  return limpio({
    rentaCLP: t.rentaCLP, tipoRenta: t.tipoRenta, pieUF: t.pieUF, edad: t.edad, deudasCLP: t.deudasCLP,
    renta2CLP: t.renta2CLP, tipoRenta2: t.renta2CLP != null ? t.tipoRenta2 : undefined,
  });
}

/** EL PERFIL PARA EL TOPE CON UNA PREAPROBACIÓN APROBADA Y VIGENTE (15-dic-2026): uno solo para el guardado de la conversación
 *  (perfil-servidor.ts) y Mi perfil de inversión, para que los dos le pasen a `topeConAprobada` exactamente lo mismo. */
export function perfilParaAprobada(p: PerfilTope): PerfilParaTope {
  const pieUF = p.pieUF ?? 0;
  return {
    preaprobado: "tengo", pieTiene: pieUF > 0 ? "si" : "no", pieUF, rentaCLP: p.rentaCLP ?? null,
    otrasCuotasCLP: p.deudasCLP ?? 0, noDiceRenta: p.rentaCLP == null, plazoAnios: plazoMascara(p.edad), tipoRenta: p.tipoRenta ?? "contrato",
  };
}

/** Lo que la conversación sabe, listo para guardar. null si no sabe nada que sirva para un perfil (ni pie, ni renta, ni preaprobación). */
export function perfilDeConversacion(e: EstadoConversacion): PerfilConversacion | null {
  const fin = valor(e, "financiamiento");
  const finN = fin != null && fin !== "nose" ? Number(fin) : NaN;
  const lugar = e.mirando.lugar;
  const donde = valor(e, "donde");
  const p: PerfilConversacion = {
    rentaCLP: num(valor(e, "renta"), 1, 1e9), pieUF: num(valor(e, "pie"), 0, 1e5), edad: num(valor(e, "edad"), 18, 99), deudasCLP: num(valor(e, "deudas"), 0, 1e9),
    tipoRenta: TIPOS.includes(valor(e, "tipoRenta") as TipoRenta) ? (valor(e, "tipoRenta") as TipoRenta) : undefined,
    financiamiento: (FINANCIAMIENTOS as readonly number[]).includes(finN) ? (finN as Financiamiento) : undefined,
    renta2CLP: valor(e, "compra") === "dos" ? num(valor(e, "renta2"), 1, 1e9) : undefined,
    tipoRenta2: valor(e, "compra") === "dos" && TIPOS.includes(valor(e, "tipoRenta2") as TipoRenta) ? (valor(e, "tipoRenta2") as TipoRenta) : undefined,
    compraSolo: valor(e, "compra") === "solo" ? true : undefined,
    aporteCLP: num(valor(e, "aporte"), 0, APORTE_TOPE_CLP),
    preaprobadoUF: num(valor(e, "preaprobadoUF"), 1, 1e5),
    // Lo que dejó en su perfil desde una simulación del depto («Sí, cámbialo»): el plazo y la tasa preaprobada.
    plazoAnios: num(valor(e, "plazo"), 5, 30), tasaPreaprobadaPct: num(valor(e, "tasaPre"), 1, 15),
    preaprobado: PREAPROBADOS.includes(valor(e, "preaprobado") as PreaprobadoConversacion) ? (valor(e, "preaprobado") as PreaprobadoConversacion) : undefined,
    experiencia: (EXPERIENCIAS as readonly unknown[]).includes(valor(e, "experiencia")) ? (valor(e, "experiencia") as PerfilConversacion["experiencia"]) : undefined,
    // Dónde busca: la comuna que mira; una estación es «cerca del metro»; «todas» o «el mapa», donde convenga.
    comunas: lugar?.tipo === "comuna" ? [lugar.nombre] : [],
    donde: lugar?.tipo === "comuna" ? "comuna" : lugar?.tipo === "estacion" ? "metro" : donde === "todas" || donde === "mapa" ? "convenga" : null,
  };
  if (p.preaprobadoUF != null) p.preaprobado = "tengo";
  const sirve = p.pieUF != null || p.rentaCLP != null || p.preaprobadoUF != null || p.plazoAnios != null || p.tasaPreaprobadaPct != null;
  return sirve ? limpio(p) : null;
}

const limpio = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

/** El mismo objeto, validado (viaja por la pantalla y por lo pendiente del alta: nunca se confía en él). */
export function validarPerfilConversacion(x: unknown): PerfilConversacion | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, unknown>;
  const comunas = Array.isArray(o.comunas) ? o.comunas.filter((c): c is string => typeof c === "string" && c.length > 0 && c.length <= 40).slice(0, 20) : [];
  const p: PerfilConversacion = {
    rentaCLP: num(o.rentaCLP, 1, 1e9), pieUF: num(o.pieUF, 0, 1e5), edad: num(o.edad, 18, 99), deudasCLP: num(o.deudasCLP, 0, 1e9),
    tipoRenta: TIPOS.includes(o.tipoRenta as TipoRenta) ? (o.tipoRenta as TipoRenta) : undefined,
    financiamiento: (FINANCIAMIENTOS as readonly unknown[]).includes(o.financiamiento) ? (o.financiamiento as Financiamiento) : undefined,
    renta2CLP: num(o.renta2CLP, 1, 1e9), tipoRenta2: TIPOS.includes(o.tipoRenta2 as TipoRenta) ? (o.tipoRenta2 as TipoRenta) : undefined,
    preaprobadoUF: num(o.preaprobadoUF, 1, 1e5), plazoAnios: num(o.plazoAnios, 5, 30), tasaPreaprobadaPct: num(o.tasaPreaprobadaPct, 1, 15),
    preaprobado: PREAPROBADOS.includes(o.preaprobado as PreaprobadoConversacion) ? (o.preaprobado as PreaprobadoConversacion) : undefined,
    experiencia: (EXPERIENCIAS as readonly unknown[]).includes(o.experiencia) ? (o.experiencia as PerfilConversacion["experiencia"]) : undefined,
    comunas, donde: o.donde === "comuna" || o.donde === "metro" || o.donde === "convenga" ? o.donde : null,
    compraSolo: o.compraSolo === true ? true : undefined,
  };
  return p.pieUF != null || p.rentaCLP != null || p.preaprobadoUF != null || p.plazoAnios != null || p.tasaPreaprobadaPct != null ? limpio(p) : null;
}

/** El rango de edad que guarda inv_perfiles, y al revés la edad más alta del rango (para recalcular con un perfil de antes). */
export const rangoDeEdad = (edad: number): "hasta_39" | "40_49" | "50_54" | "55_mas" => (edad <= 39 ? "hasta_39" : edad <= 49 ? "40_49" : edad <= 54 ? "50_54" : "55_mas");
const EDAD_DE_RANGO: Record<string, number> = { hasta_39: 39, "40_49": 49, "50_54": 54, "55_mas": 59 };

/** Lo que una fila guardada aporta a la cuenta del tope (lo que la conversación no sabe sale de acá). */
export function perfilTopeDeFila(f: Record<string, unknown> | null): PerfilTope {
  if (!f) return {};
  const sup = (f.tope_supuestos ?? {}) as Record<string, unknown>;
  const chips = (sup.chips ?? {}) as { montos?: { edad?: unknown } };
  const fin = Number(sup.financiamiento);
  return limpio({
    rentaCLP: num(f.renta_liquida_clp, 1, 1e9), pieUF: f.pie_uf == null ? undefined : num(Number(f.pie_uf), 0, 1e5),
    edad: num(chips.montos?.edad, 18, 99) ?? (typeof f.rango_edad === "string" ? EDAD_DE_RANGO[f.rango_edad] : undefined),
    deudasCLP: num(f.otras_cuotas_clp, 0, 1e9), tipoRenta: TIPOS.includes(f.tipo_renta as TipoRenta) ? (f.tipo_renta as TipoRenta) : undefined,
    financiamiento: (FINANCIAMIENTOS as readonly number[]).includes(fin) ? (fin as Financiamiento) : undefined,
    // «Compro solo» (paso 5) manda sobre una segunda renta que haya quedado de antes.
    renta2CLP: sup.compra === "solo" ? undefined : num(sup.renta2CLP, 1, 1e9),
    tipoRenta2: sup.compra !== "solo" && TIPOS.includes(sup.tipoRenta2 as TipoRenta) ? (sup.tipoRenta2 as TipoRenta) : undefined,
    preaprobadoUF: f.monto_preaprobado_uf == null ? undefined : num(Number(f.monto_preaprobado_uf), 1, 1e5),
    plazoAnios: num(sup.plazoElegido, 5, 30),
  });
}

/** Lo que el objetivo y el aporte valen cuando la conversación no los preguntó: lo de antes, o «ambas» y sin aporte, marcados pendientes. */
export const PENDIENTES_CONVERSACION = ["objetivo", "aporte"] as const;

/** La fila de inv_perfiles. `previo`: la fila de antes (o null). `aprobadaUF`: el tope con una aprobada vigente (puente-perfil.ts). */
export function filaDeConversacion(userId: string, p: PerfilConversacion, previo: Record<string, unknown> | null, cfg: { tasaPct: number; uf: number }, o: { esPrueba: boolean; aprobadaTopeUF?: number | null; preaprobadoDocs?: PreaprobadoConversacion | null; afinado?: readonly DatoAfinar[]; ahora?: Date }): { fila: Record<string, unknown>; tope: Tope | null } {
  const antes = perfilTopeDeFila(previo);
  const { comunas, donde, preaprobado, experiencia, tasaPreaprobadaPct, compraSolo, aporteCLP, ...dePerfil } = p;
  // Lo dicho manda; lo que no se dijo, lo de antes. «Compro solo» borra la segunda renta (paso 5).
  const junto: PerfilTope = { ...antes, ...limpio(dePerfil) };
  if (compraSolo && dePerfil.renta2CLP == null) { delete junto.renta2CLP; delete junto.tipoRenta2; }
  const compra = junto.renta2CLP != null ? "dos" : compraSolo ? "solo" : undefined;
  const hora = (o.ahora ?? new Date()).toISOString();
  const tope = calcularTope(junto, cfg);
  const fin = junto.financiamiento ?? (SUPUESTOS.financiamiento as Financiamiento);
  const topePie = junto.pieUF != null ? topesDeCompra({ pieUF: junto.pieUF, creditoUF: null, camino: CAMINO_DE_HOY, piePct: piePctDe(fin) }).topePieUF : null;
  const sup = (previo?.tope_supuestos ?? {}) as Record<string, unknown>;
  const pendientesAntes = Array.isArray(sup.pendientes) ? (sup.pendientes as string[]) : null;
  const pendientes = (previo ? (pendientesAntes ?? []) : [...PENDIENTES_CONVERSACION]).filter((k) => aporteCLP == null || k !== "aporte");
  // La preaprobación: los documentos mandan (aprobada → «tengo»; en revisión → al menos «en trámite»); si no, lo dicho; si no, lo de antes.
  const pre: PreaprobadoConversacion = o.preaprobadoDocs ?? preaprobado ?? (PREAPROBADOS.includes(previo?.preaprobado as PreaprobadoConversacion) ? (previo!.preaprobado as PreaprobadoConversacion) : "no");
  const aprobada = o.aprobadaTopeUF != null && o.aprobadaTopeUF > 0;
  // «Donde convenga» (la hoja de Mi perfil o «Me da igual» en el chat) deja de buscar en las comunas de antes (paso 6, parte B).
  const comunasFinal = comunas.length ? comunas : donde === "convenga" ? [] : Array.isArray(previo?.comunas) ? (previo!.comunas as string[]) : [];
  const fila: Record<string, unknown> = {
    user_id: userId,
    // `objetivo` es NOT NULL sin valor por defecto, y el upsert es un INSERT … ON CONFLICT: Postgres revisa el NOT NULL sobre la fila
    // propuesta antes del conflicto. Con fila previa va el objetivo que ya tenía (no cambia nada); sin él, todo guardado que funde
    // falla (06-dic-2026, la prueba con sesión de la puerta 2). El origen no se manda: lo de antes se conserva.
    ...(previo ? { objetivo: typeof previo.objetivo === "string" && previo.objetivo ? previo.objetivo : "ambas" } : { origen: "asesoria", objetivo: "ambas" }),
    ...(experiencia ? { experiencia } : {}),
    comunas: comunasFinal,
    donde: donde ?? (typeof previo?.donde === "string" ? previo.donde : comunasFinal.length ? "comuna" : "convenga"),
    preaprobado: pre,
    ...(junto.preaprobadoUF != null ? { monto_preaprobado_uf: junto.preaprobadoUF } : {}),
    ...(junto.pieUF != null ? { pie_uf: junto.pieUF, pie_tiene: junto.pieUF > 0 ? "si" : "no", tope_pie_uf: topePie == null ? null : Math.floor(topePie / 10) * 10 } : {}),
    ...(junto.rentaCLP != null ? { renta_liquida_clp: Math.round(junto.rentaCLP), no_dice_renta: false } : {}),
    ...(junto.deudasCLP != null ? { otras_cuotas_clp: Math.round(junto.deudasCLP) } : {}),
    ...(aporteCLP != null ? { aporte_mensual_clp: Math.round(aporteCLP) } : {}),
    ...(junto.tipoRenta ? { tipo_renta: junto.tipoRenta } : {}),
    ...(junto.edad != null ? { rango_edad: rangoDeEdad(junto.edad) } : {}),
    ...(tope ? { plazo_anios: tope.plazo } : {}),
    ...(aprobada ? { tope_uf: o.aprobadaTopeUF, tope_fuente: "aprobada" } : tope ? { tope_uf: tope.uf, tope_fuente: tope.pre ? "preaprobacion" : "renta" } : {}),
    camino: CAMINO_DE_HOY,
    tope_supuestos: supuestosDelChat(previo?.tope_supuestos as Record<string, unknown> | null ?? null, {
      fuente: "conversacion", version: VERSION_REGLA, gastosPct: CAMINOS[CAMINO_DE_HOY].gastosPct, tasaPct: cfg.tasaPct,
      financiamiento: fin, piePct: piePctDe(fin), plazoAnios: tope?.plazo ?? SUPUESTOS.plazoAnios, limita: tope?.limita ?? null,
      supuestos: tope?.supuestos ?? [], ...(junto.renta2CLP != null ? { renta2CLP: junto.renta2CLP, tipoRenta2: junto.tipoRenta2 ?? SUPUESTOS.tipoRenta } : {}),
      ...(junto.edad != null ? { chips: { ...((sup.chips ?? {}) as Record<string, unknown>), montos: { ...(((sup.chips ?? {}) as { montos?: Record<string, unknown> }).montos ?? {}), edad: junto.edad } } } : {}),
      pendientes,
      // Lo que dejó desde una simulación del depto: el plazo elegido (el tope ya lo usa) y la tasa preaprobada (solo se guarda).
      ...(junto.plazoAnios != null ? { plazoElegido: junto.plazoAnios } : {}),
      ...(tasaPreaprobadaPct != null ? { tasaPreaprobadaPct } : {}),
    }),
    es_prueba: o.esPrueba || previo?.es_prueba === true,
    updated_at: hora,
  };
  // La segunda renta y «Compro solo» (paso 5): supuestosDelChat suma a lo de antes, así que lo que ya no vale se saca a mano.
  const ts = fila.tope_supuestos as Record<string, unknown>;
  if (compra === "solo") { delete ts.renta2CLP; delete ts.tipoRenta2; }
  if (compra) ts.compra = compra;
  if (o.afinado?.length) ts.afinado = { ...afinadoDeFila(previo), ...Object.fromEntries(o.afinado.map((k) => [k, hora])) };
  // LO DICHO (paso 6, Mi perfil «N de 6», decisión 1 de la FASE 0): lo que este guardado trae respondido queda marcado, para que un valor
  // por defecto de la columna (dónde, la preaprobación) no pase por respondido. Lo marca el chat y la página, por este mismo guardado.
  const dichos: DatoPerfil[] = [];
  if (experiencia) dichos.push("experiencia");
  if (donde != null || comunas.length > 0) dichos.push("donde");
  if (dePerfil.rentaCLP != null) dichos.push("renta");
  if (dePerfil.pieUF != null) dichos.push("pie");
  if (preaprobado) dichos.push("preaprobado");
  if (dichos.length) ts.dicho = conDicho(ts, dichos).dicho;
  return { fila, tope };
}

/** ¿Cambió algo que el perfil guarda? (con sesión, la ruta guarda solo cuando la persona dio o corrigió un dato). */
export function huellaPerfil(p: PerfilConversacion | null): string {
  return p ? JSON.stringify(p) : "";
}
